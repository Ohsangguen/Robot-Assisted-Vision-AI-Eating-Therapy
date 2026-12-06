"""
Real-time signal plot rendered into an OpenCV image (no matplotlib in the loop).

We draw the recent VMO and lateral-deviation signals as polylines so it can be
composited next to the camera frame at full frame-rate.
"""

from __future__ import annotations

import cv2
import numpy as np

from config import PLOT_HEIGHT


class PlotPanel:
    """Lightweight live plot for one or two signals."""

    def __init__(self, width: int, height: int = PLOT_HEIGHT,
                 title: str = "", color=(80, 220, 80),
                 secondary_color=(80, 160, 240)):
        self.w = width
        self.h = height
        self.title = title
        self.color = color
        self.secondary_color = secondary_color
        self.bg = (24, 24, 28)
        self.grid = (60, 60, 70)
        self.axis = (140, 140, 150)

    def render(self, primary: np.ndarray, secondary: np.ndarray = None,
               peak_times=None, t_axis: np.ndarray = None) -> np.ndarray:
        img = np.full((self.h, self.w, 3), self.bg, dtype=np.uint8)

        # Title bar
        cv2.putText(img, self.title, (8, 18),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (220, 220, 220), 1, cv2.LINE_AA)

        plot_top = 26
        plot_bot = self.h - 8
        plot_left = 6
        plot_right = self.w - 6

        # Grid (3 horizontal lines)
        for k in range(1, 4):
            y = plot_top + (plot_bot - plot_top) * k // 4
            cv2.line(img, (plot_left, y), (plot_right, y), self.grid, 1)

        if primary is None or len(primary) < 2:
            return img

        def _to_pixels(sig, signed=False):
            sig = np.asarray(sig, dtype=np.float32)
            if signed:
                lo = -max(abs(sig.min()), abs(sig.max()), 1e-3)
                hi = -lo
            else:
                lo, hi = float(sig.min()), float(sig.max())
                if hi - lo < 1e-6:
                    hi = lo + 1e-6
            xs = np.linspace(plot_left, plot_right, num=len(sig)).astype(np.int32)
            ys = ((sig - lo) / (hi - lo) * (plot_bot - plot_top)).astype(np.float32)
            ys = (plot_bot - ys).astype(np.int32)
            return xs, ys, lo, hi

        # Primary (VMO-like, unsigned)
        xs_p, ys_p, _, _ = _to_pixels(primary, signed=False)
        pts_p = np.column_stack([xs_p, ys_p])
        cv2.polylines(img, [pts_p], False, self.color, 2, cv2.LINE_AA)

        # Secondary (lateral, signed) on same panel with its own auto-scale
        if secondary is not None and len(secondary) == len(primary):
            xs_s, ys_s, _, _ = _to_pixels(secondary, signed=True)
            pts_s = np.column_stack([xs_s, ys_s])
            cv2.polylines(img, [pts_s], False, self.secondary_color, 1, cv2.LINE_AA)

        # Mark recent peaks (use t_axis if provided)
        if peak_times is not None and t_axis is not None and len(t_axis) >= 2:
            t0, t1 = float(t_axis[0]), float(t_axis[-1])
            span = max(t1 - t0, 1e-6)
            for tp in peak_times:
                if t0 <= tp <= t1:
                    x = int(plot_left + (tp - t0) / span * (plot_right - plot_left))
                    cv2.line(img, (x, plot_top), (x, plot_bot), (40, 40, 200), 1)

        # Legend
        cv2.putText(img, "VMO", (plot_left + 4, plot_top + 14),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.45, self.color, 1, cv2.LINE_AA)
        if secondary is not None:
            cv2.putText(img, "Lateral", (plot_left + 50, plot_top + 14),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.45, self.secondary_color, 1, cv2.LINE_AA)
        return img
