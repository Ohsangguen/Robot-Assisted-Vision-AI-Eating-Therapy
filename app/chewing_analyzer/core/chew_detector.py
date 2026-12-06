"""
Real-time chewing detection using dual-signal validation.

Single-signal stage
-------------------
Maintain a sliding window of recent FrameFeatures.
1. Detrend + bandpass-filter the VMO signal (chewing band 0.5-3 Hz).
2. Run scipy.signal.find_peaks on the filtered VMO signal.
3. Identify peaks that are NEW (not yet emitted) and far from the window edge.

Dual-signal stage (NEW)
-----------------------
For each VMO peak candidate:
4. Look at the bandpass-filtered mouth_open signal in a small time window
   around the candidate peak time.
5. Confirm that mouth_open also has a peak (or local maximum with sufficient
   prominence) within that window.
6. If both signals agree -> EMIT chew event.
7. If only VMO peaks (mouth_open flat/inconsistent) -> REJECT as artifact.

This dramatically reduces false positives from:
  - Single-landmark jitter (only affects VMO, not OSF's holistic feature)
  - Lip tremor / micro-twitch at rest (different on the two channels)
  - Brief tracking failures on individual frames

If OSF's mouth_open is unavailable or stuck (e.g. zero, NaN, low correlation
with VMO across the whole window), dual-signal validation auto-bypasses to
single-signal mode so we don't lose all detections.
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass, field
from typing import Deque, List, Optional, Tuple

import numpy as np
from scipy.signal import butter, filtfilt, find_peaks

from config import (
    CHEW_FREQ_LOW, CHEW_FREQ_HIGH,
    ONLINE_WINDOW_SEC, MIN_CHEW_INTERVAL_SEC,
    PEAK_PROMINENCE_RATIO, LATERAL_THRESHOLD,
    MIN_ABSOLUTE_PROMINENCE,
    DUAL_SIGNAL_ENABLED, DUAL_SIGNAL_TIME_WINDOW_SEC,
    DUAL_SIGNAL_MO_PROMINENCE, DUAL_SIGNAL_MIN_CORRELATION,
)
from core.feature_extractor import FrameFeatures


@dataclass
class ChewEvent:
    t: float                 # absolute timestamp of peak
    amplitude: float         # raw VMO at peak
    prominence: float        # peak prominence (intensity proxy)
    duration: float          # FWHM in seconds
    side: str                # 'left' / 'right' / 'center'
    yaw_at_peak: float       # head yaw at peak (for QC)
    confirmed_by_dual: bool  # True if both VMO and mouth_open peaked together


class ChewDetector:
    """
    Online dual-signal chewing detector with a sliding analysis window.
    """

    def __init__(self, estimated_fps: float = 30.0):
        self._fps = float(estimated_fps)
        self._window_size = int(self._fps * ONLINE_WINDOW_SEC)
        self._buf: Deque[FrameFeatures] = deque(maxlen=self._window_size)
        self._last_emitted_t: float = -np.inf
        self._edge_guard_sec = 0.4
        # QC counters (helpful for tuning)
        self._candidates_total = 0
        self._candidates_rejected = 0

    # -----------------------------------------------------------------
    # Public API
    # -----------------------------------------------------------------
    def update(self, features: Optional[FrameFeatures]) -> List[ChewEvent]:
        """Add a new frame; return any newly detected chew events."""
        if features is None or not features.quality_ok:
            return []
        self._buf.append(features)
        if len(self._buf) < int(self._fps * 2.0):
            return []
        return self._detect_new_peaks()

    @property
    def buffer_size(self) -> int:
        return len(self._buf)

    @property
    def rejection_stats(self) -> Tuple[int, int]:
        """Returns (total_candidates, rejected_by_dual_signal)."""
        return self._candidates_total, self._candidates_rejected

    def get_signal_snapshot(self) -> dict:
        """Return current windowed signals for plotting / debugging."""
        if not self._buf:
            empty = np.array([])
            return {"t": empty, "vmo": empty, "vmo_filt": empty,
                    "mouth_open": empty, "mouth_open_filt": empty,
                    "lateral": empty}
        t = np.array([f.t for f in self._buf])
        vmo = np.array([f.vmo for f in self._buf])
        mo = np.array([f.mouth_open for f in self._buf])
        lat = np.array([f.jaw_lateral for f in self._buf])
        if len(vmo) >= 12:
            vmo_filt = self._bandpass(vmo)
            mo_filt = self._bandpass(mo)
        else:
            vmo_filt = vmo - vmo.mean()
            mo_filt = mo - mo.mean()
        return {"t": t, "vmo": vmo, "vmo_filt": vmo_filt,
                "mouth_open": mo, "mouth_open_filt": mo_filt,
                "lateral": lat}

    # -----------------------------------------------------------------
    # Internals
    # -----------------------------------------------------------------
    def _bandpass(self, sig: np.ndarray) -> np.ndarray:
        """Apply Butterworth bandpass tuned to chewing frequencies."""
        nyq = 0.5 * self._fps
        lo = max(CHEW_FREQ_LOW / nyq, 1e-3)
        hi = min(CHEW_FREQ_HIGH / nyq, 0.999)
        if hi <= lo:
            return sig - np.mean(sig)
        b, a = butter(3, [lo, hi], btype='band')
        if len(sig) <= 3 * max(len(a), len(b)):
            return sig - np.mean(sig)
        return filtfilt(b, a, sig)

    @staticmethod
    def _safe_correlation(a: np.ndarray, b: np.ndarray) -> float:
        """Pearson correlation, robust to flat/NaN signals."""
        if len(a) < 5 or len(b) < 5:
            return 0.0
        if np.std(a) < 1e-8 or np.std(b) < 1e-8:
            return 0.0
        try:
            r = float(np.corrcoef(a, b)[0, 1])
        except Exception:
            return 0.0
        if np.isnan(r):
            return 0.0
        return r

    def _confirm_with_mouth_open(self, mo_filt: np.ndarray, peak_idx: int) -> bool:
        """
        Check whether the OSF mouth_open signal also has a local peak/maximum
        within DUAL_SIGNAL_TIME_WINDOW_SEC of the VMO peak.

        We accept either:
          - A find_peaks-detected peak in the window, OR
          - A local maximum where the value rises by >= DUAL_SIGNAL_MO_PROMINENCE
            relative to the surrounding troughs in the window.
        """
        win = max(int(self._fps * DUAL_SIGNAL_TIME_WINDOW_SEC), 1)
        lo_idx = max(peak_idx - win, 0)
        hi_idx = min(peak_idx + win + 1, len(mo_filt))
        seg = mo_filt[lo_idx:hi_idx]
        if len(seg) < 3:
            return False

        # Method 1: find_peaks within the window with a relaxed prominence
        peaks, props = find_peaks(seg, prominence=DUAL_SIGNAL_MO_PROMINENCE * 0.5)
        if len(peaks) > 0:
            return True

        # Method 2: local maximum + sufficient amplitude swing
        seg_max = float(np.max(seg))
        seg_min = float(np.min(seg))
        argmax_local = int(np.argmax(seg))
        # The local max should be near the center (close to peak_idx), not at the
        # edge (which would suggest no real local maximum within the window).
        center_offset = abs(argmax_local - (peak_idx - lo_idx))
        if center_offset > win:
            return False
        if (seg_max - seg_min) >= DUAL_SIGNAL_MO_PROMINENCE:
            return True

        return False

    def _detect_new_peaks(self) -> List[ChewEvent]:
        snap = self.get_signal_snapshot()
        t = snap["t"]
        vmo = snap["vmo"]
        vmo_filt = snap["vmo_filt"]
        mo_filt = snap["mouth_open_filt"]
        lat = snap["lateral"]
        if len(vmo_filt) < 10:
            return []

        std = float(np.std(vmo_filt))
        if std < 1e-5:
            return []

        min_distance = max(int(self._fps * MIN_CHEW_INTERVAL_SEC), 1)
        prominence = max(PEAK_PROMINENCE_RATIO * std, MIN_ABSOLUTE_PROMINENCE)

        peaks, props = find_peaks(
            vmo_filt, distance=min_distance, prominence=prominence, width=1,
        )
        if len(peaks) == 0:
            return []

        # Decide whether to apply dual-signal validation.
        # Bypass conditions:
        #   - mouth_open is essentially zero/missing (NaN, all-zero, very flat)
        # Note: we deliberately do NOT bypass on low correlation alone, because
        # that's exactly the artifact case dual-signal is meant to catch.
        use_dual = DUAL_SIGNAL_ENABLED
        if use_dual:
            mo_std = float(np.std(mo_filt))
            mo_raw = np.array([f.mouth_open for f in self._buf])
            mo_raw_range = float(np.max(mo_raw) - np.min(mo_raw))
            # mouth_open is essentially flat or stuck -> OSF feature unavailable
            if mo_std < 1e-4 or mo_raw_range < 1e-3:
                use_dual = False

        t_now = t[-1]
        edge = t_now - self._edge_guard_sec

        new_events: List[ChewEvent] = []
        for i, p in enumerate(peaks):
            t_peak = float(t[p])
            if t_peak <= self._last_emitted_t + MIN_CHEW_INTERVAL_SEC:
                continue
            if t_peak > edge:
                continue

            self._candidates_total += 1
            confirmed = True
            if use_dual:
                confirmed = self._confirm_with_mouth_open(mo_filt, p)
                if not confirmed:
                    self._candidates_rejected += 1
                    continue

            amp = float(vmo[p])
            prom = float(props['prominences'][i])
            dur = float(props['widths'][i] / self._fps)

            # Side classification using lateral signal in a window around peak
            win = max(int(self._fps * 0.3), 2)
            lo_idx = max(p - win, 0)
            hi_idx = min(p + win, len(lat))
            lat_avg = float(np.mean(lat[lo_idx:hi_idx]))
            if lat_avg > LATERAL_THRESHOLD:
                side = 'right'
            elif lat_avg < -LATERAL_THRESHOLD:
                side = 'left'
            else:
                side = 'center'

            yaw = float(self._buf[p].yaw)
            new_events.append(ChewEvent(
                t=t_peak, amplitude=amp, prominence=prom,
                duration=dur, side=side, yaw_at_peak=yaw,
                confirmed_by_dual=use_dual,
            ))
            self._last_emitted_t = t_peak

        return new_events
