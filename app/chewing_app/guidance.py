"""
Guidance state machine driven by the PINN pipeline snapshot (pinn_worker.PinnWorker.snapshot()).

bite starts  : intake detected by rt_chew (opening > 25 mm)  -> snapshot['bite'] increments
               fallback: chews counted without an intake (missed intake) also open a bite
chews        : θ troughs counted by rt_chew, target = planner.needed (food tier × volume × force correction)
bite ends    : no trough for `gap_sec` after ≥ 2 chews (swallow inferred), or the next intake
states       : more / slow / ok / great / early / idle   (same semantics as before)
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import List, Optional


@dataclass
class BiteRecord:
    idx: int
    t_start: float
    t_end: float
    chews: int
    target: int
    food: str
    tier: int
    force_median: Optional[float]
    factor: float
    reached: bool
    how_ended: str          # 'swallow' | 'intake' | 'pause' | 'assumed' | 'drink'
    swallows: int = 0                           # swallow candidates in this mouthful (long closed jaw cycles, see Guidance)
    first_swallow_chews: Optional[int] = None   # chews counted when the first candidate came
    pre_swallow: bool = False                   # ended by an intake, and a swallow candidate came between the last chew and that intake
    real_chewing: bool = True                   # set by PinnWorker.sync_guidance: the jaw movement before the next intake looked like chewing
    from_intake: bool = True                    # False: opened by jaw movement alone after a drink (probably talking, the mouth was empty)


class LipBase:
    """This person's closed-mouth lip gap, as the tracker reports it: the 10th percentile of the last 60 s.
    Trackers differ in where they put the inner-lip points and small faces add pixel noise (one pixel can be 0.016 of the
    forehead-nose length), so 'open' and 'closed' are judged against this baseline, not against zero."""
    def __init__(self, seconds: float = 60.0):
        self.seconds = seconds; self._h: List[tuple] = []; self.base = 0.0; self._n = 0

    def push(self, t: float, lip: Optional[float]) -> float:
        if lip is not None:
            self._h.append((t, lip)); self._n += 1
            if self._n % 25 == 0 or len(self._h) < 25:
                self._h = [x for x in self._h if x[0] > t - self.seconds]
                v = sorted(x[1] for x in self._h)
                self.base = v[len(v) // 10]
        return self.base


class MouthQuiet:
    """Was the mouth closed and still over the last `window` seconds?  Used to tell a swallow pause from a talking pause:
    while talking the lips keep opening, while holding or swallowing a mouthful they stay shut.
    closed = inner-lip gap less than `closed` above this person's closed-mouth baseline (LipBase) on at least `frac` of the frames
    (0.03 of the forehead-nose length is about 2.6 mm).  Both numbers are first settings, not validated."""
    def __init__(self, window: float = 2.5, closed: float = 0.03, frac: float = 0.8):
        self.window, self.closed, self.frac = window, closed, frac
        self._h: List[tuple] = []
        self.lip_base = LipBase()

    def push(self, t: float, lip: Optional[float]) -> Optional[bool]:
        """lip = None when the face is not seen.  Returns None until the window is filled."""
        base = self.lip_base.push(t, lip)
        self._h.append((t, None if lip is None else lip - base))
        self._h = [x for x in self._h if x[0] > t - max(self.window, 6.0)]
        h = [x for x in self._h if x[0] > t - self.window]
        if len(h) < 5 or t - h[0][0] < 0.8 * self.window:
            return None
        v = [x[1] for x in h if x[1] is not None]
        if len(v) < 0.5 * len(h):
            return False
        return sum(1 for x in v if x < self.closed) >= self.frac * len(v)

    def closed_frac(self, t0: float, t1: float = 1e18) -> Optional[float]:
        """Share of the frames between t0 and t1 with the lips closed.  None = too few frames to say."""
        h = [x[1] for x in self._h if t0 <= x[0] <= t1]
        if len(h) < 3:
            return None
        v = [x for x in h if x is not None]
        if len(v) < 0.5 * len(h):
            return 0.0
        return sum(1 for x in v if x < self.closed) / len(v)


class Guidance:
    # fast_rate_hz: chewing faster than this is 'slow down'.  2.17 Hz = the 95th percentile of habitual chewing frequency in healthy
    #   adults (Po et al. 2011, J Dent Res: masseter EMG in daily life, 21 people, mean 1.57 Hz, 5th-95th percentile 0.94-2.17 Hz).
    #   The old value 1.6 was that study's median: it called half of normal chewing too fast.
    #   The rate is taken from the times of the last chews themselves (at least 4 chews within 4 s), not from a count in a fixed window.
    # Swallow candidate (2026-11-16, literature search in 15_삼킴검출_조사): no published method detects swallows from a frontal face
    #   camera during a real meal, so this is a rule from physiology, NOT a validated detector:
    #   a jaw cycle that contains a swallow is longer than 1 s while chewing cycles are 0.6-0.7 s (Hiiemae 1996, abstract), swallows
    #   start at minimum gape (Palmer 1992, abstract), chewing cycle 0.76 +- 0.13 s (Palmer 2007).  People with intellectual disability
    #   chew more slowly (Hennequin 2005), so the limit follows the person:
    #       candidate = no chew for at least max(1.0 s, 1.5 x this person's median chew interval) with the lips closed on >= 80 % of it.
    #   It is found (a) between two chews, when the next chew arrives; (b) between the last chew and an intake; (c) while waiting, once
    #   the gap is CONFIRM_S longer than the limit (a chew is only confirmed up to 0.9 s after it happened).
    #   gap_sec (2.5 s) is no longer 'the swallow': it is only the time-out that closes the mouthful.
    CONFIRM_S = 0.9
    def __init__(self, gap_sec: float = 2.5, great_sec: float = 3.0, fast_rate_hz: float = 2.17, guidance_on: bool = True, max_pause_sec: float = 8.0):
        self.gap_sec, self.great_sec, self.fast_rate_hz = gap_sec, great_sec, fast_rate_hz
        self.max_pause_sec = max_pause_sec      # a pause with the mouth moving (talking) this long ends the mouthful as 'pause', not as a swallow
        self.guidance_on = guidance_on
        self.reset()

    def reset(self):
        self.state = 'idle'
        self.active = False
        self.cur_bite = 0
        self.t_start = 0.0
        self.count = 0
        self.target = 15
        self.bites: List[BiteRecord] = []
        self.t_great_until = -1e9
        self.t_early_until = -1e9
        self.just_started = False
        self.just_ended: Optional[BiteRecord] = None
        self.just_reached = False               # this frame the mouthful reached its target (praise now, do not wait for the swallow)
        self.good_bites = 0                     # mouthfuls that reached their target
        self.assumed_bites = 0                  # mouthfuls opened because chewing went on to twice the target (an intake was probably missed)
        self._praised = False
        self._last_chews_seen = 0
        self._chews_base = 0                    # PINN chews_in_bite value when this guidance bite opened
        self._trough_times: List[float] = []
        self.chew_rate_hz = 0.0
        self.swallows = 0; self.first_swallow_chews = None; self.swallow_total = 0; self.swallow_log: List[tuple] = []   # (t of the gap start, gap s, chews so far)
        self.just_swallowed = False; self._gap_flag = False; self._prev_tc = -1e9; self._ivals: List[float] = []
        self.from_intake = False; self._last_close = ''

    def swallow_gap(self) -> float:
        v = sorted(self._ivals[-30:])
        return max(1.0, 1.5 * v[len(v) // 2]) if len(v) >= 5 else 1.15      # 1.15 = 0.76 + 3 x 0.13 (Palmer 2007) until five intervals are seen

    def _candidate(self, t0, t1, mouth, quiet=None, margin=0.0) -> bool:
        if self._gap_flag or t1 - t0 < self.swallow_gap() + margin:
            return False
        f = mouth.closed_frac(t0, t1) if mouth is not None else None
        if (f is None and (mouth is not None or quiet is False)) or (f is not None and f < 0.8):
            return False
        self._gap_flag = True; self.swallows += 1; self.swallow_total += 1; self.just_swallowed = True
        self.swallow_log.append((round(t0, 2), round(t1 - t0, 2), self.count))
        if self.first_swallow_chews is None:
            self.first_swallow_chews = self.count
        return True

    def _open(self, t, chews_now):
        self.swallows = 0; self.first_swallow_chews = None; self._gap_flag = False
        self.active = True
        self.just_started = True
        self.t_start = t
        self.count = 0
        self._chews_base = chews_now
        self._trough_times = []
        self._praised = False

    def _close(self, t, snap, how):
        forces = snap['forces']
        med = float(sorted(forces)[len(forces) // 2]) if forces else None
        t_end = max(self.t_start, snap['last_trough_t']) if how == 'swallow' else t
        rec = BiteRecord(len(self.bites) + 1, self.t_start, t_end,
                         self.count, getattr(self, '_target_before', self.target) if how == 'intake' else self.target, snap['food'], snap['tier'], med, snap['factor'], self.count >= (getattr(self, '_target_before', self.target) if how == 'intake' else self.target), how,
                         swallows=self.swallows, first_swallow_chews=self.first_swallow_chews, pre_swallow=(how == 'intake' and self._gap_flag), from_intake=self.from_intake)
        self._last_close = how
        self.bites.append(rec)
        self.just_ended = rec
        self.active = False
        if how in ('pause', 'assumed', 'drink') or rec.reached:
            return                              # praise was already given when the target was reached; a pause is not a swallow
        self.t_early_until = t + self.great_sec

    def update(self, t: float, snap: dict, quiet: Optional[bool] = None, drinking: bool = False, mouth: Optional[MouthQuiet] = None) -> str:
        """quiet = MouthQuiet.push(...) for this frame: True mouth shut and still, False moving, None unknown (then a pause alone counts, as before)."""
        self.just_started = False
        self.just_ended = None
        self.just_reached = False
        self.just_swallowed = False
        self._target_before = self.target           # at an intake snap['needed'] is already the NEW mouthful's target
        self.target = max(1, int(snap['needed'])) if snap['tier'] != 0 else self.target
        chews = snap['chews']
        if drinking:                               # gulps move the jaw like chews: they are not counted, and drinking ends the mouthful
            if self.active:
                self._close(t, snap, 'drink')
            self._last_chews_seen = chews; self.cur_bite = snap['bite']; self._trough_times = []; self._last_close = 'drink'
            self.state = 'idle'
            return self.state
        new_chew = chews > self._last_chews_seen
        # new intake -> previous bite closes, new one opens
        if snap['bite'] != self.cur_bite:
            if self.active:
                if self.count >= 2:                 # (b) swallowed, then took the next spoonful?  (0.5 s = the opening swing of the intake)
                    self._candidate(self._prev_tc, snap.get('last_intake_t', t) - 0.5, mouth, quiet)
                self._close(t, snap, 'intake')
            self.cur_bite = snap['bite']
            self._open(t, 0)                        # rt_chew resets chews_in_bite at intake
            self.from_intake = True
        # chews arriving (also opens a bite if the intake was missed)
        if new_chew:
            tc = snap['last_trough_t']
            if not self.active:
                if self._last_close in ('drink', 'swallow', 'pause'):   # the last mouthful was finished and nothing was seen going in: talking, blowing on the spoon ...
                    self.from_intake = False
                self._open(t, self._last_chews_seen)
            elif self.count >= 2 and tc > self._prev_tc:      # (a) a long closed jaw cycle between two chews
                self._candidate(self._prev_tc, tc, mouth, quiet)
            n_new = max(1, chews - self._last_chews_seen)
            if 0.2 < (tc - self._prev_tc) / n_new < self.gap_sec:
                self._ivals.append((tc - self._prev_tc) / n_new)
            self._prev_tc = tc; self._gap_flag = False
            self.count = max(0, chews - self._chews_base)
            self._trough_times.append(t)
            if self.count >= self.target and not self._praised:           # reached: praise now (user, 2026-11-16: 'why does it never say well done?')
                self._praised = True; self.just_reached = True; self.good_bites += 1; self.t_great_until = t + self.great_sec
            elif self._praised and self.count >= 2 * self.target:          # still chewing at twice the target: a new mouthful went in unseen
                self._close(t, snap, 'assumed'); self.assumed_bites += 1
                self._open(t, chews); self.just_started = False
        self._last_chews_seen = chews
        self._trough_times = [c for c in self._trough_times if c > t - 3.0]

        # swallow inferred: quiet for gap_sec, measured in the PINN's own signal time (robust to processing latency)
        t_sig = snap.get('last_t', t)
        if self.active and self.count >= 2:               # (c) waiting with the mouth closed
            self._candidate(snap['last_trough_t'], t_sig, mouth, quiet, margin=self.CONFIRM_S)
        if self.active and self.count >= 2 and t_sig - snap['last_trough_t'] > self.gap_sec and t - self.t_start > self.gap_sec:
            if quiet is None or quiet:
                self._close(t, snap, 'swallow')
            elif t_sig - snap['last_trough_t'] > self.max_pause_sec:
                self._close(t, snap, 'pause')
        if self.active:
            tt = [x for x in (snap.get('trough_times') or []) if x > t_sig - 4.0 and x >= self.t_start - 0.5]
            rate = (len(tt) - 1) / (tt[-1] - tt[0]) if len(tt) >= 4 and tt[-1] > tt[0] else 0.0
            self.chew_rate_hz = rate
            if self.count >= self.target:
                self.state = 'great' if t < self.t_great_until else 'ok'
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
        if self.active:
            return min(1.0, self.count / max(1, self.target))
        return 1.0 if self.state == 'great' else 0.0
