"""
Main visualizer: composites webcam frame + landmark overlay + metrics side panel
+ live plot. Single output image to display via cv2.imshow.
"""

from __future__ import annotations

from typing import List, Optional

import cv2
import numpy as np

from config import (
    PANEL_WIDTH,
    JAW_LEFT, JAW_RIGHT, CHIN_TIP,
    NOSE_TOP, RIGHT_EYE_OUTER, LEFT_EYE_OUTER,
    MOUTH_INNER_TOP, MOUTH_INNER_BOTTOM,
    MOUTH_OUTER_LEFT, MOUTH_OUTER_RIGHT,
)
from core.tracker_wrapper import TrackedFace
from core.feature_extractor import FrameFeatures
from core.metrics import SessionMetrics
from ui.plot_panel import PlotPanel


# Color palette (BGR)
C_BG_PANEL = (24, 24, 28)
C_TEXT = (230, 230, 230)
C_TEXT_DIM = (160, 160, 160)
C_ACCENT = (80, 220, 80)
C_ACCENT_2 = (80, 160, 240)
C_WARN = (60, 120, 240)
C_LANDMARK = (40, 220, 220)
C_BBOX = (90, 200, 90)
C_KEY = (50, 50, 230)


class Visualizer:
    """Renders the full UI. Stateless across frames except for the plot panel."""

    def __init__(self, frame_width: int, frame_height: int):
        self.fw = frame_width
        self.fh = frame_height
        self.panel_w = PANEL_WIDTH
        self.plot = PlotPanel(width=self.panel_w, title="Chew signal (window)")

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------
    def render(self, frame_bgr: np.ndarray,
               face: Optional[TrackedFace],
               features: Optional[FrameFeatures],
               metrics: SessionMetrics,
               recent_event_count: int,
               fps_display: float,
               signal_snapshot: dict,
               recent_peak_times: List[float]) -> np.ndarray:
        """Compose and return the final UI image."""
        # 1) Draw landmarks/bbox on a copy of the frame
        annotated = frame_bgr.copy()
        if face is not None:
            self._draw_landmarks(annotated, face, features)

        # 2) Build side panel
        panel = self._build_panel(metrics, features, fps_display,
                                  recent_event_count, signal_snapshot,
                                  recent_peak_times)

        # 3) Resize / pad heights to match
        if panel.shape[0] != annotated.shape[0]:
            panel = cv2.resize(panel, (self.panel_w, annotated.shape[0]))

        return np.hstack([annotated, panel])

    # ------------------------------------------------------------------
    # Drawing helpers
    # ------------------------------------------------------------------
    def _draw_landmarks(self, img: np.ndarray, face: TrackedFace,
                        features: Optional[FrameFeatures]):
        # Bounding box
        x, y, w, h = face.bbox
        cv2.rectangle(img, (x, y), (x + w, y + h), C_BBOX, 1)

        # All landmarks as small dots
        for px, py in face.lms_2d.astype(int):
            cv2.circle(img, (int(px), int(py)), 1, C_LANDMARK, -1)

        # Highlight key landmarks for the chew analysis
        key = [CHIN_TIP, NOSE_TOP, RIGHT_EYE_OUTER, LEFT_EYE_OUTER,
               MOUTH_INNER_TOP, MOUTH_INNER_BOTTOM,
               MOUTH_OUTER_LEFT, MOUTH_OUTER_RIGHT,
               JAW_LEFT, JAW_RIGHT]
        for idx in key:
            px, py = face.lms_2d[idx].astype(int)
            cv2.circle(img, (int(px), int(py)), 3, C_KEY, -1)

        # Draw a line for the inner-mouth opening (visual cue for VMO)
        p_top = tuple(face.lms_2d[MOUTH_INNER_TOP].astype(int))
        p_bot = tuple(face.lms_2d[MOUTH_INNER_BOTTOM].astype(int))
        cv2.line(img, p_top, p_bot, C_ACCENT, 1, cv2.LINE_AA)

        # Draw face midline (nose top -> chin) and chin offset
        nose_top = face.lms_2d[NOSE_TOP].astype(int)
        chin = face.lms_2d[CHIN_TIP].astype(int)
        cv2.line(img, tuple(nose_top), tuple(chin), C_ACCENT_2, 1, cv2.LINE_AA)

        # Confidence in upper-left of bbox
        cv2.putText(img, f"conf {face.confidence:.2f}", (x, max(y - 6, 12)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, C_BBOX, 1, cv2.LINE_AA)

    def _build_panel(self, m: SessionMetrics, features: Optional[FrameFeatures],
                     fps_display: float, recent_event_count: int,
                     signal_snapshot: dict,
                     recent_peak_times: List[float]) -> np.ndarray:
        h = self.fh
        panel = np.full((h, self.panel_w, 3), C_BG_PANEL, dtype=np.uint8)

        # ----- Header -----
        cv2.rectangle(panel, (0, 0), (self.panel_w, 36), (40, 40, 48), -1)
        cv2.putText(panel, "Chewing Analyzer", (12, 24),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, C_TEXT, 1, cv2.LINE_AA)
        cv2.putText(panel, f"{fps_display:5.1f} FPS", (self.panel_w - 100, 24),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, C_ACCENT, 1, cv2.LINE_AA)

        y = 60
        line_h = 26

        # ----- Big chew count -----
        cv2.putText(panel, "TOTAL CHEWS", (12, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, C_TEXT_DIM, 1, cv2.LINE_AA)
        y += line_h
        cv2.putText(panel, f"{m.chew_count}", (12, y + 16),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.6, C_ACCENT, 3, cv2.LINE_AA)
        # Recent rate to the right of count
        cv2.putText(panel, f"{m.recent_rate_hz*60:5.1f} /min", (160, y + 12),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, C_TEXT, 1, cv2.LINE_AA)
        cv2.putText(panel, "(last 10s)", (160, y + 30),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, C_TEXT_DIM, 1, cv2.LINE_AA)
        y += line_h + 20

        # ----- Session metrics block -----
        rows = [
            ("Duration",     f"{m.duration_sec:6.1f} s"),
            ("Avg rate",     f"{m.chew_rate_hz*60:5.1f} /min"),
            ("Mean intensity", f"{m.mean_intensity:.4f}"),
            ("Mean duration", f"{m.mean_chew_duration*1000:5.0f} ms"),
        ]
        for label, val in rows:
            cv2.putText(panel, label, (12, y),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, C_TEXT_DIM, 1, cv2.LINE_AA)
            cv2.putText(panel, val, (180, y),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.5, C_TEXT, 1, cv2.LINE_AA)
            y += line_h

        # ----- Side asymmetry -----
        y += 6
        cv2.putText(panel, "Chewing side", (12, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.55, C_TEXT, 1, cv2.LINE_AA)
        y += line_h - 4
        self._draw_side_bar(panel, y, m.pct_left, m.pct_center, m.pct_right)
        y += 26
        cv2.putText(panel,
                    f"L {m.pct_left:4.1f}%   C {m.pct_center:4.1f}%   R {m.pct_right:4.1f}%",
                    (12, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, C_TEXT, 1, cv2.LINE_AA)
        y += line_h - 4
        cv2.putText(panel, f"Asymmetry index: {m.asymmetry_index:+.2f}",
                    (12, y),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5,
                    C_WARN if abs(m.asymmetry_index) > 0.3 else C_TEXT,
                    1, cv2.LINE_AA)
        y += line_h + 4

        # ----- Live measurements -----
        if features is not None:
            cv2.putText(panel, "Live signal", (12, y),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, C_TEXT, 1, cv2.LINE_AA)
            y += line_h - 6
            live_rows = [
                ("VMO", f"{features.vmo:.4f}"),
                ("Lateral", f"{features.jaw_lateral:+.4f}"),
                ("Yaw / Pitch", f"{features.yaw:+5.1f} / {features.pitch:+5.1f}"),
            ]
            for label, val in live_rows:
                cv2.putText(panel, label, (12, y),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.45, C_TEXT_DIM, 1, cv2.LINE_AA)
                cv2.putText(panel, val, (140, y),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.45, C_TEXT, 1, cv2.LINE_AA)
                y += line_h - 6
            y += 6
        else:
            cv2.putText(panel, "No face detected", (12, y),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.55, C_WARN, 1, cv2.LINE_AA)
            y += line_h

        # ----- Plot panel at the bottom -----
        plot_img = self.plot.render(
            primary=signal_snapshot.get("vmo_filt"),
            secondary=signal_snapshot.get("lateral"),
            peak_times=recent_peak_times,
            t_axis=signal_snapshot.get("t"),
        )
        ph = plot_img.shape[0]
        if y + ph + 8 < h:
            panel[h - ph - 8:h - 8, 0:self.panel_w] = plot_img

        # ----- Footer keys -----
        cv2.putText(panel, "[q] quit  [r] reset  [s] save",
                    (12, h - 14),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.42, C_TEXT_DIM, 1, cv2.LINE_AA)
        return panel

    @staticmethod
    def _draw_side_bar(panel, y, pct_left, pct_center, pct_right):
        x0 = 12
        x1 = panel.shape[1] - 12
        bar_h = 12
        total = max(pct_left + pct_center + pct_right, 1e-3)
        wL = int((x1 - x0) * pct_left / total)
        wC = int((x1 - x0) * pct_center / total)
        # Background
        cv2.rectangle(panel, (x0, y), (x1, y + bar_h), (50, 50, 60), -1)
        # Left
        cv2.rectangle(panel, (x0, y), (x0 + wL, y + bar_h), (220, 120, 80), -1)
        # Center
        cv2.rectangle(panel, (x0 + wL, y), (x0 + wL + wC, y + bar_h), (180, 180, 180), -1)
        # Right
        cv2.rectangle(panel, (x0 + wL + wC, y), (x1, y + bar_h), (80, 120, 220), -1)
