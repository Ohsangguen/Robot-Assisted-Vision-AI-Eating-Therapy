"""
User-facing screen: one big face (assets/face/f01..f42.png, cut + EDSR-upscaled from the 7x6 face sheet) filling the
screen, one line of words in a thin band at the bottom. All frames share the same eye/cheek positions.

frame map (7 per row)
  mouth opening (mirrors the user's jawOpen):     1 -> 2 -> 3 -> 4 -> 5
  chewing cycle (one detected chew = one pass):   22 23 24 25 26 27        resting between chews: 10
  spoon intake (new bite event):                  15 16 17 18 19 20
  chopstick intake (side dish):                   29 30 31 32 33 34
  swallow (bite finished at target):              36 37 38 28
  may swallow (ok):                               13 / 8 alternating, slow nod
  praise (every 5 chews, after swallow):          14, 42 (hearts), 41 (sparkles)
  idle:                                           1 (occasionally 8)   too fast: 7   early swallow: 10
도리도리 (paused before the target) = the whole face sways slowly. Frame changes cross-fade (120 ms).
"""
from __future__ import annotations

import math
import time
from pathlib import Path

import cv2
import numpy as np

from textdraw import put_text

HERE = Path(__file__).resolve().parent
FACE_DIR = HERE / 'assets' / 'face'

PALETTE = {
    'more': dict(bar=(110, 120, 235), text='더 씹어요'),
    'slow': dict(bar=(90, 200, 235), text='천천히 씹어요'),
    'ok': dict(bar=(120, 200, 90), text='꿀꺽 해도 돼요'),
    'great': dict(bar=(110, 195, 235), text='아주 잘했어요'),
    'early': dict(bar=(110, 120, 235), text='다음엔 조금 더 씹어요'),
    'idle': dict(bar=(215, 200, 170), text='맛있게 먹어요'),
    'noface': dict(bar=(190, 190, 190), text='얼굴이 안 보여요'),
}
OPEN_SEQ = [1, 2, 3, 4, 5]
CHEW_SEQ = [22, 23, 24, 25, 26, 27]
INTAKE_SEQ = [15, 16, 17, 18, 19, 20]
SIDE_SEQ = [29, 30, 31, 32, 33, 34]
SWALLOW_SEQ = [36, 37, 38, 28]


def _imread(p):
    return cv2.imdecode(np.fromfile(str(p), dtype=np.uint8), cv2.IMREAD_COLOR)


class KidScreen:
    FADE = 0.12

    def __init__(self, width: int = 1280, height: int = 800, show_number: bool = False):
        self.W, self.H = width, height
        self.show_number = show_number
        raw = {}
        for p in sorted(FACE_DIR.glob('f*.png')):
            try:
                raw[int(p.stem[1:])] = _imread(p)
            except ValueError:
                pass
        th, tw = raw[1].shape[:2]
        self.band_h = int(height * 0.12)
        self.view_h = height - self.band_h
        # fill the width; the tile is wider than the view, so a little of the top/bottom is cropped
        self.face_w = width
        self.face_h = int(th * width / tw)
        if self.face_h < self.view_h:
            self.face_h = self.view_h; self.face_w = int(tw * self.view_h / th)
        interp = cv2.INTER_AREA if self.face_w < tw else cv2.INTER_CUBIC
        self.frames = {i: cv2.resize(f, (self.face_w, self.face_h), interpolation=interp) for i, f in raw.items()}
        self.bgc = tuple(int(v) for v in np.median(self.frames[1][:10, :].reshape(-1, 3), axis=0))
        self._cur, self._prev, self._fade_t = 1, None, 0.0
        self._chew_t = -10.0
        self._intake_t = -10.0
        self._intake_seq = INTAKE_SEQ
        self._swallow_t = -10.0
        self._chews = 0
        self._praise_until = 0.0
        self._bar = np.array(PALETTE['idle']['bar'], np.float32)

    # ------------------------------------------------ events from the pipeline
    def on_chew(self):
        self._chew_t = time.time()
        self._chews += 1
        if self._chews % 5 == 0:
            self._praise_until = time.time() + 0.9

    def on_intake(self, side_dish: bool = False):
        self._intake_t = time.time()
        self._intake_seq = SIDE_SEQ if side_dish else INTAKE_SEQ
        self._chews = 0

    def on_swallow(self):
        self._swallow_t = time.time()

    # ------------------------------------------------ frame choice
    @staticmethod
    def _seq(seq, elapsed, dur):
        k = int(elapsed / dur * len(seq))
        return seq[min(len(seq) - 1, max(0, k))]

    def _pick(self, state, mouth_open, t, now):
        if now - self._intake_t < 1.3:
            return self._seq(self._intake_seq, now - self._intake_t, 1.3)
        if now - self._swallow_t < 1.6:
            return self._seq(SWALLOW_SEQ, now - self._swallow_t, 1.6)
        if state in ('noface', 'idle'):
            return 8 if int(t / 4) % 3 == 2 else 1
        if mouth_open > 0.12:
            return OPEN_SEQ[min(4, int(mouth_open / 0.2))]
        since = now - self._chew_t
        if state in ('more', 'slow', 'ok') and since < 0.55:
            return self._seq(CHEW_SEQ, since, 0.55)
        if state == 'slow':
            return 7
        if state == 'more':
            return 14 if self._praise_until > now else 10
        if state == 'early':
            return 10
        if state == 'ok':
            return 13 if int(t * 0.8) % 2 == 0 else 8
        if state == 'great':
            return 42 if int(t / 1.5) % 2 == 0 else 41
        return 1

    # ------------------------------------------------ render
    def render(self, state: str, progress: float, count: int, target: int, mouth_open: float, face_visible: bool, t: float) -> np.ndarray:
        if not face_visible and state == 'idle':
            state = 'noface'
        pal = PALETTE.get(state, PALETTE['idle'])
        now = time.time()
        self._bar += (np.array(pal['bar'], np.float32) - self._bar) * 0.08
        img = np.empty((self.H, self.W, 3), np.uint8)
        img[:] = self.bgc

        dx = dy = 0.0; ang = 0.0; scale = 1.0
        since = now - self._chew_t
        text = pal['text']
        if state in ('more', 'slow', 'ok') and since < 0.35:                 # approving micro-nod on each chew
            dy = self.face_h * 0.010 * math.sin(math.pi * since / 0.35)
        elif state == 'more' and since > 1.2 and now - self._intake_t > 2.0 and face_visible:   # paused -> 도리도리
            ang = 2.0 * math.sin(2 * math.pi * 1.3 * t)
            dx = self.face_w * 0.010 * math.sin(2 * math.pi * 1.3 * t)
            text = '아직이에요, 더 씹어요'
        elif state == 'ok':
            dy = self.face_h * 0.010 * math.sin(2 * math.pi * 0.8 * t)       # slow nod = you may swallow
        elif state == 'great':
            scale = 1 + 0.008 * math.sin(2 * math.pi * 0.8 * t)
        elif state == 'noface':
            ang = 1.5 * math.sin(2 * math.pi * 0.3 * t)
        else:
            scale = 1 + 0.005 * math.sin(2 * math.pi * 0.35 * t)
        if state in ('more', 'slow') and self._praise_until > now:
            text = '잘하고 있어요!'

        idx = self._pick(state, mouth_open, t, now)
        if idx != self._cur:
            held = now - self._fade_t
            # cross-fade only between held poses; inside fast sequences (chewing) cut hard so lines never double up
            self._prev = self._cur if held > 0.3 else None
            self._cur, self._fade_t = idx, now
        fade = min(1.0, (now - self._fade_t) / self.FADE)
        face = self.frames[self._cur]
        if self._prev is not None and fade < 1.0 and self._prev in self.frames:
            face = cv2.addWeighted(self.frames[self._prev], 1 - fade, face, fade, 0)
        cx, cy = self.W / 2 + dx, self.view_h / 2 + dy
        M = cv2.getRotationMatrix2D((self.face_w / 2, self.face_h / 2), ang, scale)
        M[0, 2] += cx - self.face_w / 2
        M[1, 2] += cy - self.face_h / 2
        cv2.warpAffine(face, M, (self.W, self.H), dst=img, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_TRANSPARENT)

        # thin bottom band: progress bar + one line of words
        y0 = self.view_h
        cv2.rectangle(img, (0, y0), (self.W, self.H), tuple(int(v) for v in self._bar.astype(np.uint8)), -1)
        bx0, bx1, by = 40, self.W - 40, y0 + 8
        cv2.rectangle(img, (bx0, by), (bx1, by + 8), (255, 255, 255), -1, cv2.LINE_AA)
        if progress > 0:
            col = (90, 200, 110) if state in ('ok', 'great') else (70, 70, 70)
            cv2.rectangle(img, (bx0, by), (bx0 + int((bx1 - bx0) * progress), by + 8), col, -1, cv2.LINE_AA)
        put_text(img, text, (self.W // 2, by + 14), size=int(self.band_h * 0.52), color_bgr=(255, 255, 255), bold=True, anchor='ct')
        if self.show_number and state in ('more', 'slow', 'ok'):
            put_text(img, f'{count}', (self.W - 30, 12), size=int(self.H * 0.09), color_bgr=(90, 90, 90), bold=True, anchor='rt')
        return img
