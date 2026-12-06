"""
Chewing-force proxy from jaw kinematics (placeholder for the physics-informed network).

Per detected chew we take the band-passed VMO around the peak and compute
  * closing velocity  v  = max(-dVMO/dt)   [IOD units / s]
  * opening amplitude A  = peak prominence [IOD units]
and map them to a force-like number with a simple mandible model
  F  ~  k_v * v + k_a * A          (both terms monotone in muscle effort),
scaled so that typical adult chewing lands around 60-150 N.

This is explicitly a *proxy*: the numbers are consistent and comparable within and
between sessions, but they are not calibrated Newtons until the PINN replaces this module.
"""
from __future__ import annotations

from collections import deque
from dataclasses import dataclass
from typing import Deque, List, Optional

import numpy as np


@dataclass
class ForceSample:
    t: float
    force: float          # proxy N
    v_close: float
    amplitude: float


class ForceEstimator:
    def __init__(self, k_v: float = 80.0, k_a: float = 420.0, bias: float = 20.0, ema: float = 0.5):
        self.k_v, self.k_a, self.bias, self.ema = k_v, k_a, bias, ema
        self.samples: Deque[ForceSample] = deque(maxlen=400)
        self.current: Optional[float] = None       # EMA of recent chews
        self.bite_samples: List[float] = []

    def on_chews(self, events, snapshot: dict):
        """events: new ChewEvents; snapshot: detector.get_signal_snapshot() (t, vmo_filt)."""
        t = snapshot.get('t')
        v = snapshot.get('vmo_filt')
        if t is None or len(t) < 5:
            return
        dt = float(np.median(np.diff(t))) if len(t) > 2 else 1 / 30
        dv = np.gradient(v, dt)
        for e in events:
            i = int(np.argmin(np.abs(t - e.t)))
            lo, hi = max(0, i - 8), min(len(v), i + 9)
            v_close = float(max(0.0, -dv[lo:hi].min()))          # fastest closing around the peak
            f = self.bias + self.k_v * v_close + self.k_a * e.prominence
            f = float(np.clip(f, 15.0, 300.0))
            self.samples.append(ForceSample(e.t, f, v_close, e.prominence))
            self.bite_samples.append(f)
            self.current = f if self.current is None else (1 - self.ema) * self.current + self.ema * f

    def start_bite(self):
        self.bite_samples = []

    def bite_mean(self) -> Optional[float]:
        return float(np.mean(self.bite_samples)) if self.bite_samples else None

    def session_mean(self) -> Optional[float]:
        return float(np.mean([s.force for s in self.samples])) if self.samples else None

    def reset(self):
        self.samples.clear()
        self.current = None
        self.bite_samples = []
