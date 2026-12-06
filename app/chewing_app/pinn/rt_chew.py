# ============================================================
# rt_chew.py — v0.5 실시간 저작 모니터 (웹캠 / 영상 파일 / θ 재생)
#   폰·웹캠 프레임 → MediaPipe 랜드마크 → θ(t) 링버퍼 → 0.5 s 마다 11 s 창 추론(v0.4 모델, θ만)
#   → 온라인 저작 카운트(한 입 단위) + 총 교합력 F̂ 파형 + 피드백 → 화면 오버레이 + CSV 로그
#
# 실행 예
#   python rt_chew.py --model model_v04.pt                       # 웹캠 0
#   python rt_chew.py --model model_v04.pt --video 먹는모습.mp4   # 영상 파일을 실시간처럼
#   python rt_chew.py --model model_v04.pt --theta porridge_theta60.npy --nogui   # θ 재생(검증용)
# 같은 폴더에 jaw_sim.py, pinn_train.py, real_video.py, face_landmarker.task 가 있어야 한다.
# ============================================================
import argparse, time, os, sys, csv, collections
import numpy as np, torch
from scipy.signal import find_peaks, savgol_filter

try:
    import pinn_train as pt          # 비공개 PINN 모듈 — 공개 저장소에는 없다
except ImportError:
    pt = None
import real_video as rv
from food_planner import FoodClassifier, ChewPlanner, SPOON_ML, TIER_NAME

FOREHEAD, NOSE, CHIN = 10, 1, 152
FPS_MODEL = 60                 # 모델 입력 프레임률
WIN_S, HOP_S = 11.0, 0.5       # 추론 창, 갱신 간격
LAG_S = 0.25                   # 출력 지연: 창 끝 0.25 s 는 미분 필터 경계라 다음 갱신에서 확정
INTAKE_MM = 25.0               # 이보다 크게 벌리면 투입
INTAKE_GAP_S = 1.5
TROUGH_PROM_MM = 2.0           # 저작 주기(극소) 돌출 최소
TROUGH_DIST_S = 0.3            # 불응기
FORCE_HALF_S = 0.15            # 극소 ±0.15 s 안 F̂ 최대 = 그 저작의 힘

# 모델마다 학습한 세계가 다르다. K = θ 스케일(이마–코 55 mm 기준이면 1.0, 실측 88 mm 기준이면 1.6), fps = 학습한 측정 조건.
# K 는 θ, 주기 판정 임계(0.15·K rad), 투입·저작 임계(mm)에 똑같이 곱한다(연구 코드 train_s16.py 의 real() 과 같은 방식).
MODEL_PROFILES = {
    "model_v04.pt": (1.0, 30), "model_v041.pt": (1.0, 30), "model_v042.pt": (1.0, 30),      # 원래 세계. v042 = 논문 기준
    "model_s16_full_seed0.pt": (1.6, 30), "model_comp_L.pt": (1.6, 30),                     # s16 세계, 30 fps 조건
    "model_base3_P_seed0.pt": (1.6, 60), "model_base3_T_seed0.pt": (1.6, 60),               # s16 세계, 60 fps 조건 (2026-11-13)
    "model_v043.pt": (1.6, 60),                                                             # v0.4.3 실시간 부분(dual·MIX, 봉우리 손실 + 잡음 섞어 학습), 시드 2 (2026-12-01)
    "model_v043_ens3.pt": (1.6, 60),                                                        # 같은 모델 시드 0~2 평균. 추론이 3배(실행 중 0.65~1.15 s, 밀림) → 실시간에는 못 쓰고 기록 재생용
}
FACE_MM_DEFAULT = 88.0         # 이마(10)–코(1) 길이. K = 이 길이 / 55. 사람마다 재면(face_scale.py) set_face_mm 으로 바꾼다
FACE_MM_RANGE = (70.0, 105.0)  # 이 밖의 측정값은 쓰지 않는다(잘못 잰 것으로 본다)
# 보조 신호(있을 때만 쓴다. 없으면 예전과 똑같이 동작). 값은 2026-11-13 기존 영상 4개로 정했다(tests/README 참고).
JAW_GATE = 0.03                # 극소 ±0.4 s 안 jawOpen 블렌드셰이프 변화가 이보다 작으면 저작으로 세지 않는다(고개 움직임이 만든 가짜 저작)
JAW_GATE_REL, JAW_GATE_MAX = 0.3, 0.10     # 본인 저작의 턱 움직임 가운데값의 0.3배 미만은 저작이 아님(상한 0.10). 죽·대창 영상 장면 대조(2026-11-18)로 정한 첫 설정값
LIP_INTAKE = 0.35              # 입술 안쪽 틈 / 이마–코 가 이 값을 위로 넘으면 투입(θ 임계와 OR)
HAND_NEAR = 1.5                # 손 추적이 켜져 있으면: 투입 −1.0~+0.5 s 안에 손이 입에서 이마–코의 1.5배 안에 있어야 투입 (99 = 손 없음)
AUX_HALF_S = 0.4
# 저작이 아닌 턱 움직임 거르기 (2026-12-01). 죽·대창 영상에서 앱이 센 저작 119개를 프레임으로 판정해 정했다(20_PINN_정확도_개선/exp10_*, 결과 문서 5-7절).
# 대창에서 정하고 죽에서 검증: 진짜 29개 중 26개 유지, 아님 13개 중 9개 거름. 판정은 한 사람(Claude)이 했고 검증되지 않았다.
LIP_CHEW_MAX = 0.12            # 극소 ±0.4 s 안 입술 틈 / 이마–코 최대가 이보다 크면 저작 아님(음식이 다가올 때·베어 물 때·핥을 때·마실 때 입이 벌어진다)
LIP_CHEW_REL = 3.0             # 본인 저작 8회 뒤에는 최근 저작 입술 틈 가운데값의 3배까지 허용(입을 벌리고 씹는 사람의 진짜 저작을 버리지 않게)
RHYTHM_S = 1.5                 # 앞뒤 1.5 s 안에 다른 턱 극소가 없는 외톨이 움직임은 저작 아님. 뒤를 보려고 최대 1.5 s 늦게 센다. 판정한 진짜 저작의 간격은 90%가 1.0~1.1 s 안이었으나 천천히 씹는 사람을 위해 1.5 s
def profile_for(model_path):
    return MODEL_PROFILES.get(os.path.basename(str(model_path)), (1.0, 30))


class RingBuffer:
    """(t, θ_raw) 링버퍼. θ_raw 는 [rad], 기준선 제거 전."""
    def __init__(self, seconds=WIN_S + 1.0):
        self.t = collections.deque(); self.th = collections.deque(); self.keep = seconds
    def push(self, t, th):
        self.t.append(t); self.th.append(th)
        while self.t and self.t[0] < t - self.keep:
            self.t.popleft(); self.th.popleft()
    def window(self, seconds=WIN_S):
        if len(self.t) < 2: return None, None
        t = np.array(self.t); th = np.array(self.th, dtype=np.float64)
        m = t >= t[-1] - seconds
        t, th = t[m], th[m]
        ok = np.isfinite(th)
        if ok.sum() < 10: return None, None
        th = np.interp(t, t[ok], th[ok])                              # 검출 실패 프레임 보간
        t60 = np.arange(t[0], t[-1], 1.0 / FPS_MODEL)
        return t60, np.interp(t60, t, th).astype(np.float32)


class ChewState:
    """한 입 단위 온라인 카운터. 극소(닫힘→열림 전환)를 저작 1회로 센다."""
    def __init__(self, spoon_ml=SPOON_ML, k=1.0):
        self.intake_mm = INTAKE_MM * k; self.prom_mm = TROUGH_PROM_MM * k   # 임계는 모델의 θ 단위로
        self.bite = 0; self.chews_in_bite = 0; self.total_chews = 0
        self.last_trough_t = -1e9; self.last_intake_t = -1e9
        self.counted = collections.deque(maxlen=400)     # 이미 센 극소 시각
        self.forces = []                                 # (t, F̂ 피크) 이번 입
        self.all_forces = []
        self.consumed_ml = 0.0; self.spoon_ml = spoon_ml
        self.msg = ""
        self.rejected = 0; self.rejected_t = collections.deque(maxlen=400); self.lip_intakes = 0; self.last_lip_intake_t = -1e9
        self.jaw_ranges = collections.deque(maxlen=30)
        self.lip_maxes = collections.deque(maxlen=30)                    # 센 저작의 입술 틈 최대(본인 기준)
        self.rhythm_t = collections.deque(maxlen=50)                     # 턱 움직임 조건을 통과한 극소(입술로 거른 것 포함): 리듬 판정의 이웃
        self.pending = None                                              # 앞 이웃이 없어 뒤 이웃을 기다리는 극소 (t, F 봉우리)
        self.lip_rejected = 0; self.rhythm_rejected = 0
        self.intake_rejected = 0; self.intake_rejected_t = collections.deque(maxlen=100)
    def jaw_gate(self):
        """저작으로 인정하는 최소 턱 움직임(jawOpen 변화). 처음 8회까지는 JAW_GATE, 그 뒤에는 이 사람이 최근 30회 씹을 때의 가운데값의 JAW_GATE_REL 배
        (JAW_GATE 이상, JAW_GATE_MAX 이하). 숟가락을 턱 앞에 들고 있을 때 얼굴 점이 흔들려 생기는 가짜 저작(변화 0.03~0.08)을 거른다.
        사람마다 턱을 움직이는 크기가 달라 고정값 대신 본인 기준으로 둔다(약하게 씹는 사람의 진짜 저작을 버리지 않게)."""
        if len(self.jaw_ranges) < 8: return JAW_GATE
        return float(min(JAW_GATE_MAX, max(JAW_GATE, JAW_GATE_REL * float(np.median(self.jaw_ranges)))))
    def lip_gate(self):
        if len(self.lip_maxes) < 8: return LIP_CHEW_MAX
        return float(max(LIP_CHEW_MAX, LIP_CHEW_REL * float(np.median(self.lip_maxes))))
    def _accept(self, ti, fpk, new_chews):
        self.last_trough_t = max(self.last_trough_t, ti)
        self.chews_in_bite += 1; self.total_chews += 1
        self.forces.append((ti, fpk)); self.all_forces.append((ti, fpk)); new_chews.append(fpk)
    def update(self, t60, th_mm, F, now, aux=None):
        """t60/th_mm/F: 현재 11 s 창. 창 안의 새 극소·투입만 처리. aux = (t, jawOpen, 입술 틈 비) 또는 None."""
        sm = savgol_filter(th_mm, 11, 3) if len(th_mm) >= 11 else th_mm
        new_bites, new_chews = 0, []
        ta = ja = la = ha = None
        if aux is not None and len(aux[0]) >= 3:
            ta, ja, la, ha = aux
        # 투입: θ 가 임계를 위로 넘거나(예전 규칙), 입술 틈이 LIP_INTAKE 를 위로 넘을 때
        cand = [(t60[i], False) for i in np.where((sm[1:] > self.intake_mm) & (sm[:-1] <= self.intake_mm))[0] + 1]
        if la is not None and LIP_INTAKE is not None and np.isfinite(la).any():
            lf = np.where(np.isfinite(la), la, 0.0)
            cand += [(ta[i], True) for i in np.where((lf[1:] > LIP_INTAKE) & (lf[:-1] <= LIP_INTAKE))[0] + 1]
        hand_on = ha is not None and HAND_NEAR is not None and np.isfinite(ha).any()      # 손 추적이 돌고 있을 때만 손 조건을 건다
        for ti, by_lip in sorted(cand):
            if hand_on:
                if now - ti < 0.3 or ti <= now - HOP_S - 0.6 or ti <= self.last_intake_t + INTAKE_GAP_S: continue   # 손 표본이 들어올 시간을 0.3 s 준다
                if any(abs(ti - x) < 0.2 for x in self.intake_rejected_t): continue
                seg = ha[(ta >= ti - 1.0) & (ta <= ti + 0.5) & np.isfinite(ha)]
                if len(seg) and float(seg.min()) > HAND_NEAR:                    # 입 주변에 손이 없으면 투입이 아니다
                    self.intake_rejected += 1; self.intake_rejected_t.append(ti); continue
            if ti > self.last_intake_t + INTAKE_GAP_S and (hand_on or ti > now - HOP_S - 0.3):
                self.lip_intakes += int(by_lip)
                if by_lip: self.last_lip_intake_t = ti
                self.last_intake_t = ti; self.bite += 1; self.chews_in_bite = 0
                self.forces = []; self.consumed_ml += self.spoon_ml; new_bites += 1
                self.msg = f"bite #{self.bite}"
        # 리듬: 뒤 이웃을 기다리던 극소가 RHYTHM_S 넘게 외톨이로 남았으면 버린다
        horizon = t60[-1] - 0.4
        if self.pending is not None and horizon - self.pending[0] > RHYTHM_S + 0.05:
            self.rejected += 1; self.rejected_t.append(self.pending[0]); self.rhythm_rejected += 1; self.pending = None
        # 저작 극소: 창 끝 0.4 s 는 아직 극소 확정이 안 되므로 제외
        tr, _ = find_peaks(-sm, distance=int(TROUGH_DIST_S * FPS_MODEL), prominence=self.prom_mm)
        for i in tr:
            ti = t60[i]
            if ti > t60[-1] - 0.4: continue
            if ti < now - HOP_S - 1.0: continue                       # 오래된 창 부분은 이미 처리됨
            if any(abs(ti - c) < 0.12 for c in self.counted): continue
            if sm[max(0, i - 15):i + 15].max() > self.intake_mm: continue  # 투입 스윙은 저작 아님
            if abs(ti - self.last_lip_intake_t) < 0.3: continue            # 입술 틈으로 잡은 투입 스윙도 저작 아님
            if ja is not None and JAW_GATE is not None:                    # 턱이 실제로 움직였는지 jawOpen 으로 확인
                seg = ja[(ta >= ti - AUX_HALF_S) & (ta <= ti + AUX_HALF_S)]; seg = seg[np.isfinite(seg)]
                if len(seg) >= 3 and float(np.ptp(seg)) < self.jaw_gate():
                    self.counted.append(ti); self.rejected += 1; self.rejected_t.append(ti); continue
                if len(seg) >= 3: self.jaw_ranges.append(float(np.ptp(seg)))
            self.counted.append(ti)
            prev_near = any(0 < ti - r <= RHYTHM_S for r in self.rhythm_t)
            self.rhythm_t.append(ti)
            if self.pending is not None and 0 < ti - self.pending[0] <= RHYTHM_S:      # 기다리던 극소에 뒤 이웃이 생겼다 → 그것부터 센다
                self._accept(self.pending[0], self.pending[1], new_chews); self.pending = None
            lm = None
            if la is not None and LIP_CHEW_MAX is not None:                # 입술이 벌어져 있으면 저작이 아니다
                sl = la[(ta >= ti - AUX_HALF_S) & (ta <= ti + AUX_HALF_S)]; sl = sl[np.isfinite(sl)]
                if len(sl) >= 3:
                    lm = float(sl.max())
                    if lm > self.lip_gate():
                        self.rejected += 1; self.rejected_t.append(ti); self.lip_rejected += 1; continue
            k = int(FORCE_HALF_S * FPS_MODEL)
            fpk = float(F[max(0, i - k):i + k].max()) if len(F) else 0.0
            if lm is not None: self.lip_maxes.append(lm)
            if prev_near or RHYTHM_S is None:
                self._accept(ti, fpk, new_chews)
            else:                                                           # 앞 이웃이 없다 → 뒤 이웃이 RHYTHM_S 안에 오면 센다
                if self.pending is not None:
                    self.rejected += 1; self.rejected_t.append(self.pending[0]); self.rhythm_rejected += 1
                self.pending = (ti, fpk)
        return new_bites, new_chews


class RealTimeChew:
    def __init__(self, model_path, device="cpu", spoon_ml=10.0, scale_k=None):
        sd = torch.load(model_path, map_location=device)
        sds = sd['ensemble'] if isinstance(sd, dict) and 'ensemble' in sd else [sd]      # 'ensemble' = 시드 여러 개의 가중치 목록 → 출력을 평균한다
        self.models = []
        for one in sds:
            m = pt.Estimator(hidden=128, layers=2); m.load_state_dict(one); m.eval(); self.models.append(m)
        self.model = self.models[0]
        self.device = device; self.face_mm = None                                         # 사람에게서 잰 이마–코 길이(없으면 모델 기본값)
        k_prof, self.train_fps = profile_for(model_path)
        self.K = float(k_prof if scale_k is None else scale_k)
        self.buf = RingBuffer(); self.state = ChewState(spoon_ml, self.K)
        self.aux = collections.deque()                                    # (t, jawOpen, 입술 틈 비) — 있을 때만
        self.last_infer_t = -1e9
        self.F_hist = collections.deque(maxlen=int(WIN_S * FPS_MODEL))   # (t, F̂) 표시용
        self.th_hist = collections.deque(maxlen=int(WIN_S * FPS_MODEL))
        self.infer_ms = 0.0
        self.log = []
        self.planner = ChewPlanner(spoon_ml); self.classifier = None      # run_camera 에서 CLIP 로드
        self.want_roi = False                                             # 투입 감지 → 다음 프레임에서 ROI 분류
        self.bite_log = []

    def push_ratio(self, t, ratio, jaw=None, lip=None, hand=None):
        """ratio = |P152−P1| / |P10−P1| (NaN 허용). θ_raw = ratio × 55·K/100 [rad] (K=1.6 이면 이마–코 88 mm)
        jaw = jawOpen 블렌드셰이프(0~1), lip = 입술 안쪽 틈(13–14) / 이마–코. 둘 다 선택."""
        th = ratio * 55.0 * self.K / 100.0 if np.isfinite(ratio) else np.nan
        self.buf.push(t, th)
        if jaw is not None or lip is not None or hand is not None:      # hand = 손–입 거리 / 이마–코 (새 표본이 있을 때만; 99 = 손 없음)
            self.aux.append((t, np.nan if jaw is None else jaw, np.nan if lip is None else lip, np.nan if hand is None else hand))
            while self.aux and self.aux[0][0] < t - (WIN_S + 1.0): self.aux.popleft()
        if t - self.last_infer_t >= HOP_S:
            self.last_infer_t = t
            self.step(t)

    def set_face_mm(self, mm):
        """그 사람의 이마–코 길이[mm]로 θ 단위를 바꾼다(K = mm / 55). 이미 쌓인 θ 와 임계도 같은 비율로 바꾼다.
        s16 세계 모델(K 기본 1.6)에서만 뜻이 있다. 범위 밖이면 무시하고 False."""
        if self.K < 1.3 or not (FACE_MM_RANGE[0] <= mm <= FACE_MM_RANGE[1]): return False
        k = float(mm) / 55.0; r = k / self.K
        self.buf.th = collections.deque(v * r for v in self.buf.th)
        self.state.intake_mm *= r; self.state.prom_mm *= r
        self.K = k; self.face_mm = float(mm); return True

    def step(self, now):
        t60, th = self.buf.window()
        if t60 is None or len(th) < 120: return
        base = np.percentile(th, 2)                                   # 창별 기준선 (학습 전처리와 동일)
        seg = th - base
        t0 = time.perf_counter()
        seg32 = seg.astype(np.float32)                                # 연구 코드 real() 과 같은 입력: 주기 판정 임계만 K 배
        x = pt.build_features(seg32[None], np.zeros_like(seg32)[None], None, th_contact=0.15 * self.K, use_s=False)[0]
        with torch.no_grad():
            xt = torch.tensor(x, device=self.device)
            F = np.mean([m(xt)[0][0].cpu().numpy() for m in self.models], 0) * pt.F_SCALE
        self.infer_ms = (time.perf_counter() - t0) * 1000
        th_mm = seg * 100.0
        prev_chews = self.state.chews_in_bite
        aux = None
        if len(self.aux) >= 3:
            A = np.array(self.aux, dtype=np.float64); aux = (A[:, 0], A[:, 1], A[:, 2], A[:, 3])
        nb, nc = self.state.update(t60, th_mm, F, now, aux)
        if nb:                                                            # 새 한 입: 이전 입 마감 → 계획 초기화 → 음식 분류 요청
            if self.state.bite - nb >= 1:
                ok = self.planner.close_bite(self.state.bite - nb, prev_chews)
                self.bite_log.append(self.planner.history[-1])
            ti = self.state.last_intake_t                                  # 이 투입 직전의 마지막 저작이 3초 안이면 '씹는 중에 더 넣은 것'
            lt = max((c for c in self.state.counted if c <= ti), default=-1e9)
            self.planner.new_bite(self.state.spoon_ml, still_chewing=(self.state.bite - nb >= 1 and ti - lt < 3.0)); self.want_roi = True
        for fpk in nc: self.planner.add_chew(fpk)                          # 저작마다 힘으로 목표 보정
        if self.classifier is not None:
            r = self.classifier.pop()
            if r: self.planner.set_food(name=r[0], prob=r[1])
        # 표시·로그: 마지막 HOP 구간만 새로 추가
        m = (t60 > (self.log[-1][0] if self.log else -1e9)) & (t60 <= t60[-1] - LAG_S)
        for ti, a, f in zip(t60[m], th_mm[m], F[m]):
            self.th_hist.append((ti, a)); self.F_hist.append((ti, f))
            self.log.append((ti, a, f, self.state.bite, self.state.chews_in_bite, self.state.total_chews))

    def feedback(self):
        s = self.state
        if s.bite == 0: return "음식을 기다리는 중 (숟가락을 입에 넣으면 시작)"
        if s.forces and self.planner.F_ref:
            med = np.median([f for _, f in s.forces[-5:]])
            if med > 1.8 * self.planner.F_ref: return f"{s.chews_in_bite}/{self.planner.needed}  너무 세게 물어요 ({med:.0f} N)"
        return self.planner.advice(s.chews_in_bite)

    def save_log(self, path):
        with open(path, "w", newline="") as f:
            w = csv.writer(f); w.writerow(["t", "opening_mm", "F_hat_N", "bite", "chews_in_bite", "total_chews"])
            w.writerows(self.log)
        with open(path.replace(".csv", "_chews.csv"), "w", newline="") as f:
            w = csv.writer(f); w.writerow(["t_trough", "F_peak_N"]); w.writerows(self.state.all_forces)
        with open(path.replace(".csv", "_bites.csv"), "w", newline="", encoding="utf-8-sig") as f:      # food names are Korean
            w = csv.writer(f); w.writerow(["bite", "food", "volume_ml", "needed", "chews", "ok"]); w.writerows(self.bite_log)


# ---------------- 프레임 → ratio ----------------
class Landmarker:
    def __init__(self, task_path="face_landmarker.task"):
        import mediapipe as mp
        from mediapipe.tasks import python as mpp
        from mediapipe.tasks.python import vision as mpv
        self.mp = mp
        opts = mpv.FaceLandmarkerOptions(base_options=mpp.BaseOptions(model_asset_path=task_path),
                                         running_mode=mpv.RunningMode.VIDEO, num_faces=1)
        self.lm = mpv.FaceLandmarker.create_from_options(opts)
    def ratio(self, frame_bgr, t_ms):
        import cv2
        h, w = frame_bgr.shape[:2]
        img = self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB))
        res = self.lm.detect_for_video(img, int(t_ms))
        if not res.face_landmarks: return np.nan, None
        lm = res.face_landmarks[0]
        P = lambda k: np.array([lm[k].x * w, lm[k].y * h])
        fn = np.linalg.norm(P(FOREHEAD) - P(NOSE))
        return np.linalg.norm(P(CHIN) - P(NOSE)) / max(fn, 1e-6), (P(NOSE), P(CHIN), P(FOREHEAD))


def draw_overlay(frame, rt, pts):
    import cv2
    h, w = frame.shape[:2]
    panel_h = 220
    canvas = np.zeros((h + panel_h, w, 3), np.uint8); canvas[:h] = frame
    if pts is not None:
        for p, c in zip(pts, [(0, 255, 255), (0, 0, 255), (255, 255, 0)]):
            cv2.circle(canvas, tuple(int(v) for v in p), 4, c, -1)
    s = rt.state
    p = rt.planner
    lines = [f"bite {s.bite}  chews {s.chews_in_bite} (total {s.total_chews})   consumed ~{s.consumed_ml:.0f} ml",
             p.status(s.chews_in_bite) + (f"  [{p.prob*100:.0f}%]" if p.prob else "") + f"   F_ref {p.F_ref:.0f} N" if p.F_ref else p.status(s.chews_in_bite),
             "F_hat last chews: " + " ".join(f"{f:.0f}" for _, f in s.forces[-6:]) + " N",
             rt.feedback(), f"infer {rt.infer_ms:.0f} ms   keys: 1-5 food hardness, q quit"]
    for i, ln in enumerate(lines):
        cv2.putText(canvas, ln, (10, 28 + 26 * i), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
    # 아래 패널: opening(회색) + F̂(빨강) 최근 11 s
    y0 = h; cv2.rectangle(canvas, (0, y0), (w, y0 + panel_h), (30, 30, 30), -1)
    if len(rt.th_hist) > 2:
        th = np.array([a for _, a in rt.th_hist]); F = np.array([f for _, f in rt.F_hist])
        x = np.linspace(10, w - 10, len(th)).astype(int)
        y_th = (y0 + panel_h - 10 - np.clip(th, 0, 45) / 45 * (panel_h - 30)).astype(int)
        y_F = (y0 + panel_h - 10 - np.clip(F, 0, 150) / 150 * (panel_h - 30)).astype(int)
        for i in range(1, len(x)):
            cv2.line(canvas, (x[i-1], y_th[i-1]), (x[i], y_th[i]), (180, 180, 180), 1)
            cv2.line(canvas, (x[i-1], y_F[i-1]), (x[i], y_F[i]), (0, 0, 255), 2)
        cv2.putText(canvas, "opening 0-45 mm (gray)   F_hat 0-150 N (red)   last 11 s", (10, y0 + 18), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)
    return canvas


def run_camera(args):
    import cv2
    rt = RealTimeChew(args.model, spoon_ml=args.spoon_ml)
    if not args.nofood: rt.classifier = FoodClassifier(); rt.classifier = rt.classifier if rt.classifier.available else None
    lmk = Landmarker(args.task)
    cap = cv2.VideoCapture(args.video if args.video else args.cam)
    fps_src = cap.get(cv2.CAP_PROP_FPS) or 30.0
    t_start = time.perf_counter(); i = 0
    print("q 로 종료. 로그:", args.log)
    while True:
        ok, frame = cap.read()
        if not ok: break
        if args.video:
            t = i / fps_src                                          # 영상 파일: 파일 시간축
            while time.perf_counter() - t_start < t and not args.fast: time.sleep(0.001)
        else:
            t = time.perf_counter() - t_start
        if args.rot: frame = cv2.rotate(frame, cv2.ROTATE_90_CLOCKWISE)
        r, pts = lmk.ratio(frame, t * 1000)
        rt.push_ratio(t, r)
        if rt.want_roi and pts is not None and rt.classifier is not None:  # 투입 순간 입 주변 ROI → CLIP
            nose, chin, forehead = pts; fn = np.linalg.norm(forehead - nose)
            c = (nose + chin) / 2; R = int(1.6 * fn)
            x0, y0 = max(0, int(c[0] - R)), max(0, int(c[1] - R * 0.6))
            roi = frame[y0:int(c[1] + R * 1.2), x0:int(c[0] + R)]
            if roi.size: rt.classifier.classify_async(cv2.cvtColor(roi, cv2.COLOR_BGR2RGB)); rt.want_roi = False
        if not args.nogui:
            cv2.imshow("chew monitor v0.5", draw_overlay(frame, rt, pts))
            k = cv2.waitKey(1) & 0xFF
            if k == ord("q"): break
            if k in [ord(str(d)) for d in range(1, 6)]: rt.planner.set_food(tier=int(chr(k)))
        i += 1
    cap.release()
    if not args.nogui: cv2.destroyAllWindows()
    rt.save_log(args.log); print("저장:", args.log)
    return rt


def run_theta_replay(args):
    """θ60 npy 를 30 fps 로 재생 (랜드마크 단계 생략) — 오프라인 셀 19 와 비교용"""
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
    ap.add_argument("--model", default="model_v042.pt"); ap.add_argument("--task", default="face_landmarker.task")
    ap.add_argument("--cam", type=int, default=0); ap.add_argument("--video", default=None); ap.add_argument("--theta", default=None)
    ap.add_argument("--rot", action="store_true"); ap.add_argument("--nogui", action="store_true"); ap.add_argument("--fast", action="store_true")
    ap.add_argument("--spoon_ml", type=float, default=SPOON_ML); ap.add_argument("--nofood", action="store_true", help="CLIP 음식 분류 끄기(수동 키 1~5)"); ap.add_argument("--log", default="rt_log.csv")
    a = ap.parse_args()
    run_theta_replay(a) if a.theta else run_camera(a)
