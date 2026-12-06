# -*- coding: utf-8 -*-
"""Which food went into the mouth: decided from WHERE the eating hand took it  (new food judgement, 2026-11-18).

User, 2026-11-18: "what matters is knowing exactly what goes into the mouth, internally; nothing has to be shown on the way; what matters
is that it really goes into the mouth and which part, which box, the food was taken from."

The earlier way (food_boxes.BiteFood, kept as --food-id old) added up, all the time, how long any hand or utensil point was over each food
box and asked pictures (CLIP, colours) to settle it.  It mixed the place of earlier mouthfuls into later ones and depended on finding the
spoon in the picture, which is lost half of the time.

This one works backwards from the intake:
  1. the eating hand = the hand nearest to the mouth when the intake is detected;
  2. that hand is followed back in time (hand tracker, 21 points, about every 0.2 s) to the previous intake, 10 s at most;
  3. on that path, the moments where the hand is SLOW and its grip point (between thumb tip and index tip) is in or next to a food region
     are 'taking' moments; a region counts when they add up to MIN_DWELL_S.  A hand only passing over a region is fast and does not count;
  4. another hand counts too, when it was slow at a region and then came to the eating hand (kimchi put on the piece held in the other hand);
  5. no region found -> the look of the mouthful (reference pictures / spoon colours, food_boxes.FoodBoxDetector.look) may fill in; else unknown.
The regions are today's food boxes: pointed at by a person at the start (--food-refs) or confirmed by the setup check.

Not verified beyond the two one-minute videos (daechang, porridge); the numbers below were set on them."""
from __future__ import annotations

from collections import deque
from typing import Dict, List, Optional

import numpy as np

HISTORY_S = 12.0
BACK_S = 10.0          # how far back a mouthful's path is followed
MIN_DWELL_S = 0.3      # slow at a region for this long = took food there
SLOW = 1.2             # face lengths per second: slower than this is 'slow'
NEAR = 0.60            # palm lengths: grip point this close to a region's edge still counts as at it
MOUTH_FREE = 1.3       # face lengths: nearer to the mouth than this is eating, not taking
LINK = 3.0             # face lengths: largest jump of a hand between two looks
MEET = 1.2             # face lengths: another hand this close to the eating hand = handed its food over
TURN = True            # carry the tool along turned with the hand (False: only shifted)
LOOK_MIN = 0.20        # share a food needs in the look of the mouthful to be taken when no place was found


def grip(h: np.ndarray) -> np.ndarray:
    """Where a hand holds things: between thumb tip and index tip."""
    return (h[4] + h[8]) / 2


def _box_dist(p, b) -> float:
    dx = max(b[0] - p[0], 0.0, p[0] - b[2]); dy = max(b[1] - p[1], 0.0, p[1] - b[3])
    return float(np.hypot(dx, dy))


class BiteSource:
    def __init__(self, labels: Dict[str, dict]):
        self.labels = labels
        self.hist: deque = deque()             # (t, [hand (21, 2)], mouth (2,), face_len)
        self.log: List[dict] = []
        self.t_prev = -1e9

    def push(self, t: float, hands, mouth_xy, face_len: float):
        """Every new hand-tracker result (also an empty one)."""
        if self.hist and t - self.hist[-1][0] < 0.05:
            return
        self.hist.append((t, [np.asarray(h, np.float64) for h in (hands or [])], None if mouth_xy is None else np.asarray(mouth_xy, np.float64), float(face_len or 1.0)))
        while self.hist and t - self.hist[0][0] > HISTORY_S:
            self.hist.popleft()

    # ------------------------------------------------------------------ paths
    def _paths(self, t: float):
        """Hands joined over time, newest first: [[(t, hand, mouth, fl), ...], ...] from t back to max(previous intake, t - BACK_S)."""
        t_min = max(self.t_prev + 0.3, t - BACK_S)
        rows = [r for r in self.hist if t_min <= r[0] <= t + 0.15][::-1]
        paths: List[list] = []
        for (tt, hands, m, fl) in rows:
            used = set()
            for p in paths:
                if p[-1][0] - tt > 0.9:                       # lost for too long: the path ends there
                    continue
                c = p[-1][1].mean(0); best, bi = LINK * fl, None
                for i, h in enumerate(hands):
                    d = float(np.hypot(*(h.mean(0) - c)))
                    if i not in used and d < best:
                        best, bi = d, i
                if bi is not None:
                    used.add(bi); p.append((tt, hands[bi], m, fl))
            for i, h in enumerate(hands):
                if i not in used and t - tt <= 1.0:            # a path starts only near the intake (the hands that matter are there then)
                    paths.append([(tt, h, m, fl)])
        return paths

    @staticmethod
    def calibrate(path, t: float):
        """The tool of this mouthful, measured at the intake itself: when the food goes in, the far end of whatever the hand holds (spoon bowl,
        chopstick tips, or the fingers) is AT THE MOUTH.  So mouth - grip point, taken at the moment the hand is nearest to the mouth, is the
        tool as this hand holds it: its length and its direction relative to the hand (wrist -> middle knuckle).  No spoon detector is needed.
        -> dict(v, ang, palm) or None."""
        best = None
        for (tt, h, m, fl) in path:
            if t - tt > 0.8 or m is None:
                continue
            d = float(np.hypot(*(grip(h) - m)))
            if best is None or d < best[0]:
                best = (d, h, m)
        if best is None:
            return None
        _, h, m = best; d9 = h[9] - h[0]
        return dict(v=m - grip(h), ang=float(np.arctan2(d9[1], d9[0])), palm=float(np.hypot(*d9)) or 1.0)

    @staticmethod
    def tip(h, cal, turn: bool = TURN) -> np.ndarray:
        """Far end of the tool for this hand pose: the calibrated tool carried along with the hand (scaled with the hand's size in the picture,
        and with turn=True turned with the hand)."""
        if cal is None:
            return grip(h)
        d9 = h[9] - h[0]; k = (float(np.hypot(*d9)) or 1.0) / cal['palm']; v = cal['v'] * k
        if turn:
            a = float(np.arctan2(d9[1], d9[0])) - cal['ang']; c, s_ = np.cos(a), np.sin(a); v = np.array([c * v[0] - s_ * v[1], s_ * v[0] + c * v[1]])
        return grip(h) + v

    @staticmethod
    def _visits(path, regions, cal=None, turn: bool = TURN) -> Dict[str, dict]:
        """Slow moments of one hand with its tool end at the food regions -> {label: dict(dwell, t_last, pt, box)}."""
        out: Dict[str, dict] = {}
        for k in range(len(path) - 1):                         # newest first: path[k] is later than path[k + 1]
            (t1, h1, m, fl), (t0, h0, _, _) = path[k], path[k + 1]
            dt = t1 - t0
            if dt <= 0 or dt > 0.6:
                continue
            g0 = grip(h0); gg = grip(h1); palm = float(np.hypot(*(h1[9] - h1[0]))) or 1.0
            if float(np.hypot(*(gg - g0))) / dt / fl > SLOW:
                continue
            g1 = BiteSource.tip(h1, cal, turn)
            if m is not None and float(np.hypot(*(g1 - m))) < MOUTH_FREE * fl:
                continue
            best = None
            for lab, box in regions:
                d = _box_dist(g1, box)
                if d <= NEAR * palm and (best is None or d < best[0]):
                    best = (d, lab, box)
            if best is None:
                continue
            v = out.setdefault(best[1], dict(dwell=0.0, t_last=t1, pt=(float(g1[0]), float(g1[1])), box=tuple(float(x) for x in best[2])))
            v['dwell'] += min(dt, 0.4)
        return out

    # ------------------------------------------------------------------ decision
    def intake(self, t: float, boxes) -> dict:
        """A mouthful went in at t.  boxes: [(label, kind, score, box)] as BoxTracker.boxes() gives them (only kind 'food' is used)."""
        regions = [(b[0], b[3]) for b in boxes if b[1] == 'food']
        paths = self._paths(t); eat = None
        for p in paths:                                         # the eating hand: nearest to the mouth in the last 0.8 s
            ds = [float(np.hypot(*(h - m).T).min()) / fl for (tt, h, m, fl) in p if t - tt <= 0.8 and m is not None]
            if ds and (eat is None or min(ds) < eat[0]):
                eat = (min(ds), p)
        rec = dict(t=t, foods=[], main=None, how='unknown', place={}, scoop=[], appearance=None, look_kind=None, hand_dist=None if eat is None else round(eat[0], 2))
        if eat is not None and regions:
            cal = self.calibrate(eat[1], t); rec['tool'] = None if cal is None else round(float(np.hypot(*cal['v'])) / cal['palm'], 2)      # tool length in palm lengths
            vis = {l: v for l, v in self._visits(eat[1], regions, cal).items() if v['dwell'] >= MIN_DWELL_S}
            for p in paths:                                     # the other hand: took food somewhere, then met the eating hand
                if p is eat[1]:
                    continue
                for l, v in self._visits(p, regions).items():
                    if v['dwell'] < MIN_DWELL_S or l in vis:
                        continue
                    em = {round(r[0], 2): grip(r[1]) for r in eat[1]}
                    if any(r[0] > v['t_last'] and round(r[0], 2) in em and float(np.hypot(*(grip(r[1]) - em[round(r[0], 2)]))) < MEET * r[3] for r in p):
                        vis[l] = dict(v, other_hand=True)
            if vis:
                order = sorted(vis, key=lambda l: -vis[l]['dwell'])
                rec.update(foods=order, main=order[0], how='place', place={l: round(vis[l]['dwell'], 2) for l in order},
                           scoop=[dict(label=l, t=round(vis[l]['t_last'], 2), pt=vis[l]['pt'], box=vis[l]['box'], other_hand=bool(vis[l].get('other_hand'))) for l in order])
        if not rec['foods'] and self.log and self.log[-1]['foods'] and t - self.log[-1]['t'] < 8.0 and eat is not None and not regions:
            rec.update(foods=list(self.log[-1]['foods']), main=self.log[-1]['main'], how='same as last')
        self.log.append(rec); self.t_prev = t
        return rec

    def appearance(self, probs: Optional[Dict[str, float]], k: int = -1, kind: str = 'text') -> Optional[dict]:
        """The look of mouthful k is back.  It is kept with the record; it decides only when no place was found."""
        if not self.log or probs is None:
            return None
        r = self.log[k]; r['appearance'] = {a: round(float(b), 2) for a, b in probs.items()}; r['look_kind'] = kind
        if r['how'] == 'place':
            return r
        foods = sorted((l for l, p in probs.items() if l in self.labels and self.labels[l].get('kind') == 'food' and p >= LOOK_MIN), key=lambda l: -probs[l])
        if foods and kind in ('ref', 'spoon'):                 # words alone read lips and sauce as kimchi (daechang video): not trusted here
            r.update(foods=foods[:2], main=foods[0], how='look')
        return r

    def text(self) -> Optional[str]:
        if not self.log:
            return None
        r = self.log[-1]; h = {'place': '음식을 뜬 곳', 'look': '모습', 'same as last': '앞 입과 같음', 'unknown': '알 수 없음'}[r['how']]
        return '이번 입: ' + (' + '.join(r['foods']) if r['foods'] else '?') + f'  ({h})'
