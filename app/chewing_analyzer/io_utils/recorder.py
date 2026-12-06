"""
CSV logging of per-frame features and per-event chew records.
Logs both VMO and mouth_open for offline dual-signal analysis.
"""

from __future__ import annotations

import csv
from pathlib import Path
from typing import List, Optional, TextIO

from core.feature_extractor import FrameFeatures
from core.chew_detector import ChewEvent


class SessionRecorder:
    """Append-only CSV logger. One file for frames, one for events."""

    FRAME_FIELDS = ["t", "vmo", "mouth_open", "mar", "jaw_lateral",
                    "iod_px", "yaw", "pitch", "roll", "quality_ok"]
    EVENT_FIELDS = ["t", "amplitude", "prominence", "duration",
                    "side", "yaw_at_peak", "confirmed_by_dual"]

    def __init__(self, out_prefix: Path):
        self.frame_path = out_prefix.with_name(out_prefix.name + "_frames.csv")
        self.event_path = out_prefix.with_name(out_prefix.name + "_events.csv")
        self.summary_path = out_prefix.with_name(out_prefix.name + "_summary.txt")
        self._frame_fp: Optional[TextIO] = None
        self._event_fp: Optional[TextIO] = None
        self._frame_writer: Optional[csv.DictWriter] = None
        self._event_writer: Optional[csv.DictWriter] = None

    def open(self):
        self._frame_fp = self.frame_path.open("w", newline="")
        self._frame_writer = csv.DictWriter(self._frame_fp, fieldnames=self.FRAME_FIELDS)
        self._frame_writer.writeheader()
        self._event_fp = self.event_path.open("w", newline="")
        self._event_writer = csv.DictWriter(self._event_fp, fieldnames=self.EVENT_FIELDS)
        self._event_writer.writeheader()

    def log_frame(self, f: FrameFeatures):
        if self._frame_writer is None:
            return
        self._frame_writer.writerow({
            "t": f.t, "vmo": f.vmo, "mouth_open": f.mouth_open,
            "mar": f.mar, "jaw_lateral": f.jaw_lateral, "iod_px": f.iod_px,
            "yaw": f.yaw, "pitch": f.pitch, "roll": f.roll,
            "quality_ok": int(f.quality_ok),
        })

    def log_events(self, events: List[ChewEvent]):
        if self._event_writer is None:
            return
        for e in events:
            self._event_writer.writerow({
                "t": e.t, "amplitude": e.amplitude,
                "prominence": e.prominence, "duration": e.duration,
                "side": e.side, "yaw_at_peak": e.yaw_at_peak,
                "confirmed_by_dual": int(e.confirmed_by_dual),
            })

    def write_summary(self, metrics, rejection_stats=None) -> None:
        with self.summary_path.open("w") as f:
            f.write(f"chew_count: {metrics.chew_count}\n")
            f.write(f"duration_sec: {metrics.duration_sec:.2f}\n")
            f.write(f"chew_rate_per_min: {metrics.chew_rate_hz*60:.2f}\n")
            f.write(f"recent_rate_per_min: {metrics.recent_rate_hz*60:.2f}\n")
            f.write(f"mean_amplitude: {metrics.mean_amplitude:.5f}\n")
            f.write(f"mean_intensity: {metrics.mean_intensity:.5f}\n")
            f.write(f"mean_chew_duration_ms: {metrics.mean_chew_duration*1000:.1f}\n")
            f.write(f"pct_left: {metrics.pct_left:.2f}\n")
            f.write(f"pct_right: {metrics.pct_right:.2f}\n")
            f.write(f"pct_center: {metrics.pct_center:.2f}\n")
            f.write(f"asymmetry_index: {metrics.asymmetry_index:+.3f}\n")
            if rejection_stats is not None:
                total, rejected = rejection_stats
                f.write(f"\n# Dual-signal QC\n")
                f.write(f"candidates_total: {total}\n")
                f.write(f"candidates_rejected_by_dual: {rejected}\n")
                if total > 0:
                    f.write(f"rejection_rate: {100.0*rejected/total:.1f}%\n")

    def close(self):
        if self._frame_fp:
            self._frame_fp.close()
            self._frame_fp = None
        if self._event_fp:
            self._event_fp.close()
            self._event_fp = None
