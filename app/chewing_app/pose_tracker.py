"""MediaPipe PoseLandmarker (lite) -> upper-body joints + a simple "sudden movement" measure.

Model: models/pose_landmarker_lite.task (Google MediaPipe, float16). Called every ~0.2 s from the main loop like the hand tracker.
motion = largest displacement of the nose or a shoulder since the previous call, in shoulder widths per second.
"""
from __future__ import annotations

from pathlib import Path
from typing import Optional

import cv2
import numpy as np
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

# full: measured on this PC (daechang video 10-30 s, 2026-11-18) 48 ms a call against 33 ms for lite and 236 ms for heavy; with a hand at the mouth
# lite lost the wrist, full and heavy kept it.  heavy is too slow here.  Falls back to lite when the full model file is not there.
_M = Path(__file__).resolve().parent / 'models'
MODEL_PATH = _M / 'pose_landmarker_full.task' if (_M / 'pose_landmarker_full.task').exists() else _M / 'pose_landmarker_lite.task'
UPPER = [0, 11, 12, 13, 14, 15, 16]                  # nose, shoulders, elbows, wrists
TRUNK = [0, 11, 12]                                  # used for the sudden-movement measure
BONES = [(11, 12), (11, 13), (13, 15), (12, 14), (14, 16), (11, 23), (12, 24), (23, 24),
         (15, 17), (15, 19), (15, 21), (17, 19), (16, 18), (16, 20), (16, 22), (18, 20)]      # + wrist to the three hand points of the pose model
SUDDEN = 1.5                                         # shoulder widths / s  (first setting, not validated)


class PoseTracker:
    def __init__(self, model_path: Path = MODEL_PATH, max_width: int = 640):
        opts = vision.PoseLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_buffer=Path(model_path).read_bytes()),
            running_mode=vision.RunningMode.VIDEO, num_poses=1,
            min_pose_detection_confidence=0.4, min_pose_presence_confidence=0.4, min_tracking_confidence=0.4)
        self._lm = vision.PoseLandmarker.create_from_options(opts)
        self.max_width = max_width
        self._last_ts = -1
        self.pts: Optional[np.ndarray] = None        # (33, 3): x, y in frame pixels, visibility
        self._prev = None                            # (t, pts)
        self.motion = 0.0
        self.sudden_until = -1e9

    def update(self, frame_bgr: np.ndarray, t_sec: float) -> Optional[np.ndarray]:
        h, w = frame_bgr.shape[:2]
        s = min(1.0, self.max_width / w)
        small = cv2.resize(frame_bgr, None, fx=s, fy=s) if s < 1.0 else frame_bgr
        ts = int(t_sec * 1000)
        if ts <= self._last_ts:
            ts = self._last_ts + 1
        self._last_ts = ts
        res = self._lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(small, cv2.COLOR_BGR2RGB)), ts)
        if not res.pose_landmarks:
            self.pts = None; self._prev = None; self.motion = 0.0
            return None
        lm = res.pose_landmarks[0]
        pts = np.array([[p.x * w, p.y * h, getattr(p, 'visibility', 1.0) or 0.0] for p in lm], dtype=np.float32)
        if self._prev is not None and t_sec > self._prev[0]:
            sw = float(np.linalg.norm(pts[11, :2] - pts[12, :2])) or 1.0
            vis = (pts[TRUNK, 2] > 0.5) & (self._prev[1][TRUNK, 2] > 0.5)             # head and shoulders only: hands move fast in normal eating
            d = np.linalg.norm(pts[TRUNK, :2] - self._prev[1][TRUNK, :2], axis=1) / sw / (t_sec - self._prev[0])
            self.motion = float(d[vis].max()) if vis.any() else 0.0
            if self.motion > SUDDEN:
                self.sudden_until = t_sec + 1.5
        self._prev = (t_sec, pts)
        self.pts = pts
        return pts

    def sudden(self, t_sec: float) -> bool:
        return t_sec < self.sudden_until

    def close(self):
        self._lm.close()
