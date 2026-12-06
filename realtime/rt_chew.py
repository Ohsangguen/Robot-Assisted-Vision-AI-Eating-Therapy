# ============================================================
# rt_chew.py — v0.5 실시간 저작 모니터 (웹캠 / 영상 파일 / θ 재생)
#   폰·웹캠 프레임 → MediaPipe 랜드마크 → θ(t) 링버퍼 → 0.5 s 마다 11 s 창 추론(v0.4 모델, θ만)
#   → 온라인 저작 카운트(한 입 단위) + 총 교합력 F̂ 파형
#   → 투입 직전 프레임에서 음식 종류(CLIP)·부피(CLIPSeg + 홍채 스케일) 측정
#   → 목표 저작 일 = base(경도) × (V/12)^0.5, 저작마다 힘·진폭으로 남은 횟수 갱신 → 화면 오버레이 + CSV 로그
#
# 실행 예
#   python rt_chew.py                                          # 웹캠 0, q 종료, 키 1~5 경도 수동
#   python rt_chew.py --video 먹는모습.mp4 [--rot]              # 영상 파일을 실시간처럼
#   python rt_chew.py --theta ../data/porridge_theta60.npy --nogui --log rt_porridge.csv   # θ 재생(검증용)
# 필요 파일: ../simulation (real_video + 비공개 PINN 모듈 jaw_sim·pinn_train), 비공개 가중치 ../models/model_v04.pt,
#            face_landmarker.task·hand_landmarker.task (python download_models.py)
# ============================================================
import argparse, time, os, sys, csv, collections, threading
HERE = os.path.dirname(os.path.abspath(__file__))
os.chdir(HERE)
sys.path.insert(0, os.path.join(HERE, "..", "simulation"))
try: sys.stdout.reconfigure(encoding="utf-8")            # Windows cp949 콘솔에서 F̂ 등 출력 깨짐 방지
except Exception: pass
import numpy as np, torch
torch.set_num_threads(1)       # GRU 창 추론은 1스레드가 가장 빠름(103 ms vs 16스레드 343 ms)이고 카메라 루프를 굶기지 않음
from scipy.signal import find_peaks, savgol_filter

try:
    import pinn_train as pt          # 비공개 PINN 모듈 — 없으면 음식 인식·θ 측정 등 나머지 기능만 쓸 수 있다
except ImportError:
    pt = None
import real_video as rv
from food_planner import FoodClassifier, ChewPlanner, FOOD_TABLE, SEG_PROMPT, SPOON_ML, TIER_NAME
from volume_est import VolumeEstimator, iris_mm_per_px, draw_debug

FOREHEAD, NOSE, CHIN = 10, 1, 152
CHEEK_L, CHEEK_R = 234, 454
# yaw(좌우 볼 비대칭)는 표시용으로만 계산. 게이트로 쓰면 안 됨: 실제 영상에서 투입 순간 고개를 돌려(yaw 0.7대) 투입이 전부 지워졌고, 2D 비율은 그 자세에서도 검증대로 동작함
FPS_MODEL = 60                 # 모델 입력 프레임률
WIN_S, HOP_S = 11.0, 0.5       # 추론 창, 갱신 간격
LAG_S = 0.25                   # 출력 지연: 창 끝 0.25 s 는 미분 필터 경계라 다음 갱신에서 확정
INTAKE_MM = 25.0               # 이보다 크게 벌리면 투입 (--intake_mm 로 변경, 손으로 먹는 음식 18~20)
INTAKE_GAP_S = 1.5
INVALID_GUARD_S = 0.5          # 얼굴 검출 실패 전후 이 시간은 투입·저작 판정 제외
INTAKE_HOLD_S = 0.10           # 투입은 벌림이 이 시간 이상 INTAKE_MM 위에 머물 때만 (말하기·웃기의 짧은 피크 제외; 실제 투입 유지 p10 ≈ 0.1 s)
TROUGH_PROM_MM = 2.0           # 저작 주기(극소) 돌출 최소
TROUGH_DIST_S = 0.3            # 불응기
FORCE_HALF_S = 0.15            # 극소 ±0.15 s 안 F̂ 최대 = 그 저작의 힘
TRACK_HOP_S = 0.4              # 음식 추적: 워커가 놀고 있으면 이 간격으로 현재 프레임 분석 (CLIP 0.3 s, 음식이면 +CLIPSeg ~1.5 s)
TRACK_BACK_S = 2.5             # 투입 시각 기준 이만큼 전까지의 검출 중에서 그 입의 음식·부피를 고른다
HAND_NEAR_FN = 0.7             # 손에 든 음식이 입에서 이 거리(fn 배수) 안이면 "입 앞"
HAND_INTAKE_MM = 10.0          # 손-입 투입 이벤트: 입 앞에 온 음식이 사라지고, 그 ±1 s 에 벌림이 이 값 이상이면 투입 (아몬드처럼 작은 음식은 20 mm 를 안 넘김)
NO_FOOD_PROB = 0.40            # 입 근처 음식 마스크 없음 + CLIP 최고 확률이 이보다 낮으면 "없음"(대기). 실제 영상 음식은 58~84%, 가려진 경우 25~29%


class RingBuffer:
    """(t, θ_raw) 링버퍼. θ_raw 는 [rad], 기준선 제거 전."""
    def __init__(self, seconds=WIN_S + 1.0):
        self.t = collections.deque(); self.th = collections.deque(); self.keep = seconds
    def push(self, t, th):
        self.t.append(t); self.th.append(th)
        while self.t and self.t[0] < t - self.keep:
            self.t.popleft(); self.th.popleft()
    def window(self, seconds=WIN_S):
        if len(self.t) < 2: return None, None, None
        t = np.array(self.t); th = np.array(self.th, dtype=np.float64)
        m = t >= t[-1] - seconds
        t, th = t[m], th[m]
        ok = np.isfinite(th)
        if ok.sum() < 10: return None, None, None
        th = np.interp(t, t[ok], th[ok])                              # 검출 실패 프레임 보간
        t60 = np.arange(t[0], t[-1], 1.0 / FPS_MODEL)
        valid60 = np.interp(t60, t, ok.astype(float)) > 0.99          # 보간된(검출 실패) 구간 표시
        return t60, np.interp(t60, t, th).astype(np.float32), valid60


class ChewState:
    """한 입 단위 온라인 카운터. 극소(닫힘→열림 전환)를 저작 1회로 세고, 힘 피크와 폐구 진폭을 함께 낸다."""
    def __init__(self):
        self.bite = 0; self.chews_in_bite = 0; self.total_chews = 0
        self.last_trough_t = -1e9; self.last_intake_t = -1e9; self.t_done_intake = -1e9   # 투입 판정이 끝난 시각(이전 창에서 확정된 구간)
        self.counted = collections.deque(maxlen=400)     # 이미 센 극소 시각
        self.forces = []                                 # (t, F̂ 피크, δ) 이번 입
        self.all_forces = []
        self.msg = ""
    def update(self, t60, th_mm, F, now, valid=None):
        """t60/th_mm/F: 현재 11 s 창. 창 안의 새 극소·투입만 처리. → (새 투입 시각 리스트, [(F_peak, δ_mm), ...])
        valid: 랜드마크가 실제로 잡힌 샘플. 검출 실패 전후 INVALID_GUARD_S 안의 투입·극소는 무시 (얼굴 재검출 시 비율이 튐)"""
        sm = savgol_filter(th_mm, 11, 3) if len(th_mm) >= 11 else th_mm
        if valid is None: valid = np.ones(len(sm), bool)
        g = int(INVALID_GUARD_S * FPS_MODEL); bad = ~valid
        if bad.any():
            idx = np.where(bad)[0]; guard = np.zeros(len(sm), bool)
            for i in idx: guard[max(0, i - g):i + g + 1] = True
        else: guard = np.zeros(len(sm), bool)
        new_bites, new_chews = [], []
        big = np.where((sm[1:] > INTAKE_MM) & (sm[:-1] <= INTAKE_MM))[0] + 1        # 투입: 상승 교차
        hold = int(INTAKE_HOLD_S * FPS_MODEL)
        for i in big:
            ti = t60[i]
            if i + hold >= len(sm): continue                                           # 아직 유지 여부 미확정 → 다음 갱신에서
            if guard[max(0, i - g):i + hold + 1].any(): continue                       # 검출 실패 직후의 튐은 투입 아님
            if ti <= self.t_done_intake: continue                                      # 이전 창에서 이미 판정한 구간 (첫 창의 이른 투입도 놓치지 않음)
            if (sm[i:i + hold] > INTAKE_MM).mean() < 0.8: continue                     # 짧은 피크(말하기)는 투입 아님
            if ti > self.last_intake_t + INTAKE_GAP_S:
                self.last_intake_t = ti; self.bite += 1; self.chews_in_bite = 0
                self.forces = []; new_bites.append(ti)
                self.msg = f"bite #{self.bite}"
        self.t_done_intake = t60[-1] - INTAKE_HOLD_S - 1.0 / FPS_MODEL
        tr, _ = find_peaks(-sm, distance=int(TROUGH_DIST_S * FPS_MODEL), prominence=TROUGH_PROM_MM)
        for i in tr:
            ti = t60[i]
            if ti > t60[-1] - 0.4: continue                             # 창 끝 0.4 s 는 극소 미확정
            if ti < now - HOP_S - 1.0: continue                         # 오래된 창 부분은 이미 처리됨
            if any(abs(ti - c) < 0.12 for c in self.counted): continue
            if guard[i]: continue                                        # 검출 실패 구간의 극소는 저작 아님
            if sm[max(0, i - 15):i + 15].max() > INTAKE_MM: continue    # 투입 스윙은 저작 아님
            self.counted.append(ti); self.last_trough_t = ti
            self.chews_in_bite += 1; self.total_chews += 1
            k = int(FORCE_HALF_S * FPS_MODEL)
            fpk = float(F[max(0, i - k):i + k].max()) if len(F) else 0.0
            delta = float(sm[max(0, i - 24):i + 1].max() - sm[i])       # 직전 0.4 s 최대 − 극소 = 폐구 진폭
            self.forces.append((ti, fpk, delta)); self.all_forces.append((ti, fpk, delta)); new_chews.append((fpk, delta))
        return new_bites, new_chews


class FoodAnalyzer:
    """음식 추적: 워커 프로세스(food_worker.py)에 0.4 s 마다 현재 프레임의 입 아래 ROI 를 보내 종류·부피·위치를 받는다.
    화면에는 최근 검출을 네모로 표시하고, 투입이 잡히면 직전 TRACK_BACK_S 안의 검출 중 가장 좋은 것을 그 입에 쓴다."""
    def __init__(self, rt, use_clip=True, use_vol=True, debug_dir="rt_debug", n_threads=0):
        import multiprocessing as mp
        from food_worker import worker_main
        self.rt = rt; self.debug_dir = debug_dir; os.makedirs(debug_dir, exist_ok=True)
        self.last_debug = None; self.pending = 0; self.ready = False; self.clip = self.vol = False
        self.dets = collections.deque(maxlen=30)                          # 최근 검출 dict(t, food, prob, tier, V, info, bbox_full, debug)
        self.track_log = []                                               # 모든 검출 (CSV 저장용)
        self.near_events = collections.deque(maxlen=20)                   # 손에 든 음식이 입 앞에 온 순간들
        self.last_submit = -1e9; self.n_jobs = 0; self.ms_ema = 0.0
        self.active = use_clip or use_vol
        if not self.active: return
        ctx = mp.get_context("spawn")
        self.in_q, self.out_q = ctx.Queue(), ctx.Queue()
        self.proc = ctx.Process(target=worker_main, args=(self.in_q, self.out_q, use_clip, use_vol, n_threads), daemon=True); self.proc.start()
        print("[food] 분석 프로세스 시작 (CLIP/CLIPSeg 로드 중, 첫 실행은 다운로드 포함 수 분)")
    def maybe_submit(self, t, frame, pts, mm_per_px):
        """카메라 루프에서 매 프레임 호출: 워커가 놀고 있고 TRACK_HOP_S 지났으면 현재 프레임을 보낸다"""
        if not self.active or not self.ready or self.pending > 0 or pts is None or mm_per_px is None: return
        if t - self.last_submit < TRACK_HOP_S: return
        roi, mouth, fn, x0, y0 = food_roi(frame, pts)
        if roi is None or not roi.size: return
        self.pending += 1; self.last_submit = t
        self.in_q.put({"t": t, "roi": np.ascontiguousarray(roi), "mm_per_px": mm_per_px, "mouth_xy": mouth, "max_size_px": 2.5 * fn,
                       "fn_px": fn, "x0": x0, "y0": y0})
    def poll(self):
        if not self.active: return
        import queue
        while True:
            try: r = self.out_q.get_nowait()
            except queue.Empty: return
            if r.get("ready"):
                self.ready = True; self.clip, self.vol = r["clip"], r["vol"]
                print(f"[food] 분석 준비 완료: CLIP {'on' if self.clip else 'off(수동 1~5)'}, 부피 {'on' if self.vol else 'off(기본값)'}"); continue
            self.pending = max(0, self.pending - 1)
            if "error" in r: print("[food] 분석 실패:", r["error"]); continue
            j = r["job"]; bbox = r["bbox"]
            bbox_full = (bbox[0] + j["x0"], bbox[1] + j["y0"], bbox[2], bbox[3]) if bbox else None
            d = dict(t=j["t"], food=r["food"], prob=r["prob"], tier=r["tier"], V=r["V"], info=r["info"], bbox=bbox_full, debug=r["debug"], fn=j["fn_px"])
            self.dets.append(d); self.n_jobs += 1; self.ms_ema = 0.8 * self.ms_ema + 0.2 * r["ms"] if self.ms_ema else r["ms"]
            pin = r["info"].get("pinch"); mxy = r["info"].get("mouth_xy")
            if r["tier"] > 0 and pin is not None and mxy is not None and j.get("fn_px"):
                dn = float(np.hypot(pin[0] - mxy[0], pin[1] - mxy[1])) / j["fn_px"]
                if dn < HAND_NEAR_FN: self.near_events.append({"t": j["t"], "dn": dn, "det": d, "used": False})
            self.track_log.append((round(j["t"], 2), r["food"] or "", round(r["prob"], 3), r["tier"], None if r["V"] is None else round(r["V"], 2),
                                   r["info"].get("clip_src"), r["info"].get("seg_src"), round(r["ms"]), bbox_full))
            if r["tier"] > 0: print(f"[track] t={j['t']:.1f}s {r['food']} {r['prob']*100:.0f}% V={r['V']} ({r['info'].get('clip_src')}/{r['info'].get('seg_src')}) {r['ms']:.0f} ms")
            if r["tier"] > 0: self.last_debug = r["debug"]
    def latest(self, now, max_age=2.0):
        """화면 표시용: 최근 검출 (음식이고 age 이내)"""
        for d in reversed(self.dets):
            if now - d["t"] > max_age: return None
            if d["tier"] > 0: return d
        return None
    def pick_for_intake(self, ti):
        """투입 시각 ti 기준 [ti−TRACK_BACK_S, ti+0.6] 검출 중 최선: 음식이고, 부피 있고, 입에 가깝고, 시각이 가까운 것"""
        cands = [d for d in self.dets if ti - TRACK_BACK_S <= d["t"] <= ti + 1.2]
        foods = [d for d in cands if d["tier"] > 0]
        if not foods: return None, cands
        def score(d):
            dist = d["info"].get("mouth_dist_px"); dist_n = (dist / d["fn"]) if (dist is not None and d["fn"]) else 1.0
            return d["prob"] + (0.4 if d["V"] is not None else 0.0) - 0.15 * abs(d["t"] - ti) - 0.2 * min(dist_n, 3.0)
        return max(foods, key=score), cands
    def hand_intake_check(self, now):
        """입 앞에 왔던 손 음식이 사라졌고(1~3 s 전), 그 사이 벌림 ≥ HAND_INTAKE_MM, 정식 투입이 없었으면 → 투입 시각 반환"""
        for ev in self.near_events:
            if ev["used"] or not (1.0 <= now - ev["t"] <= 3.0): continue
            later_food = any(d["t"] > ev["t"] + 0.5 and d["tier"] > 0 for d in self.dets)
            later_none = any(d["t"] > ev["t"] + 0.5 and d["tier"] == 0 for d in self.dets)
            if later_food or not later_none: continue                             # 아직 들고 있거나 판단 불가
            if abs(self.rt.state.last_intake_t - ev["t"]) < 2.5: ev["used"] = True; continue   # 정식 투입이 이미 잡힘
            op = [a for t_, a in self.rt.th_hist if ev["t"] - 1.0 <= t_ <= ev["t"] + 1.0]
            if not op or max(op) < HAND_INTAKE_MM: ev["used"] = True; continue
            ev["used"] = True
            return ev["t"]
        return None
    def apply_intake(self, bite_idx, ti):
        import cv2
        best, cands = self.pick_for_intake(ti)
        with self.rt.lock:
            if best is not None:
                self.rt.planner.set_food(name=best["food"], prob=best["prob"])
                self.rt.planner.set_volume(best["V"], "측정" if best["V"] is not None else "기본값", best["info"])
                dbg = best["debug"]; msg = f"{best['food']} {best['prob']*100:.0f}% t={best['t']:.1f}s (투입 {ti:.1f}s) V={best['V']}"
            elif cands and all(d["tier"] == 0 for d in cands):
                self.rt.planner.set_food(name="없음", prob=max(d["prob"] for d in cands)); dbg = cands[-1]["debug"]; msg = "음식 없음"
            else:
                self.rt.planner.set_volume(None, "기본값", {}); dbg = cands[-1]["debug"] if cands else None; msg = f"검출 없음 (후보 {len(cands)}개)"
        if dbg is not None:
            ok_, buf = cv2.imencode(".png", dbg); open(os.path.join(self.debug_dir, f"bite_{bite_idx:02d}.png"), "wb").write(buf.tobytes())
        print(f"[food] bite {bite_idx}: {msg}")
    def close(self):
        if self.active:
            try: self.in_q.put(None); self.proc.join(timeout=2)
            except Exception: pass


class RealTimeChew:
    def __init__(self, model_path, device="cpu", spoon_ml=SPOON_ML):
        if pt is None:
            raise SystemExit("저작력 추정에는 비공개 PINN 모듈(pinn_train)과 가중치가 필요합니다.")
        self.model = pt.Estimator(hidden=128, layers=2)
        self.model.load_state_dict(torch.load(model_path, map_location=device)); self.model.eval()
        self.device = device
        self.buf = RingBuffer(); self.state = ChewState()
        self.last_infer_t = -1e9
        self.F_hist = collections.deque(maxlen=int(WIN_S * FPS_MODEL))   # (t, F̂) 표시용
        self.th_hist = collections.deque(maxlen=int(WIN_S * FPS_MODEL))
        self.infer_ms = 0.0
        self.log = []
        self.planner = ChewPlanner(spoon_ml); self.lock = threading.Lock()
        self.analyzer = None                                              # run_camera 에서 생성
        self.pending_intakes = []                                         # (bite_idx, t_intake) → 카메라 루프가 프레임을 찾아 분석
        self.bite_log = []
        self.async_infer = False; self._infer_busy = False; self.dropped_steps = 0

    def push_ratio(self, t, ratio):
        """ratio = |P152−P1| / |P10−P1| (NaN 허용). θ_raw = ratio × 55/100 [rad]"""
        th = ratio * 55.0 / 100.0 if np.isfinite(ratio) else np.nan
        with self.lock: self.buf.push(t, th)
        if t - self.last_infer_t >= HOP_S:
            self.last_infer_t = t
            if not self.async_infer: self.step(t); return
            if self._infer_busy: self.dropped_steps += 1; return           # 이전 추론이 아직이면 이번 갱신은 건너뜀
            self._infer_busy = True
            threading.Thread(target=self._step_thread, args=(t,), daemon=True).start()

    def _step_thread(self, t):
        try: self.step(t)
        except Exception as e: print("[infer] 오류:", e)
        finally: self._infer_busy = False

    def step(self, now):
        with self.lock: t60, th, valid = self.buf.window()
        if t60 is None or len(th) < 120: return
        base = np.percentile(th, 2)                                   # 창별 기준선 (학습 전처리와 동일)
        seg = th - base
        t0 = time.perf_counter()
        F, ac, ao, uc, z, _ = rv.infer_on_real(self.model, seg.astype(np.float32), np.zeros_like(seg), self.device, use_s=False)
        self.infer_ms = (time.perf_counter() - t0) * 1000
        th_mm = seg * 100.0
        nb, nc = self.state.update(t60, th_mm, F, now, valid)
        with self.lock:
            for ti in nb:                                                 # 새 한 입: 이전 입 마감 → 계획 초기화 → 음식 분석 요청
                idx = self.state.bite - (len(nb) - 1 - nb.index(ti))
                if idx >= 2:
                    self.planner.close_bite(idx - 1); self.bite_log.append(self.planner.history[-1])
                self.planner.new_bite(); self.pending_intakes.append((idx, ti)); print(f"[bite {idx}] 투입 t={ti:.1f}s")
            for fpk, delta in nc: self.planner.add_chew(fpk, delta)      # 저작마다 힘·진폭으로 남은 횟수 갱신
        m = (t60 > (self.log[-1][0] if self.log else -1e9)) & (t60 <= t60[-1] - LAG_S)
        for ti, a, f in zip(t60[m], th_mm[m], F[m]):
            self.th_hist.append((ti, a)); self.F_hist.append((ti, f))
            self.log.append((ti, a, f, self.state.bite, self.state.chews_in_bite, self.state.total_chews))

    def force_intake(self, ti):
        """손-입 이벤트로 투입 확정: ti 이후의 저작을 새 입으로 옮긴다"""
        with self.lock:
            s = self.state
            moved = [(t_, f, d) for t_, f, d in s.forces if t_ > ti]
            s.forces = moved; s.last_intake_t = ti; s.bite += 1; s.chews_in_bite = len(moved)
            if s.bite >= 2:
                self.planner.chews = max(0, self.planner.chews - len(moved))
                self.planner.close_bite(s.bite - 1); self.bite_log.append(self.planner.history[-1])
            self.planner.new_bite()
            for _, f, d in moved: self.planner.add_chew(f, d)
            self.pending_intakes.append((s.bite, ti)); print(f"[bite {s.bite}] 손-입 투입 t={ti:.1f}s (벌림 작은 음식)")

    def feedback(self):
        s = self.state; p = self.planner
        if self.analyzer is not None and self.analyzer.active and not self.analyzer.ready: return "분석 모델 로딩 중... 준비되면 이 줄이 바뀝니다 (아직 드시지 마세요)"
        if s.bite == 0 or p.tier == 0: return "음식을 기다리는 중 (음식을 입에 넣으면 시작)"
        if s.forces and p.person_ready:
            med = np.median([f for _, f, _ in s.forces[-5:]])
            if med > 1.8 * p.F_nom: return f"{p.chews}/{p.needed}  너무 세게 물어요 ({med:.0f} N)"
        return p.advice()

    def finish(self):
        with self.lock:
            if self.state.bite >= 1:
                self.planner.close_bite(self.state.bite); self.bite_log.append(self.planner.history[-1])

    def save_log(self, path):
        self.finish()
        with open(path, "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f); w.writerow(["t", "opening_mm", "F_hat_N", "bite", "chews_in_bite", "total_chews"])
            w.writerows(self.log)
        with open(path.replace(".csv", "_chews.csv"), "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f); w.writerow(["t_trough", "F_peak_N", "delta_mm"]); w.writerows(self.state.all_forces)
        with open(path.replace(".csv", "_bites.csv"), "w", newline="", encoding="utf-8") as f:
            w = csv.writer(f); w.writerow(["bite", "food", "volume_ml", "volume_src", "needed", "chews", "work", "ok"]); w.writerows(self.bite_log)
        if self.analyzer is not None and getattr(self.analyzer, "track_log", None):
            with open(path.replace(".csv", "_track.csv"), "w", newline="", encoding="utf-8") as f:
                w = csv.writer(f); w.writerow(["t", "food", "prob", "tier", "V_ml", "clip_src", "seg_src", "ms", "bbox"]); w.writerows(self.analyzer.track_log)


# ---------------- 프레임 → ratio ----------------
class Landmarker:
    def __init__(self, task_path="face_landmarker.task"):
        import mediapipe as mp
        from mediapipe.tasks import python as mpp
        from mediapipe.tasks.python import vision as mpv
        self.mp = mp
        opts = mpv.FaceLandmarkerOptions(base_options=mpp.BaseOptions(model_asset_path=task_path),
                                         running_mode=mpv.RunningMode.VIDEO, num_faces=1)
        self.lm = mpv.FaceLandmarker.create_from_options(opts); self.yaw = 0.0
    def ratio(self, frame_bgr, t_ms):
        """→ (ratio, (nose, chin, forehead) px, mm_per_px from iris)"""
        import cv2
        h, w = frame_bgr.shape[:2]
        img = self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB))
        res = self.lm.detect_for_video(img, int(t_ms))
        if not res.face_landmarks: return np.nan, None, None
        lm = res.face_landmarks[0]
        P = lambda k: np.array([lm[k].x * w, lm[k].y * h])
        fn = np.linalg.norm(P(FOREHEAD) - P(NOSE))
        dl, dr = np.linalg.norm(P(NOSE) - P(CHEEK_L)), np.linalg.norm(P(NOSE) - P(CHEEK_R))
        self.yaw = (dr - dl) / max(dr + dl, 1e-6)
        pts = (P(NOSE), P(CHIN), P(FOREHEAD))
        return np.linalg.norm(P(CHIN) - P(NOSE)) / max(fn, 1e-6), pts, iris_mm_per_px(lm, w, h)


def food_roi(frame_bgr, pts):
    """입 주변 + 아래쪽(손·숟가락이 올라오는 방향, 가슴 높이까지) ROI → (RGB, ROI 좌표계 입 위치, fn px, x0, y0)"""
    import cv2
    nose, chin, forehead = pts; fn = np.linalg.norm(forehead - nose)
    c = (nose + chin) / 2; h, w = frame_bgr.shape[:2]
    x0, x1 = int(max(0, c[0] - 3.0 * fn)), int(min(w, c[0] + 3.0 * fn))
    y0, y1 = int(max(0, nose[1] - 1.6 * fn)), int(min(h, chin[1] + 3.0 * fn))     # 위로 눈높이 위까지: 얼굴 옆에 들어 올린 손이 잘리면 손 랜드마크 실패
    roi = frame_bgr[y0:y1, x0:x1]
    if not roi.size: return None, None, None, None, None
    mouth = (c[0] - x0, c[1] - y0)                                     # 코끝·턱끝 중간 = 입
    return cv2.cvtColor(roi, cv2.COLOR_BGR2RGB), mouth, fn, x0, y0


def draw_overlay(frame, rt, pts):
    import cv2
    h, w = frame.shape[:2]
    panel_h = 220
    canvas = np.zeros((h + panel_h, w, 3), np.uint8); canvas[:h] = frame
    if pts is not None:
        for p, c in zip(pts, [(0, 255, 255), (0, 0, 255), (255, 255, 0)]):
            cv2.circle(canvas, tuple(int(v) for v in p), 4, c, -1)
    s = rt.state; p = rt.planner
    ref = f"ref {p.F_nom:.0f}N/{p.d_nom:.1f}mm" + ("(self)" if p.person_ready else "(init)")
    lines = [f"bite {s.bite}  chews {s.chews_in_bite} (total {s.total_chews})   {ref}",
             p.status() + (f"  [{p.prob*100:.0f}%]" if p.prob else ""),
             "F_hat/delta last chews: " + " ".join(f"{f:.0f}N/{d:.0f}" for _, f, d in s.forces[-5:]),
             rt.feedback(), f"{getattr(rt, 'fps', 0.0):.0f} fps  infer {rt.infer_ms:.0f} ms  food-track {rt.analyzer.ms_ema if rt.analyzer else 0:.0f} ms  yaw {getattr(rt, 'yaw', 0.0):+.2f}   keys: 1-5 hardness, 0 no food, q quit"]
    for i, ln in enumerate(lines):
        cv2.putText(canvas, ln, (10, 28 + 26 * i), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
    if rt.analyzer is not None and rt.analyzer.active:                                 # 음식 추적 네모 (최근 2 s)
        d = rt.analyzer.latest(rt.log[-1][0] if rt.log else 0.0) if not hasattr(rt, "t_now") else rt.analyzer.latest(rt.t_now)
        if d is not None and d["bbox"] is not None:
            x, y, bw, bh = d["bbox"]; cv2.rectangle(canvas, (x, y), (x + bw, y + bh), (0, 255, 0), 2)
            lab = f"{d['food']} {d['prob']*100:.0f}%" + (f"  ~{d['V']:.0f} mL" if d["V"] is not None else "")
            cv2.putText(canvas, lab, (x, max(20, y - 8)), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
        elif d is not None:
            cv2.putText(canvas, f"{d['food']} {d['prob']*100:.0f}% (위치 미확정)", (10, h - 12), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 0), 2)
    if rt.analyzer is not None and rt.analyzer.last_debug is not None:                 # 최근 분할 결과 썸네일
        d = rt.analyzer.last_debug; tw = 200; th_ = int(d.shape[0] * tw / d.shape[1])
        if th_ < h - 140: canvas[h - th_ - 5:h - 5, w - tw - 5:w - 5] = cv2.resize(d, (tw, th_))
    y0 = h; cv2.rectangle(canvas, (0, y0), (w, y0 + panel_h), (30, 30, 30), -1)
    if len(rt.th_hist) > 2:
        th = np.array([a for _, a in rt.th_hist]); F = np.array([f for _, f in rt.F_hist])
        x = np.linspace(10, w - 10, len(th)).astype(int)
        y_th = (y0 + panel_h - 10 - np.clip(th, 0, 45) / 45 * (panel_h - 30)).astype(int)
        y_F = (y0 + panel_h - 10 - np.clip(F, 0, 150) / 150 * (panel_h - 30)).astype(int)
        y_in = int(y0 + panel_h - 10 - INTAKE_MM / 45 * (panel_h - 30))
        cv2.line(canvas, (10, y_in), (w - 10, y_in), (90, 90, 90), 1)
        for i in range(1, len(x)):
            cv2.line(canvas, (x[i-1], y_th[i-1]), (x[i], y_th[i]), (180, 180, 180), 1)
            cv2.line(canvas, (x[i-1], y_F[i-1]), (x[i], y_F[i]), (0, 0, 255), 2)
        cv2.putText(canvas, f"opening 0-45 mm (gray, intake line {INTAKE_MM:.0f})   F_hat 0-150 N (red)   last 11 s", (10, y0 + 18), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)
    return canvas


class FrameGrabber:
    """웹캠 read 를 별도 스레드에서 돌려 메인 루프가 프레임 대기(≈12 ms)에 막히지 않게 한다. 항상 최신 프레임만 준다."""
    def __init__(self, cap):
        self.cap = cap; self.lock = threading.Lock(); self.frame = None; self.seq = 0; self.ok = True
        threading.Thread(target=self._loop, daemon=True).start()
    def _loop(self):
        while self.ok:
            ok, f = self.cap.read()
            if not ok: self.ok = False; break
            with self.lock: self.frame = f; self.seq += 1
    def read(self, last_seq, timeout=5.0):
        t0 = time.perf_counter()
        while self.ok and self.seq == last_seq:
            time.sleep(0.001)
            if time.perf_counter() - t0 > timeout: print("[cam] 프레임이 5 s 동안 안 옴 → 종료"); self.ok = False
        with self.lock: return self.ok, self.frame, self.seq


def run_camera(args):
    import cv2
    rt = RealTimeChew(args.model, spoon_ml=args.spoon_ml); rt.async_infer = not args.sync
    rt.analyzer = FoodAnalyzer(rt, use_clip=not args.nofood, use_vol=not args.novol, debug_dir=args.debug_dir)
    lmk = Landmarker(args.task)
    cap = cv2.VideoCapture(args.video if args.video else args.cam)
    if not cap.isOpened(): sys.exit(f"[cam] 열 수 없음: {args.video or args.cam} (다른 프로그램이 웹캠을 쓰고 있는지 확인)")
    if not args.video and args.width: cap.set(cv2.CAP_PROP_FRAME_WIDTH, args.width); cap.set(cv2.CAP_PROP_FRAME_HEIGHT, args.height)
    fps_src = cap.get(cv2.CAP_PROP_FPS) or 30.0
    if args.video and args.start_s > 0: cap.set(cv2.CAP_PROP_POS_MSEC, args.start_s * 1000)
    frames = collections.deque(maxlen=10)
    t_start = time.perf_counter(); i = 0; n_fail = 0; next_snap = 0.0; t = 0.0; os.makedirs(args.debug_dir, exist_ok=True)
    fps_ema = 0.0; t_prev = None; fps_hist = []
    for f_ in os.listdir(args.debug_dir):
        if f_.startswith("snap_") or f_.startswith("bite_"): os.remove(os.path.join(args.debug_dir, f_))
    grab = None if args.video else FrameGrabber(cap); seq = 0
    prof = collections.defaultdict(list) if os.environ.get("PROFILE") else None
    print("q 로 종료. 로그:", args.log, "| 분할 확인 그림:", args.debug_dir)
    while True:
        _p0 = time.perf_counter()
        if grab is None: ok, frame = cap.read()
        else: ok, frame, seq = grab.read(seq)
        if not ok or frame is None:
            if i == 0: print("[cam] 카메라에서 프레임을 받지 못함 — 다른 프로그램(화상회의·카메라 앱·또 다른 rt_chew)이 웹캠을 쓰고 있는지 확인")
            break
        _p1 = time.perf_counter()
        if args.video:
            t = i / fps_src                                              # 영상 파일: 파일 시간축 (start_s 기준)
            while time.perf_counter() - t_start < t and not args.fast: time.sleep(0.001)
        else:
            t = time.perf_counter() - t_start
        if args.max_s and t > args.max_s: break
        if t_prev is not None and t > t_prev: fps_ema = 0.9 * fps_ema + 0.1 / (t - t_prev) if fps_ema else 1 / (t - t_prev)
        t_prev = t; rt.fps = fps_ema; rt.t_now = t; fps_hist.append((t, fps_ema))
        if args.rot: frame = cv2.rotate(frame, cv2.ROTATE_90_CLOCKWISE)
        r, pts, mmpp = lmk.ratio(frame, t * 1000); rt.yaw = lmk.yaw
        _p2 = time.perf_counter()
        if pts is None: n_fail += 1
        rt.analyzer.poll()
        frames.append((t, frame, pts, mmpp))
        rt.push_ratio(t, r)
        rt.analyzer.maybe_submit(t, frame, pts, mmpp)                       # 음식 추적 (상시)
        if rt.analyzer.active:
            t_hand = rt.analyzer.hand_intake_check(t)
            if t_hand is not None: rt.force_intake(t_hand)
        if rt.pending_intakes and rt.analyzer.active:                    # 투입 감지 → 직전 검출들 중 최선을 그 입에 적용
            with rt.lock: idx, ti = rt.pending_intakes[0]
            if (t >= ti + 1.2 and rt.analyzer.pending == 0) or t > ti + 3.0:
                with rt.lock: rt.pending_intakes.pop(0)
                rt.analyzer.apply_intake(idx, ti)
        if (not args.nogui and i % args.draw_every == 0) or (args.snap_s and t >= next_snap):
            canvas = draw_overlay(frame, rt, pts)
            if args.snap_s and t >= next_snap:                           # 오버레이 스냅샷 저장 (원격 확인용)
                ok_, buf = cv2.imencode(".jpg", canvas); open(os.path.join(args.debug_dir, f"snap_{t:07.2f}s.jpg"), "wb").write(buf.tobytes())
                next_snap += args.snap_s
        _p3 = time.perf_counter()
        if not args.nogui:
            if i % args.draw_every == 0: cv2.imshow("chew monitor v0.5", canvas)
            k = cv2.waitKey(1) & 0xFF
            if k == ord("q"): break
            if k in [ord(str(d)) for d in range(1, 6)]:
                with rt.lock: rt.planner.set_food(tier=int(chr(k)))
            if k == ord("0"):
                with rt.lock: rt.planner.set_food(name="없음", prob=1.0)
        if prof is not None:
            _p4 = time.perf_counter(); prof["wait"].append(_p1 - _p0); prof["landmark"].append(_p2 - _p1); prof["push+overlay"].append(_p3 - _p2); prof["show"].append(_p4 - _p3)
        i += 1
    if prof is not None:
        for k_, v_ in prof.items(): v_ = np.array(v_) * 1000; print(f"  [prof] {k_:13s} median {np.median(v_):5.1f} ms  p90 {np.percentile(v_, 90):5.1f} ms")
    if grab is not None: grab.ok = False
    cap.release(); rt.analyzer.close()
    if not args.nogui: cv2.destroyAllWindows()
    late = [f for tt, f in fps_hist if tt > t / 2]
    rt.save_log(args.log); print(f"저장: {args.log}  (프레임 {i}, 평균 {i/max(t,1e-6):.1f} fps, 후반 {np.median(late) if late else 0:.1f} fps, 얼굴 검출 실패 {n_fail} = {n_fail/max(i,1)*100:.1f}%, 추론 건너뜀 {rt.dropped_steps})")
    return rt


def run_theta_replay(args):
    """θ60 npy 를 30 fps 로 재생 (랜드마크 단계 생략) — 오프라인 셀 19 와 비교용. 부피는 기본값."""
    rt = RealTimeChew(args.model, spoon_ml=args.spoon_ml)
    th60 = np.load(args.theta).astype(np.float64)                    # 이미 기준선 제거된 θ[rad]
    ratio = th60 * 100.0 / 55.0                                      # push_ratio 의 역변환
    t0 = time.perf_counter()
    for i in range(0, len(ratio), 2):                                # 30 fps
        rt.push_ratio(i / 60.0, ratio[i])
    print(f"재생 {len(ratio)/60:.0f} s 를 {time.perf_counter()-t0:.1f} s 에 처리 (추론 1회 {rt.infer_ms:.1f} ms)")
    rt.save_log(args.log); print("저장:", args.log)
    return rt


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=os.path.join(HERE, "..", "models", "model_v04.pt")); ap.add_argument("--task", default="face_landmarker.task")
    ap.add_argument("--cam", type=int, default=0); ap.add_argument("--video", default=None); ap.add_argument("--theta", default=None)
    ap.add_argument("--width", type=int, default=1280); ap.add_argument("--height", type=int, default=720)
    ap.add_argument("--rot", action="store_true"); ap.add_argument("--nogui", action="store_true"); ap.add_argument("--fast", action="store_true")
    ap.add_argument("--spoon_ml", type=float, default=SPOON_ML, help="부피 측정 실패 시 숟가락 음식 기본값 [mL]")
    ap.add_argument("--intake_mm", type=float, default=INTAKE_MM, help="투입 판정 벌림 [mm] (숟가락 25, 손으로 먹는 과일 18~20)")
    ap.add_argument("--nofood", action="store_true", help="CLIP 음식 분류 끄기(수동 키 1~5)")
    ap.add_argument("--novol", action="store_true", help="CLIPSeg 부피 측정 끄기(기본값 부피)")
    ap.add_argument("--start_s", type=float, default=0.0); ap.add_argument("--max_s", type=float, default=0.0, help="처리 길이 [s], 0 = 끝까지(웹캠은 q)")
    ap.add_argument("--snap_s", type=float, default=0.0, help="N 초마다 오버레이 스냅샷을 debug_dir 에 저장")
    ap.add_argument("--draw_every", type=int, default=2, help="오버레이를 N 프레임마다 그림 (CPU 절약)")
    ap.add_argument("--sync", action="store_true", help="창 추론을 카메라 루프 안에서 동기 실행 (디버그)")
    ap.add_argument("--debug_dir", default="rt_debug"); ap.add_argument("--log", default="rt_log.csv")
    a = ap.parse_args()
    INTAKE_MM = a.intake_mm
    run_theta_replay(a) if a.theta else run_camera(a)
