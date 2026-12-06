"""MediaPipe HandLandmarker -> distance from the nearest hand point to the mouth, in forehead-nose units.

Used as intake evidence: a mouth opening with a hand (holding a spoon, chopsticks or food) near the face is an intake;
an opening with no hand around is not. Model: models/hand_landmarker.task (Google MediaPipe, float16).
"""
from __future__ import annotations

from pathlib import Path
from typing import Optional

import cv2
import numpy as np
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

MODEL_PATH = Path(__file__).resolve().parent / 'models' / 'hand_landmarker.task'


class HandTracker:
    def __init__(self, model_path: Path = MODEL_PATH, max_width: int = 640):
        opts = vision.HandLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_buffer=Path(model_path).read_bytes()),   # buffer: non-ASCII paths
            running_mode=vision.RunningMode.VIDEO, num_hands=2,
            min_hand_detection_confidence=0.4, min_hand_presence_confidence=0.4, min_tracking_confidence=0.4)
        self._lm = vision.HandLandmarker.create_from_options(opts)
        self.max_width = max_width
        self._last_ts = -1
        self.last_hands: list = []            # list of (21, 2) pixel arrays in the full-frame coordinates
        self.last_side = None                 # 'L' / 'R': side of the picture the nearest hand point is on, seen from the mouth

    def mouth_distance(self, frame_bgr: np.ndarray, t_sec: float, mouth_xy, face_len: float) -> Optional[float]:
        """Nearest hand landmark to the mouth / face_len (forehead-nose pixels). None if no hand is visible."""
        h, w = frame_bgr.shape[:2]
        s = min(1.0, self.max_width / w)
        small = cv2.resize(frame_bgr, None, fx=s, fy=s) if s < 1.0 else frame_bgr
        ts = int(t_sec * 1000)
        if ts <= self._last_ts:
            ts = self._last_ts + 1
        self._last_ts = ts
        res = self._lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(small, cv2.COLOR_BGR2RGB)), ts)
        self.last_hands = [np.array([[p.x * w, p.y * h] for p in hand], dtype=np.float32) for hand in (res.hand_landmarks or [])]
        if not self.last_hands or mouth_xy is None:
            return None
        m = np.asarray(mouth_xy, dtype=np.float32)
        allp = np.concatenate(self.last_hands); d = np.linalg.norm(allp - m, axis=1); j = int(d.argmin())
        self.last_side = 'L' if allp[j, 0] < m[0] else 'R'
        return float(d[j] / max(face_len, 1e-6))

    def close(self):
        self._lm.close()
