"""
Meal-level state on top of the bite-level Guidance: when the meal starts and ends, pacing between bites, and the
situations that need a timer or a second signal. Output is a cue = the name of a Figma situation (or None).

phases :  'pre'  (nobody eating yet)  ->  'ready' (face steady, greeting shown)  ->  'eating'  ->  'done'
cues   :  식사 시작, 식사 끝, 다음 한 입 기다림, 다음 한 입 거의, 한 입 먹어요, 우물쭈물, 입 다물고, 졸림, 물 마시는 중, 물 한 모금,
          숟가락 다가옴 (왼쪽/오른쪽), 천천히 (next bite taken too early), 꼭꼭 (hard food), 조금 남았어요

Every threshold here is a first setting, not a validated value (plan 09, work package A / G1):
  pace_s      pause asked for between bites. Reason: eating fast and cramming are the asphyxiation predictors in adults with
              intellectual disability and dysphagia (Samuels & Chadwick 2006); the pause length itself has no source yet.
  end_gap_s   no intake and no chew for this long ends the meal.
  drinking    see DrinkDetector below (hand at the mouth + lips parted but jaw not open, for 1.5 s).
  bite_irt_s  shortest acceptable time from one intake to the next (bite-to-bite interval), 15 s.  Source: behavioural treatments of
              rapid eating in people with intellectual disability use a 15 s bite-to-bite interval as the goal (Lennox, Miltenberger &
              Donnelly 1987; Wright & Vollmer 2002; 20 s for people who take large bites, Page et al. 2016); untreated rapid eaters
              averaged 11.5 s (9.1-14.1).  Healthy adults: about 21 s per spoonful (Hong 2015, Korean women, same spoon), about 16 s per
              bite of rice ball (Yoshimura 2022, computed).  Mild ID, 15-21 y: about 11.6 s per spoonful (Jung 2023, computed).
              An intake sooner than this is a rushed bite -> 천천히; the 'wait / almost / take a bite' cues count up to it.
  Three different things are kept apart (user, 2026-11-16: swallowing matters more than 'chewed too little and took more'):
    cram           food goes in while the previous mouthful is still being chewed (no swallow pause before the intake and its
                   target not reached)  -> 아직이에요.  The planner adds the unchewed share to the new target (food_planner.new_bite).
    early swallow  the mouthful was swallowed (chewing paused for Guidance.gap_sec) after fewer than unfinished_frac of its target
                   chews  -> 꼭꼭 for 3 s.  The next intake after it is NOT a cram.
    rushed bite    the next intake comes sooner than bite_irt_s after the last one -> 천천히.
  A swallow is not seen directly.  Since 2026-11-16 it is a 'swallow candidate' = a closed jaw cycle of at least max(1.0 s, 1.5 x the
  person's median chew interval) (Guidance, sources in 15_삼킴검출_조사).  No camera study validates this; the 2.5 s pause only closes
  the mouthful.  An intake after a candidate is 'swallowed, then took more' (not a cram); after a drink the mouth counts as empty.
  unfinished_frac  share of the target below which a swallow counts as early.
              0.78 = middle of (chews for 90 % of the bolus under 4 mm) / (usual chews) over the eight foods with particle data
              (Jalabert-Malbos 2007 + Olthoff 1984, my calculation, see 12_입자크기 document).  A derived value, not a measured one.
"""
from __future__ import annotations

from collections import deque
from typing import Optional


CRAM_MAX_CHEWS = 5      # an intake after at most this many chews of the last mouthful = food added while chewing; more = it was swallowed


class DrinkDetector:
    """Drinking from a can, cup or bottle, seen from the front.
    What it looks like in the signals (daechang video, 43-49 s, checked frame by frame on 2026-11-16):
      the hand stays at the mouth (nearest hand point within 1.2 forehead-nose lengths),
      the lips stay parted around the rim (inner-lip gap 0.05-0.30 above the person's closed-mouth baseline),
      but the jaw is not open (jawOpen blendshape below 0.1) - that separates it from a bite, where the jaw opens wide,
      and from chewing behind a hand, where the lips are shut.
    Drinking = all three for `hold_s` (1.5 s); it ends when they have failed for 0.5 s.
    The thresholds were read off that ONE video. They are not validated on other people, cups or straws."""
    def __init__(self, hold_s: float = 1.5, hand_near: float = 1.2, lip_lo: float = 0.05, lip_hi: float = 0.30, jaw_max: float = 0.10):
        self.hold_s, self.hand_near, self.lip_lo, self.lip_hi, self.jaw_max = hold_s, hand_near, lip_lo, lip_hi, jaw_max
        self._hand = (-1e9, 99.0)
        self._since: Optional[float] = None
        self._last_ok = -1e9
        self.drinking = False

    def push(self, t: float, hand: Optional[float], lip_rel: Optional[float], jaw: Optional[float]) -> bool:
        """hand: distance, 99 = none seen, None = not measured on this frame.  lip_rel: lip gap above baseline.  jaw: jawOpen."""
        if hand is not None:
            self._hand = (t, hand)
        near = t - self._hand[0] < 0.6 and self._hand[1] <= self.hand_near
        ok = near and lip_rel is not None and self.lip_lo <= lip_rel <= self.lip_hi and (jaw is None or jaw < self.jaw_max)
        if ok:
            self._last_ok = t
            if self._since is None:
                self._since = t
        elif t - self._last_ok > 0.5:
            self._since = None
        self.drinking = self._since is not None and t - self._since >= self.hold_s
        return self.drinking


class MealSession:
    def __init__(self, pace_s: float = 5.0, end_gap_s: float = 120.0, ready_s: float = 3.0, hesitate_s: float = 4.0, sleepy_s: float = 2.5,
                 lip_open: float = 0.08, water_every: int = 0, drink_s: float = 2.0, hand_near: float = 1.2, hand_far: float = 3.0,
                 rush_frac: float = 0.4, hard_tier: int = 4, bite_irt_s: float = 15.0, unfinished_frac: float = 0.78):
        self.pace_s, self.end_gap_s, self.ready_s = pace_s, end_gap_s, ready_s
        self.hesitate_s, self.sleepy_s, self.lip_open, self.water_every = hesitate_s, sleepy_s, lip_open, water_every
        self.phase = 'pre'
        self.t_start: Optional[float] = None
        self.t_end: Optional[float] = None
        self.bites = 0
        self.bite_gaps = []                 # seconds from one bite's end to the next intake
        self.events = []                    # (t, cue) every time the cue changes
        self._face_since: Optional[float] = None
        self._greet_until = -1e9
        self._bite_start = -1e9
        self._bite_end = -1e9
        self._last_activity = -1e9
        self._last_count = 0
        self._was_active = False
        self._lip_hist = deque(maxlen=64)   # (t, lip above this person's closed-mouth baseline) recent
        from guidance import LipBase
        self._lip_base = LipBase()
        self.good_bites = 0
        self._chew_lips = deque(maxlen=3)   # max lip gap around each of the last chews
        self._lips_cue_until = -1e9
        self._lips_cooldown = -1e9
        self._eyes_since: Optional[float] = None
        self._end_cue_until = -1e9
        self._water_due = False
        self._cue: Optional[str] = None
        self._intakes = 0
        self.drink_s, self.hand_near, self.hand_far, self.rush_frac, self.hard_tier = drink_s, hand_near, hand_far, rush_frac, hard_tier
        self.bite_irt_s, self.unfinished_frac = bite_irt_s, unfinished_frac
        self.bite_irts = []                 # seconds from one intake to the next
        self.crams = 0                      # food put in while still chewing (the last chew was less than 3 s before the intake)
        self._last_chew_t = -1e9
        self._drink_end = -1e9
        self.swallow_cands = 0              # swallow candidates (long closed jaw cycles) seen by Guidance
        self.early_swallows = 0             # swallowed after too few chews
        self._cram = (-1e9, -1e9)
        self._early_until = -1e9
        self.fast_intakes = 0
        self.drinks = 0
        self._hand_hist = deque(maxlen=16)  # (t, distance) of the recent hand measurements
        self._near_since: Optional[float] = None
        self._near_total = 0
        self._drinking = False
        self._side = 'L'
        self._approach_until = -1e9
        self._rush = (-1e9, -1e9)
        self._almost_until = -1e9
        self._almost_done = False
        self._last_target = 0
        self._tier = 0

    # ------------------------------------------------ manual control (caregiver buttons)
    def start(self, t: float):
        if self.phase in ('pre', 'ready', 'done'):
            self.phase = 'ready'; self._greet_until = t + 2.0

    def finish(self, t: float):
        if self.phase == 'eating':
            self.phase = 'done'; self.t_end = t; self._end_cue_until = t + 4.0

    # ------------------------------------------------ per frame
    def update(self, t: float, face_visible: bool, guid, snap: dict, lip: Optional[float] = None, eyes_closed: Optional[float] = None,
               drinking: bool = False, hand: Optional[float] = None, hand_side: Optional[str] = None) -> Optional[str]:
        """hand: distance of the nearest hand point from the mouth in forehead-nose units (99 = no hand seen, None = not measured
        on this frame);  hand_side: 'L' / 'R' side of the picture that hand is on."""
        active, count = bool(guid.active), int(guid.count)
        target = int(getattr(guid, 'target', 0) or 0); total = int(snap.get('total', 0) or 0)
        self._tier = int(snap.get('tier') or 0)
        if hand is not None:
            self._hand_hist.append((t, hand))
            if hand_side in ('L', 'R') and hand < 90:
                self._side = hand_side
            if hand <= self.hand_near:
                if self._near_since is None:
                    self._near_since, self._near_total = t, total
            else:
                self._near_since = None
            was = [d for (ts, d) in self._hand_hist if 0.3 <= t - ts <= 0.8]
            if self.hand_near < hand <= self.hand_far and was and max(was) - hand >= 0.3:
                self._approach_until = t + 1.0
        if not face_visible:
            self._near_since = None
        now_drinking = bool(drinking)                             # decided by DrinkDetector (main.py) before Guidance runs
        if now_drinking and not self._drinking:
            self.drinks += 1
        self._drinking = now_drinking
        if now_drinking:
            self._drink_end = t; self._chew_lips.clear()
        if getattr(guid, 'just_swallowed', False):
            self.swallow_cands += 1
        drinking = drinking or now_drinking
        if lip is not None:
            self._lip_hist.append((t, lip - self._lip_base.push(t, lip)))
        if getattr(guid, 'just_reached', False):
            self.good_bites += 1

        # -- face steady -> greeting once
        if face_visible:
            self._face_since = t if self._face_since is None else self._face_since
        else:
            self._face_since = None
        if self.phase == 'pre' and self._face_since is not None and t - self._face_since >= self.ready_s:
            self.phase = 'ready'; self._greet_until = t + 2.0

        # -- bite boundaries from Guidance
        intakes = int(snap.get('bite', 0))
        if intakes > self._intakes:                               # a real intake (hand + mouth opening). Chews alone never start a meal
            self._intakes = intakes
            irt = t - self._bite_start if self._bite_start > -1e8 else None
            if irt is not None:
                self.bite_irts.append(irt)
            if self.bites >= 1 and irt is not None and irt < self.bite_irt_s:
                self.fast_intakes += 1; self._rush = (t + 1.6, t + 4.6)
            b = guid.just_ended if getattr(getattr(guid, 'just_ended', None), 'how_ended', '') == 'intake' else None
            real = bool(getattr(b, 'from_intake', True))              # jaw movement with nothing put in (after a drink, a finished mouthful) is not judged
            # Rule set by the user on 2026-11-18 after watching the videos ('everyone swallows'): food put in within CRAM_MAX_CHEWS chews
            # of the last intake is an added mouthful (cram); after more chews than that the last mouthful is taken as swallowed.
            if self.bites >= 1 and self._was_active and self._last_target > 0 and real:
                if self._last_count <= CRAM_MAX_CHEWS:
                    self.crams += 1; self._cram = (t + 1.6, t + 4.6)
                elif self._last_count < self.unfinished_frac * self._last_target:
                    self.early_swallows += 1; self._early_until = t + 4.6
            self._almost_done = False
            if self.phase in ('pre', 'ready', 'done'):
                self.phase = 'eating'
                if self.t_start is None:
                    self.t_start = t
                self.t_end = None
            if self._bite_end > -1e8:
                self.bite_gaps.append(t - self._bite_end)         # end of the previous mouthful's chewing -> this intake
            self.bites += 1
            self._bite_start = t; self._chew_lips.clear(); self._last_activity = t; self._bite_end = -1e9
            if self.water_every and self.bites % self.water_every == 0:
                self._water_due = True
        if active and not self._was_active:                       # chewing (re)started
            self._last_count = 0; self._last_activity = t
        if guid.just_ended is not None and self.phase == 'eating':
            self._bite_end = t; self._last_activity = t           # chewing stopped for gap_sec: the mouthful is taken as finished
            b = guid.just_ended
            if getattr(b, 'how_ended', '') == 'swallow' and b.target > 0 and b.chews < self.unfinished_frac * b.target and getattr(b, 'from_intake', True):
                self.early_swallows += 1; self._early_until = t + 3.0
        if active and count > self._last_count:                   # a chew was just counted
            self._last_activity = t; self._last_chew_t = t
            recent = [v for (ts, v) in self._lip_hist if ts >= t - 0.6]
            if recent:
                self._chew_lips.append(max(recent))
            if len(self._chew_lips) == 3 and min(self._chew_lips) > self.lip_open and t > self._lips_cooldown and getattr(guid, 'from_intake', True):
                self._lips_cue_until = t + 2.0; self._lips_cooldown = t + 12.0
        if active and not self._almost_done and target >= 8 and 1 <= target - count <= 2:
            self._almost_done = True; self._almost_until = t + 2.5
        self._last_count = count if active else 0
        self._last_target = target if active else self._last_target
        self._was_active = active

        # -- eyes
        if eyes_closed is not None and eyes_closed > 0.6:
            self._eyes_since = t if self._eyes_since is None else self._eyes_since
        else:
            self._eyes_since = None

        # -- meal end
        if self.phase == 'eating' and not active and self.bites >= 1 and t - self._last_activity > self.end_gap_s:
            self.finish(t)

        cue = self._pick(t, face_visible, active, count, drinking)
        if cue != self._cue:
            self.events.append((round(t, 2), cue)); self._cue = cue
        return cue

    def _pick(self, t, face_visible, active, count, drinking):
        if not face_visible:
            return None
        if drinking or t < self._drink_end + 1.5:                 # 1.5 s after the cup leaves: breathing out with the mouth open is not 'open wide'
            self._water_due = False
            return '물 마시는 중'
        if t < self._end_cue_until:
            return '식사 끝'
        if t < self._greet_until and self.phase == 'ready':
            return '식사 시작'
        approach = '숟가락 다가옴 (왼쪽)' if self._side == 'L' else '숟가락 다가옴 (오른쪽)'
        if self.phase != 'eating':
            if self.phase == 'ready' and t < self._approach_until:
                return approach
            if self._eyes_since is not None and t - self._eyes_since > self.sleepy_s:
                return '졸림'
            return None
        if active:
            if self._cram[0] <= t < self._cram[1]:
                return '아직이에요'
            if t + 3.0 >= self._early_until > t and t - self._bite_start >= 1.6:
                return '더 씹어요'                              # the last mouthful went down after too few chews: ask for more on this one
            if self._rush[0] <= t < self._rush[1]:
                return '천천히'
            if t < self._lips_cue_until:
                return '입 다물고'
            if self._tier >= self.hard_tier and 1.6 <= t - self._bite_start < 4.6:
                return '꼭꼭'
            if t < self._almost_until:
                return '조금 남았어요'
            last = max(self._bite_start, self._last_activity)
            if count < 2 and t - last > self.hesitate_s:
                return '우물쭈물'
            return None
        # between bites (chewing of the last mouthful has stopped)
        if t < self._early_until:
            return '더 씹어요'
        if self._eyes_since is not None and t - self._eyes_since > self.sleepy_s:
            return '졸림'
        if self._bite_end < -1e8:
            return approach if t < self._approach_until else None
        ready = max(self._bite_end, self._bite_start + self.bite_irt_s)      # the next bite is fine once 15 s have passed since the last intake
        if t >= ready and t < self._approach_until:
            return approach
        if self._water_due and t < ready:
            return '물 한 모금'
        if t < ready:
            frac = (t - self._bite_end) / max(ready - self._bite_end, 1e-6)
            return '다음 한 입 기다림' if frac < 0.6 else '다음 한 입 거의'
        if t < ready + 4.0:
            return '한 입 먹어요'
        return None

    # ------------------------------------------------ summary
    def summary(self) -> dict:
        g = sorted(self.bite_gaps)
        return dict(phase=self.phase, t_start=self.t_start, t_end=self.t_end, bites=self.bites,
                    gap_median=g[len(g) // 2] if g else None, gaps_under_pace=sum(1 for x in g if x < self.pace_s), n_gaps=len(g),
                    fast_intakes=self.fast_intakes, drinks=self.drinks, swallow_cands=self.swallow_cands, crams=self.crams, early_swallows=self.early_swallows, good_bites=self.good_bites,
                    bite_irt_median=(sorted(self.bite_irts)[len(self.bite_irts) // 2] if self.bite_irts else None),
                    bite_irt_under=sum(1 for x in self.bite_irts if x < self.bite_irt_s), n_irt=len(self.bite_irts))
