"""
Bite segmentation + guidance state machine (the rules from the research plan).

A bite = a burst of chews. It starts at the first chew after a quiet period and ends when
no chew has been detected for `gap_sec` (swallow inferred). While a bite is active:
    chews < target           -> 'more'    (red)     "더 씹어야 해"
    chews >= target          -> 'ok'      (green)   "꿀꺽 해도 돼"
    bite ended with >=target -> 'great'   (gold)    "아주 잘했어"  (held for `great_sec`)
    bite ended early         -> 'early'   (orange)  shown to the researcher only
    chewing too fast         -> 'slow'    (yellow)  "천천히 씹어요"  (optional, phase-2 rule)
Target = food base target (+ adjustment from the previous bite's force proxy), or a fixed override.
"""
from __future__ import annotations

import time
from dataclasses import dataclass, field
from typing import List, Optional


@dataclass
class BiteRecord:
    idx: int
    t_start: float
    t_end: float
    chews: int
    target: int
    food: str
    force_mean: Optional[float]
    reached: bool


class BiteTracker:
    def __init__(self, gap_sec: float = 2.5, great_sec: float = 3.0, fixed_target: Optional[int] = None,
                 fast_rate_hz: float = 1.6, guidance_on: bool = True):
        self.gap_sec, self.great_sec = gap_sec, great_sec
        self.fixed_target = fixed_target
        self.fast_rate_hz = fast_rate_hz
        self.guidance_on = guidance_on
        self.reset()

    def reset(self):
        self.active = False
        self.count = 0
        self.target = self.fixed_target or 15
        self.t_bite_start = 0.0
        self.t_last_chew = -1e9
        self.t_great_until = -1e9
        self.t_early_until = -1e9
        self.bites: List[BiteRecord] = []
        self.chew_times: List[float] = []
        self.food_label = '일반식'
        self.state = 'idle'
        self.just_started = False
        self.just_ended: Optional[BiteRecord] = None

    def set_target_from_food(self, base_target: int, label: str, prev_force: Optional[float]):
        if self.fixed_target:
            self.target = self.fixed_target
        else:
            adj = 0
            if prev_force is not None:
                if prev_force < 70:
                    adj += 4            # weak chewer -> ask for more cycles
                elif prev_force > 140:
                    adj -= 2
            self.target = max(5, base_target + adj)
        self.food_label = label

    def update(self, t: float, new_chews: int, force_mean_fn) -> str:
        self.just_started = False
        self.just_ended = None
        if new_chews:
            if not self.active:
                self.active = True
                self.count = 0
                self.t_bite_start = t
                self.just_started = True
            self.count += new_chews
            self.t_last_chew = t
            self.chew_times.extend([t] * new_chews)
        self.chew_times = [c for c in self.chew_times if c > t - 3.0]

        if self.active and t - self.t_last_chew > self.gap_sec:
            if self.count < 2:                       # a lone chew is noise, not a bite
                self.active = False
                self.state = 'idle'
                return self.state
            reached = self.count >= self.target
            rec = BiteRecord(len(self.bites) + 1, self.t_bite_start, self.t_last_chew, self.count,
                             self.target, self.food_label, force_mean_fn(), reached)
            self.bites.append(rec)
            self.just_ended = rec
            self.active = False
            if reached:
                self.t_great_until = t + self.great_sec
            else:
                self.t_early_until = t + self.great_sec

        if self.active:
            rate = len(self.chew_times) / 3.0
            if self.count >= self.target:
                self.state = 'ok'
            elif self.guidance_on and rate > self.fast_rate_hz and self.count >= 3:
                self.state = 'slow'
            else:
                self.state = 'more'
        elif t < self.t_great_until:
            self.state = 'great'
        elif t < self.t_early_until:
            self.state = 'early'
        else:
            self.state = 'idle'
        return self.state

    @property
    def progress(self) -> float:
        return min(1.0, self.count / max(1, self.target)) if self.active else (1.0 if self.state == 'great' else 0.0)
