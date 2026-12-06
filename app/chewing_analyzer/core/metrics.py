"""
Aggregate metrics computed from accumulated chew events.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List

import numpy as np

from core.chew_detector import ChewEvent


@dataclass
class SessionMetrics:
    """Live, continuously-updated session metrics."""
    chew_count: int = 0
    duration_sec: float = 0.0
    chew_rate_hz: float = 0.0          # chews per second (over whole session)
    recent_rate_hz: float = 0.0        # chews per second over last 10 s
    mean_amplitude: float = 0.0
    mean_intensity: float = 0.0        # mean prominence
    mean_chew_duration: float = 0.0
    pct_left: float = 0.0
    pct_right: float = 0.0
    pct_center: float = 0.0
    asymmetry_index: float = 0.0       # (R - L) / (R + L), in [-1, 1]


class MetricsAggregator:
    """Accumulates ChewEvents and exposes derived metrics."""

    def __init__(self):
        self.events: List[ChewEvent] = []
        self._t_start: float = 0.0
        self._t_now: float = 0.0

    def set_clock(self, t_start: float, t_now: float):
        self._t_start = t_start
        self._t_now = t_now

    def add_events(self, new_events: List[ChewEvent]):
        self.events.extend(new_events)

    def compute(self) -> SessionMetrics:
        m = SessionMetrics()
        m.duration_sec = max(self._t_now - self._t_start, 0.0)
        m.chew_count = len(self.events)
        if m.chew_count == 0:
            return m

        amps = np.array([e.amplitude for e in self.events])
        proms = np.array([e.prominence for e in self.events])
        durs = np.array([e.duration for e in self.events])
        sides = [e.side for e in self.events]

        m.mean_amplitude = float(amps.mean())
        m.mean_intensity = float(proms.mean())
        m.mean_chew_duration = float(durs.mean())
        if m.duration_sec > 1e-3:
            m.chew_rate_hz = m.chew_count / m.duration_sec

        # Recent rate over last 10 s (better for live feedback)
        recent_window = 10.0
        recent_threshold = self._t_now - recent_window
        recent = [e for e in self.events if e.t >= recent_threshold]
        if recent and recent_window > 0:
            m.recent_rate_hz = len(recent) / recent_window

        n_left = sides.count('left')
        n_right = sides.count('right')
        n_center = sides.count('center')
        m.pct_left = 100.0 * n_left / m.chew_count
        m.pct_right = 100.0 * n_right / m.chew_count
        m.pct_center = 100.0 * n_center / m.chew_count
        if (n_right + n_left) > 0:
            m.asymmetry_index = (n_right - n_left) / (n_right + n_left)
        return m
