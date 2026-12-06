"""
Runs the chewpinn_rt v0.5 pipeline (GRU-PINN v0.4, θ-only) in a background thread.

main loop  --(t, ratio, mouth ROI)-->  PinnWorker  --snapshot-->  guidance / screens

  * ratio = |chin - nose| / |forehead - nose| from the 478 MediaPipe landmarks (same as rt_chew.Landmarker)
  * RealTimeChew keeps an 11 s θ ring buffer and infers F̂ every 0.5 s (100-200 ms on this CPU -> off the main thread)
  * intake (opening > 25 mm) starts a bite; θ troughs are chews, each with its F̂ peak
  * food: at intake, up to `vote_frames` mouth ROIs (0.35 s apart) are classified with CLIP zero-shot against the
    classes in food_db.json; probabilities are averaged; below `min_prob` the food is reported as '미확인'
    and the previous target is kept. A custom YOLO food model can replace CLIP (--food-yolo) using the same DB.
  * ChewPlanner corrects the target with the person's own force baseline (F_ref)

snapshot() is lock-free (scalar reads are atomic under the GIL); the plot history is copied at most every 100 ms.
sync=True processes pushes inline (offline replay / tests).
"""
from __future__ import annotations

import json
import sys
import threading
import time
from collections import deque
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
PINN_DIR = HERE / 'pinn'
sys.path.insert(0, str(PINN_DIR))

import food_planner as fp                                      # noqa: E402
from rt_chew import RealTimeChew, INTAKE_MM, TROUGH_PROM_MM    # noqa: E402
from food_planner import FoodClassifier, TIER_NAME             # noqa: E402

FOREHEAD, NOSE, CHIN = 10, 1, 152


def load_food_db(path: Path, only=None):
    """Merge food_db.json into food_planner's tables (the planner and CLIP prompts read them).
    only = list of food names to keep (today's menu candidates); None keeps everything."""
    db = json.loads(Path(path).read_text(encoding='utf-8'))
    fp.FOOD_TABLE.clear(); fp.PORTION_ML.clear()
    for name, v in db['foods'].items():
        if only is not None and name not in only:
            continue
        fp.FOOD_TABLE[name] = (int(v['tier']), int(v['base']), v['prompt'])
        fp.FOOD_REF[name] = v
        if 'portion_ml' in v:
            fp.PORTION_ML[name] = float(v['portion_ml'])
    return db


class FoodVoter:
    """Average CLIP probabilities over a few ROIs taken right after an intake."""

    def __init__(self, fc: FoodClassifier, min_prob: float, n_frames: int):
        self.fc, self.min_prob, self.n = fc, min_prob, n_frames
        self.probs = []
        self.result = None            # (name, prob, top3)
        self.lock = threading.Lock()

    def classify(self, roi_rgb):
        import torch
        from PIL import Image
        with torch.no_grad():
            ii = self.fc.proc(images=Image.fromarray(roi_rgb), return_tensors='pt')
            e = self.fc.model.get_image_features(**ii)
            if hasattr(e, 'pooler_output'):
                e = e.pooler_output
            e = e / e.norm(dim=-1, keepdim=True)
            p = (100 * e @ self.fc.text_emb.T).softmax(-1)[0].numpy()
        with self.lock:
            self.probs.append(p)
            if len(self.probs) >= self.n:
                self._finish()

    def _finish(self):
        p = np.mean(self.probs, axis=0)
        order = np.argsort(-p)[:3]
        top3 = [(self.fc.names[k], float(p[k])) for k in order]
        k = int(order[0])
        self.result = (self.fc.names[k], float(p[k]), top3)
        self.probs = []

    def start(self):
        with self.lock:
            self.probs = []

    def pop(self):
        with self.lock:
            r = self.result; self.result = None
        return r


class PinnWorker:
    def __init__(self, model_path: Path, spoon_ml: float = 12.0, use_clip: bool = True, sync: bool = False,
                 torch_threads: int = 2, food_db: Path = HERE / 'food_db.json', profile=None, classes=None):
        import torch
        torch.set_num_threads(torch_threads)
        self.db = load_food_db(food_db, classes)
        self.rt = RealTimeChew(str(model_path), spoon_ml=spoon_ml)
        self.rt.planner.profile = profile          # None -> legacy target formula; Profile(age, sex) -> norm_model reference
        if classes:                                # start from the first menu item instead of the built-in default food
            self.rt.planner.set_food(name=classes[0])
        self.rt.planner._recompute()
        self.lock = threading.Lock()            # only for set_food / save_log
        self._q = deque(maxlen=4000)
        self._stop = False
        self.sync = sync
        self.use_clip = use_clip
        self.clip_status = 'loading' if use_clip else 'off'
        self.voter: FoodVoter | None = None
        self._roi_slots = []                    # times at which to grab ROIs after an intake
        self._pending_rois = deque(maxlen=6)     # mouth-area pictures waiting for the food classifier
        self.food_top3 = []
        self.food_unknown = False
        self.last_t = 0.0
        self.backlog = 0
        self._hist_cache = ([], [], 0.0)
        self._clf_th = None                     # one long-lived thread for the food classifier
        if sync:
            self._load_clip()
        else:
            self._th = threading.Thread(target=self._run, daemon=True)
            self._th.start()

    # ------------------------------------------------ feed
    @staticmethod
    def ratio_from_pts(pts: np.ndarray):
        P = lambda k: pts[k, :2]
        fn = float(np.linalg.norm(P(FOREHEAD) - P(NOSE)))
        return float(np.linalg.norm(P(CHIN) - P(NOSE)) / max(fn, 1e-6)), (P(NOSE), P(CHIN), P(FOREHEAD))

    def push(self, t: float, ratio: float, frame_bgr=None, pts=None, jaw=None, lip=None, hand=None):
        """jaw = jawOpen blendshape, lip = inner-lip gap / forehead-nose (both optional; enable the chew gate and lip intake)."""
        if self.sync:
            self._process(t, ratio, jaw, lip, hand)
        else:
            self._q.append((t, ratio, jaw, lip, hand))
        # intake just detected by rt_chew -> schedule ROI grabs over the next second
        if self.rt.want_roi:
            self.rt.want_roi = False
            n = int(self.db.get('vote_frames', 3))
            self._roi_slots = [t + 0.35 * k for k in range(n)]
            if self.voter is not None:
                self.voter.start()
        if self._roi_slots and frame_bgr is not None and pts is not None and t >= self._roi_slots[0]:
            self._roi_slots.pop(0)
            nose, chin, forehead = pts
            fn = np.linalg.norm(forehead - nose)
            c = (nose + chin) / 2
            R = int(1.8 * fn)
            x0, y0 = max(0, int(c[0] - R)), max(0, int(c[1] - R * 0.7))
            roi = frame_bgr[y0:int(c[1] + R * 1.3), x0:int(c[0] + R)]
            if roi.size and self.use_clip:        # without the classifier nobody takes these out (they piled up: 53 MB in 2 min)
                self._pending_rois.append(roi[:, :, ::-1].copy())

    # ------------------------------------------------ worker
    def _load_clip(self):
        if not self.use_clip:
            return
        try:
            fc = FoodClassifier()
            if fc.available:
                self.voter = FoodVoter(fc, float(self.db.get('min_prob', 0.3)), int(self.db.get('vote_frames', 3)))
                self.clip_status = 'ready'
            else:
                self.clip_status = 'unavailable'
        except Exception as e:
            self.clip_status = f'error: {e}'

    def set_face_mm(self, mm: float):
        """Forehead-nose length measured on this person (face_scale.py).  Queued so it is applied between two samples."""
        if self.sync:
            return self.rt.set_face_mm(mm)
        self._q.append(('face_mm', mm, None, None, None))

    def _process(self, t, ratio, jaw=None, lip=None, hand=None):
        if isinstance(t, str):                  # a setting, not a sample
            if t == 'face_mm':
                print('[pinn] face length', round(ratio, 1), 'mm ->', 'applied, K = %.3f' % self.rt.K if self.rt.set_face_mm(ratio) else 'ignored')
            return
        self.rt.push_ratio(t, ratio, jaw, lip, hand)
        self.last_t = t
        if self._pending_rois and self.voter is not None and self._clf_th is None:
            # A new thread per picture leaked about 0.5 MB each (PyTorch keeps per-thread buffers): 10 MB a minute over a meal.
            self._clf_th = threading.Thread(target=self._classify_loop, daemon=True); self._clf_th.start()
        if self.voter is not None:
            r = self.voter.pop()
            if r is not None:
                name, prob, top3 = r
                self.food_top3 = top3
                if prob >= self.voter.min_prob:
                    self.food_unknown = False
                    self.rt.planner.set_food(name=name, prob=prob)
                else:
                    self.food_unknown = True          # keep the previous food / target, flag it on screen
                    self.rt.planner.prob = prob

    def _classify_loop(self):
        while not self._stop:
            if not self._pending_rois:
                time.sleep(0.02)
                continue
            try:
                self.voter.classify(self._pending_rois.popleft())
            except Exception as e:
                print('[food] classify failed:', e)

    def _run(self):
        # The food classifier takes about 30 s to load (measured 28 s on 2026-11-18).  Loaded here, it kept this thread - and so the whole chewing
        # estimate - waiting for that long at the start of every run.  It now loads on its own thread; until it is ready no food is classified.
        threading.Thread(target=self._load_clip, daemon=True).start()
        while not self._stop:
            if not self._q:
                time.sleep(0.003)
                continue
            t, ratio, jaw, lip, hand = self._q.popleft()
            self.backlog = len(self._q)
            try:
                self._process(t, ratio, jaw, lip, hand)
            except Exception as e:
                print('[pinn] step failed:', e)

    def real_chews_before(self, t_intake, lip_base=0.0, n=4, lip_max=0.06, jaw_min=0.10):
        """Of the last n counted chews before the intake swing (1 s), how many look like chewing rather than talking or tracker noise:
        lips closed (inner-lip gap < lip_max above the closed-mouth baseline within +-0.35 s) AND the jaw really moved (jawOpen range >= jaw_min).
        Read off the porridge and daechang videos frame by frame on 2026-11-16 (chewing: lips <= 0.05, jaw 0.3-0.6; talking: lips 0.07-0.15;
        spoon held in front of the chin: jaw < 0.1).  First settings from two videos of two people, not validated.  None = no lip signal."""
        import numpy as _np
        s = self.rt.state; rej = set(s.rejected_t)
        ch = [c for c in s.counted if c < t_intake - 1.0 and c not in rej][-n:]
        if not self.rt.aux or not ch:
            return None
        A = _np.array(self.rt.aux, dtype=_np.float64); k = 0; seen = 0
        for c in ch:
            m = (A[:, 0] >= c - 0.35) & (A[:, 0] <= c + 0.35); lp = A[m, 2]; jw = A[m, 1]; lp = lp[_np.isfinite(lp)]; jw = jw[_np.isfinite(jw)]
            if len(lp) < 3:
                continue
            seen += 1
            if float(lp.max()) - lip_base < lip_max and (len(jw) < 3 or float(_np.ptp(jw)) >= jaw_min):
                k += 1
        return k if seen else None

    def sync_guidance(self, guid, lip_base=0.0):
        """Call once per frame after Guidance.update: an intake that followed a swallow (or an empty mouth after a drink, or jaw movement
        that does not look like chewing) carries nothing over.  Sets b.real_chewing on the closed mouthful for MealSession."""
        b = guid.just_ended
        if b is not None and b.how_ended == 'intake':
            k = self.real_chews_before(self.rt.state.last_intake_t, lip_base)
            b.real_chewing = True if k is None else k >= 2
        if b is not None and b.how_ended == 'intake' and (not b.from_intake or b.chews > 5):    # meal_session.CRAM_MAX_CHEWS: more chews than that = swallowed, nothing left over
            self.rt.planner.drop_carry()
        elif b is not None and b.how_ended in ('swallow', 'pause', 'drink'):
            self.rt.planner.freeze()

    # ------------------------------------------------ read
    def snapshot(self) -> dict:
        s, p = self.rt.state, self.rt.planner
        now = time.perf_counter()
        th, F, ts = self._hist_cache
        if now - ts > 0.1:
            th, F = list(self.rt.th_hist), list(self.rt.F_hist)
            self._hist_cache = (th, F, now)
        forces = s.forces[-8:]
        return dict(
            bite=s.bite, chews=s.chews_in_bite, total=s.total_chews,
            last_trough_t=s.last_trough_t, last_intake_t=s.last_intake_t, last_t=self.last_t, backlog=self.backlog,
            forces=[f for _, f in forces], all_forces=len(s.all_forces),
            food=('미확인 (' + p.food + ' 유지)') if self.food_unknown else p.food,
            tier=p.tier, tier_name=TIER_NAME.get(p.tier, ''), prob=p.prob, top3=self.food_top3,
            volume=p.volume, needed=p.needed, factor=p.factor, F_ref=p.F_ref, ref=getattr(p, 'ref', None),
            consumed_ml=s.consumed_ml, infer_ms=self.rt.infer_ms, rejected=s.rejected, lip_rejected=s.lip_rejected, rhythm_rejected=s.rhythm_rejected, lip_intakes=s.lip_intakes, intake_rejected=s.intake_rejected, k=self.rt.K, train_fps=self.rt.train_fps, face_mm=self.rt.face_mm,
            th_hist=th, F_hist=F, feedback=self.rt.feedback(),
            trough_times=list(s.counted)[-40:], clip=self.clip_status,
        )

    def set_food_tier(self, tier: int):
        with self.lock:
            self.food_unknown = False
            self.rt.planner.set_food(tier=tier)

    def save_log(self, path: str):
        with self.lock:
            self.rt.save_log(path)

    def close(self):
        self._stop = True
        if not self.sync:
            self._th.join(timeout=2.0)
