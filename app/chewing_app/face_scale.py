"""Measure this person's forehead-nose length (landmarks 10-1) at the start of a meal, with the iris as the ruler.

Why: the jaw opening is turned into millimetres through the forehead-nose length.  It was a fixed number for everybody (55 mm at first, which
turned out to be about 88 mm on the two people checked on 2026-11-11).  Faces differ, so it is measured on the person instead.
Ruler: horizontal iris diameter, assumed 11.7 mm (adult studies 11.6-11.8 mm, SD about 0.4; little change after early childhood - abstracts only, see
20_PINN_정확도_개선/결과_정확도_개선_20261128.md section 5-4).  The iris size itself differs by about +-4 % between people; that part stays.

How (same as 20_PINN_정확도_개선/exp8_iris_scale.py, checked on the porridge and daechang videos: 82.5 and 86.6 mm, one 5 s window repeats within 2-6 %):
  * every frame with a face: 3-D distances (MediaPipe z included) of the iris edges (469-471, 474-476; the larger eye) and of forehead-nose
  * only frames that face the camera (nose within 8 % of the eye distance from the middle of the eyes) and have forehead and chin inside the picture
  * done when at least WIN_S seconds have passed since the first usable frame and MIN_N usable frames are in; the answer is the median
  * a value outside 70-105 mm is not used (rt_chew.FACE_MM_RANGE); after GIVE_UP_S seconds without enough frames the default stays
Nothing is shown to the person: it runs behind the usual start of the meal.
"""
from __future__ import annotations

import numpy as np

IRIS_MM = 11.7
WIN_S, MIN_N, GIVE_UP_S = 5.0, 30, 60.0
FRONT_MAX = 0.08


class FaceScale:
    def __init__(self):
        self.t_first = None; self.vals = []; self.result = None; self.done = False; self.seen = 0; self.iris_px = []

    def feed(self, t: float, pts: np.ndarray, height: int):
        """pts = (478, 3) pixel landmarks (z in the same unit as x).  Returns the length in mm once, when the measurement completes; otherwise None."""
        if self.done or pts is None or len(pts) < 478:
            return None
        self.seen += 1
        if self.t_first is None:
            self.t_first = t
        d = lambda a, b: float(np.linalg.norm(pts[a] - pts[b]))
        eye = abs(float(pts[263, 0] - pts[33, 0]))
        front = abs(float(pts[1, 0]) - float(pts[33, 0] + pts[263, 0]) / 2) / max(eye, 1e-6) < FRONT_MAX
        inside = pts[10, 1] > 0.02 * height and pts[152, 1] < 0.98 * height
        iris = max(d(469, 471), d(474, 476))
        if front and inside and iris > 4.0:
            self.vals.append(d(10, 1) * IRIS_MM / iris); self.iris_px.append(iris)
        if t - self.t_first >= WIN_S and len(self.vals) >= MIN_N:
            self.done = True; self.result = float(np.median(self.vals)); return self.result
        if t - self.t_first >= GIVE_UP_S:
            self.done = True
        return None

    def info(self) -> dict:
        v = np.array(self.vals) if self.vals else np.array([np.nan])
        return dict(face_mm=self.result, frames_seen=self.seen, frames_used=len(self.vals), iris_px_median=float(np.median(self.iris_px)) if self.iris_px else None,
                    quartiles_mm=[float(np.percentile(v, 25)), float(np.percentile(v, 75))] if self.vals else None, iris_mm_assumed=IRIS_MM,
                    seconds=WIN_S, min_frames=MIN_N, note='forehead(10)-nose(1), 3-D distance, frontal frames only; None = not measured, the default length was used')
