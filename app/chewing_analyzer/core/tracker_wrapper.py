"""
Thin wrapper around OpenSeeFace's Tracker class.

The OSF Tracker exposes:
    tracker.predict(frame_bgr) -> List[FaceInfo]

Each FaceInfo provides:
    .success         : bool
    .conf            : float
    .lms             : ndarray (66, 3)  -- (y, x, conf) in image coordinates
    .pts_3d          : ndarray (70, 3)  -- 66 face points + 4 eye-related
    .rotation, .translation : head pose (rvec/tvec style)
    .euler           : (pitch, yaw, roll) degrees
    .eye_blink       : (right, left)
    .current_features: dict of expression-related features
                       Keys include: mouth_open, mouth_wide, eyebrow_*, eye_*

We expose a simpler dataclass `TrackedFace` so the rest of the pipeline
doesn't depend on OpenSeeFace internals.

Dual-signal upgrade: we now extract OSF's `mouth_open` feature, an
independently-computed mouth opening value normalized internally by OSF.
This serves as a second signal for cross-validation against our own VMO.
"""

from __future__ import annotations

import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional

import numpy as np


@dataclass
class TrackedFace:
    """Pipeline-friendly snapshot of a single tracked face."""
    success: bool
    confidence: float
    lms_2d: np.ndarray            # (66, 2) image-space (x, y) pixels
    lms_conf: np.ndarray          # (66,)  per-landmark confidence
    pts_3d: np.ndarray            # (66, 3) 3D points in head-aligned frame
    euler: np.ndarray             # (pitch, yaw, roll) in degrees
    rotation: np.ndarray          # rvec
    translation: np.ndarray       # tvec
    bbox: tuple                   # (x, y, w, h) for drawing

    # OpenSeeFace-derived features (for dual-signal validation)
    mouth_open: float = 0.0       # OSF's internal mouth-open feature (normalized)


class TrackerWrapper:
    """
    Wraps OpenSeeFace.tracker.Tracker.

    Parameters
    ----------
    osf_path : str
        Path to the OpenSeeFace repo root (containing tracker.py and models/).
    width, height : int
        Frame resolution. Must match the resolution passed to predict().
    model_type : int
        -1, 0, 1, 2, or 3. Higher = more accurate but slower.
    """

    def __init__(self, osf_path: str, width: int, height: int,
                 model_type: int = 3, max_threads: int = 2):
        osf_root = Path(osf_path).expanduser().resolve()
        if not (osf_root / "tracker.py").exists():
            raise FileNotFoundError(
                f"tracker.py not found at {osf_root}. "
                "Pass --osf-path pointing to your OpenSeeFace clone."
            )
        sys.path.insert(0, str(osf_root))
        from tracker import Tracker  # type: ignore

        model_dir = str(osf_root / "models")

        self._tracker = Tracker(
            width=width, height=height, threshold=None,
            max_threads=max_threads, max_faces=1,
            discard_after=10, scan_every=3, silent=True,
            model_type=model_type, model_dir=model_dir,
            no_gaze=False, detection_threshold=0.6,
            use_retinaface=False, max_feature_updates=900,
            static_model=False, try_hard=False,
        )
        self.width = width
        self.height = height

    @staticmethod
    def _safe_get_feature(feature_obj, key: str, default: float = 0.0) -> float:
        """
        OpenSeeFace exposes features via .current_features (dict) or as attributes
        on a Features object depending on version. Handle both robustly.
        """
        if feature_obj is None:
            return default
        if isinstance(feature_obj, dict):
            v = feature_obj.get(key, default)
        else:
            v = getattr(feature_obj, key, default)
        try:
            return float(v)
        except (TypeError, ValueError):
            return default

    def predict(self, frame_bgr: np.ndarray) -> Optional[TrackedFace]:
        """Run tracker on a single BGR frame. Returns None if no face."""
        faces = self._tracker.predict(frame_bgr)
        if not faces:
            return None
        f = faces[0]
        if not f.success:
            return None

        # OSF stores lms as (y, x, conf); convert to (x, y) for downstream use.
        lms = np.asarray(f.lms)
        lms_2d = np.column_stack([lms[:, 1], lms[:, 0]]).astype(np.float32)
        lms_conf = lms[:, 2].astype(np.float32)
        pts_3d = np.asarray(f.pts_3d[:66], dtype=np.float32)

        xs, ys = lms_2d[:, 0], lms_2d[:, 1]
        x0, y0 = float(xs.min()), float(ys.min())
        x1, y1 = float(xs.max()), float(ys.max())
        bbox = (int(x0), int(y0), int(x1 - x0), int(y1 - y0))

        # Extract OSF's mouth_open feature for dual-signal validation
        features_obj = getattr(f, 'current_features', None)
        mouth_open = self._safe_get_feature(features_obj, 'mouth_open', 0.0)

        return TrackedFace(
            success=True,
            confidence=float(f.conf),
            lms_2d=lms_2d,
            lms_conf=lms_conf,
            pts_3d=pts_3d,
            euler=np.asarray(f.euler, dtype=np.float32),
            rotation=np.asarray(f.rotation, dtype=np.float32),
            translation=np.asarray(f.translation, dtype=np.float32),
            bbox=bbox,
            mouth_open=mouth_open,
        )
