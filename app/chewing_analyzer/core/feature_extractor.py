"""
Feature extraction from tracked landmarks.

Produces per-frame, head-pose-normalized signals:
    - VMO          : Vertical Mouth Opening (inner lip distance / IOD)
                     (our independent measurement)
    - mouth_open   : OpenSeeFace's internal mouth-open feature
                     (independent secondary signal for dual validation)
    - LAT          : Lateral Jaw Deviation (chin offset from face midline / IOD)
                     Sign convention: + means subject's RIGHT side, - means LEFT.
    - MAR          : Mouth Aspect Ratio (height / width) - complementary to VMO

Dual-signal rationale: VMO is computed from raw landmark distances; mouth_open
is OSF's internally-trained feature regressor. They share the underlying face
detection but use different post-processing, so noise sources are partially
independent. Requiring both to peak simultaneously rejects single-source
artifacts (jitter, partial occlusion, lip tremor at rest).
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import numpy as np

from config import (
    CHIN_TIP, NOSE_TOP,
    LEFT_EYE_OUTER, RIGHT_EYE_OUTER,
    MOUTH_INNER_TOP, MOUTH_INNER_BOTTOM,
    MOUTH_OUTER_LEFT, MOUTH_OUTER_RIGHT,
    MIN_LANDMARK_CONFIDENCE,
)
from core.tracker_wrapper import TrackedFace


@dataclass
class FrameFeatures:
    """Per-frame normalized measurements."""
    t: float                # seconds since capture start
    vmo: float              # vertical mouth opening / IOD (our measurement)
    mouth_open: float       # OSF's internal mouth-open feature (dual-signal)
    mar: float              # mouth aspect ratio (height / width)
    jaw_lateral: float      # signed lateral chin offset / IOD
    iod_px: float           # interocular distance in pixels (QC)
    pitch: float            # head pose for QC
    yaw: float
    roll: float
    quality_ok: bool        # True if measurement passed QC checks


class FeatureExtractor:
    """
    Stateless feature extractor.

    All distances are normalized by the interocular distance (IOD), making
    measurements scale-invariant w.r.t. camera distance and face size.
    """

    @staticmethod
    def _confident(face: TrackedFace, indices) -> bool:
        return all(face.lms_conf[i] >= MIN_LANDMARK_CONFIDENCE for i in indices)

    def extract(self, face: TrackedFace, t: float) -> Optional[FrameFeatures]:
        if face is None or not face.success:
            return None

        required = (LEFT_EYE_OUTER, RIGHT_EYE_OUTER,
                    MOUTH_INNER_TOP, MOUTH_INNER_BOTTOM,
                    MOUTH_OUTER_LEFT, MOUTH_OUTER_RIGHT,
                    CHIN_TIP, NOSE_TOP)
        quality_ok = self._confident(face, required)

        lms = face.lms_2d  # (66, 2) pixel coordinates

        # --- 1) Interocular distance for size normalization ---
        eye_l = lms[LEFT_EYE_OUTER]
        eye_r = lms[RIGHT_EYE_OUTER]
        iod = float(np.linalg.norm(eye_l - eye_r))
        if iod < 20.0:
            return None

        # --- 2) Vertical mouth opening (inner lips, head-aligned 3D frame) ---
        upper_3d = face.pts_3d[MOUTH_INNER_TOP]
        lower_3d = face.pts_3d[MOUTH_INNER_BOTTOM]
        vmo_world = float(np.linalg.norm(upper_3d - lower_3d))

        eye3d_l = face.pts_3d[LEFT_EYE_OUTER]
        eye3d_r = face.pts_3d[RIGHT_EYE_OUTER]
        iod_3d = float(np.linalg.norm(eye3d_l - eye3d_r))
        vmo_norm = vmo_world / iod_3d if iod_3d > 1e-6 else 0.0

        # --- 3) Mouth aspect ratio ---
        m_left = lms[MOUTH_OUTER_LEFT]
        m_right = lms[MOUTH_OUTER_RIGHT]
        mouth_width = float(np.linalg.norm(m_left - m_right))
        mouth_height_2d = float(np.linalg.norm(lms[MOUTH_INNER_TOP] - lms[MOUTH_INNER_BOTTOM]))
        mar = mouth_height_2d / mouth_width if mouth_width > 1e-6 else 0.0

        # --- 4) Lateral jaw deviation in head frame ---
        chin_3d = face.pts_3d[CHIN_TIP]
        nose_top_3d = face.pts_3d[NOSE_TOP]
        chin_offset = float(chin_3d[0] - nose_top_3d[0])
        jaw_lateral_norm = chin_offset / iod_3d if iod_3d > 1e-6 else 0.0

        return FrameFeatures(
            t=t,
            vmo=vmo_norm,
            mouth_open=float(face.mouth_open),  # second independent signal
            mar=mar,
            jaw_lateral=jaw_lateral_norm,
            iod_px=iod,
            pitch=float(face.euler[0]),
            yaw=float(face.euler[1]),
            roll=float(face.euler[2]),
            quality_ok=quality_ok,
        )
