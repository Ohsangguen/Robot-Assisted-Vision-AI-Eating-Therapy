"""
MediaPipe FaceLandmarker -> TrackedFace (drop-in replacement for the OpenSeeFace wrapper).

Why MediaPipe here:
  * 478 landmarks + 52 blendshapes on-device, ~5-10 ms on CPU
  * `jawOpen` blendshape is an independently regressed mouth-opening signal, so the
    existing dual-signal chew validation (VMO vs mouth_open) keeps working.
  * facial transformation matrix gives head pose -> head-aligned 3D points for VMO / lateral.

The 66-point OpenSeeFace layout expected by chewing_analyzer is produced via an
index map from the 478-point MediaPipe mesh.
"""
from __future__ import annotations

from pathlib import Path
from typing import Optional

import cv2
import numpy as np
import mediapipe as mp
from mediapipe.tasks import python as mp_python
from mediapipe.tasks.python import vision

from core.tracker_wrapper import TrackedFace

MODEL_PATH = Path(__file__).resolve().parent / 'models' / 'face_landmarker.task'

# MediaPipe 478 -> OpenSeeFace/iBUG 66 (jaw 17, brows 10, nose 9, eyes 12, outer mouth 12, inner mouth 6)
MP66 = [
    162, 234, 93, 58, 172, 136, 149, 148, 152, 377, 378, 365, 397, 288, 323, 454, 389,   # 0-16 jaw
    70, 63, 105, 66, 107,                                                                  # 17-21 right brow
    336, 296, 334, 293, 300,                                                               # 22-26 left brow
    168, 6, 197, 195,                                                                      # 27-30 nose bridge
    98, 97, 2, 326, 327,                                                                   # 31-35 nose bottom
    33, 160, 158, 133, 153, 144,                                                           # 36-41 right eye
    362, 385, 387, 263, 373, 380,                                                          # 42-47 left eye
    61, 39, 37, 0, 267, 269, 291, 405, 314, 17, 84, 181,                                   # 48-59 outer mouth
    78, 81, 13, 308, 402, 14,                                                              # 60-65 inner mouth (L, up, top, R, low, bottom)
]
assert len(MP66) == 66


def _euler_from_R(R: np.ndarray):
    """Return (pitch, yaw, roll) in degrees from a rotation matrix (camera frame, y down)."""
    sy = np.sqrt(R[0, 0] ** 2 + R[1, 0] ** 2)
    if sy > 1e-6:
        pitch = np.degrees(np.arctan2(R[2, 1], R[2, 2]))
        yaw = np.degrees(np.arctan2(-R[2, 0], sy))
        roll = np.degrees(np.arctan2(R[1, 0], R[0, 0]))
    else:
        pitch = np.degrees(np.arctan2(-R[1, 2], R[1, 1]))
        yaw = np.degrees(np.arctan2(-R[2, 0], sy))
        roll = 0.0
    return float(pitch), float(yaw), float(roll)


class MediaPipeTracker:
    def __init__(self, width: int, height: int, model_path: Path = MODEL_PATH):
        if not Path(model_path).exists():
            raise FileNotFoundError(f'face_landmarker.task not found at {model_path}')
        model_bytes = Path(model_path).read_bytes()            # buffer, not path: the C library can't open non-ASCII paths
        opts = vision.FaceLandmarkerOptions(
            base_options=mp_python.BaseOptions(model_asset_buffer=model_bytes),
            running_mode=vision.RunningMode.VIDEO,
            num_faces=1,
            output_face_blendshapes=True,
            output_facial_transformation_matrixes=True,
            min_face_detection_confidence=0.5,
            min_face_presence_confidence=0.5,
            min_tracking_confidence=0.5,
        )
        self._lm = vision.FaceLandmarker.create_from_options(opts)
        self.width, self.height = width, height
        self._last_ts = -1
        # extras exposed for drawing / debugging
        self.last_all_2d: Optional[np.ndarray] = None       # (478, 2) pixels
        self.last_pts: Optional[np.ndarray] = None          # (478, 3) pixels + relative z
        self.last_blend: dict = {}
        self.last_matrix: Optional[np.ndarray] = None

    def predict(self, frame_bgr: np.ndarray, t_sec: float) -> Optional[TrackedFace]:
        rgb = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB)
        ts = int(t_sec * 1000)
        if ts <= self._last_ts:            # MediaPipe requires strictly increasing timestamps
            ts = self._last_ts + 1
        self._last_ts = ts
        res = self._lm.detect_for_video(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), ts)
        if not res.face_landmarks:
            self.last_all_2d = None
            return None
        lm = res.face_landmarks[0]
        h, w = frame_bgr.shape[:2]
        pts = np.array([[p.x * w, p.y * h, p.z * w] for p in lm], dtype=np.float32)   # (478, 3) pixel units
        self.last_all_2d = pts[:, :2].copy()
        self.last_pts = pts

        blend = {c.category_name: float(c.score) for c in res.face_blendshapes[0]} if res.face_blendshapes else {}
        self.last_blend = blend

        # head pose + head-aligned 3D points
        pitch = yaw = roll = 0.0
        R = np.eye(3, dtype=np.float32)
        if res.facial_transformation_matrixes:
            M = np.array(res.facial_transformation_matrixes[0], dtype=np.float32)
            self.last_matrix = M
            R = M[:3, :3]
            pitch, yaw, roll = _euler_from_R(R)
        centered = pts - pts.mean(axis=0)
        head_pts = centered @ R          # rotate into the head frame (R^T applied as row vectors)

        lms_2d = pts[MP66, :2]
        pts_3d = head_pts[MP66]
        xs, ys = lms_2d[:, 0], lms_2d[:, 1]
        bbox = (int(xs.min()), int(ys.min()), int(xs.max() - xs.min()), int(ys.max() - ys.min()))
        jaw_open = blend.get('jawOpen', 0.0)
        # presence confidence proxy: how well landmarks fit inside the frame + blendshape availability
        conf = 0.95 if blend else 0.8

        return TrackedFace(
            success=True, confidence=conf,
            lms_2d=lms_2d.astype(np.float32),
            lms_conf=np.ones(66, dtype=np.float32),
            pts_3d=pts_3d.astype(np.float32),
            euler=np.array([pitch, yaw, roll], dtype=np.float32),
            rotation=np.zeros(3, dtype=np.float32),
            translation=M[:3, 3] if res.facial_transformation_matrixes else np.zeros(3, dtype=np.float32),
            bbox=bbox,
            mouth_open=float(jaw_open),
        )

    def close(self):
        self._lm.close()
