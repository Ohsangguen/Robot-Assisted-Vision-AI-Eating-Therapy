"""
User-facing screen drawn in code (no frame images): the Figma '머리형' character as a set of numbers that are eased every frame.

Why: frame clips can only be played, slowed down or cut. Here each part of the face is a parameter (eye opening, eye smile, eyelid,
gaze, mouth opening, mouth shape, cheek bulge, sweat drop, sparkles, background, head bob / tilt ...) that moves toward a target, so
  * every change is a smooth transition (no cuts between situations),
  * the face reacts to the live signals directly: the mouth follows the person's jawOpen, each detected chew makes one chew motion,
  * it never stands still (breathing, blinking at random intervals, small gaze drift) — that is the "waiting" look.

Same interface as kid_screen.KidScreen / kid_screen_figma.FigmaKidScreen:  render(state, progress, count, target, mouth_open,
face_visible, t, cue=None), on_chew(), on_intake(), on_swallow().  call(situation) forces a situation for a moment (live test).
Time constants are in TAU below (seconds to cover ~63% of a change). They are design values to tune by eye.
"""
from __future__ import annotations

import math
import random
import time

import cv2
import numpy as np

from textdraw import put_text

BG_BLUE = np.array([251, 227, 207], np.float32)      # BGR
BG_YELLOW = np.array([150, 226, 255], np.float32)
CREAM = (247, 252, 255)
INK = (45, 36, 40)
BLUSH = (214, 203, 250)
MOUTH_RED = (120, 110, 235)
DROP = (235, 160, 70)
TAU = dict(eye_open=0.07, eye_smile=0.12, lid=0.20, look_x=0.22, look_y=0.22, mouth_open=0.07, mouth_smile=0.15, mouth_o=0.12,
           chew_face=0.14, sweat=0.20, sparkle=0.20, bg=0.30, zzz=0.4, text=0.12, shift=0.30, dots=0.25, spoon=0.10)

WORDS = {'식사 시작': '맛있게 먹어요', '식사 끝': '다 먹었어요', '다음 한 입 기다림': '기다려요', '다음 한 입 거의': '거의 됐어요', '한 입 먹어요': '한 입 먹어요',
         '우물쭈물': '씹어 볼까요?', '입 다물고': '입 다물고', '졸림': '', '물 한 모금': '물 한 모금', '물 마시는 중': '꿀꺽꿀꺽',
         '천천히': '천천히', '아직이에요': '아직이에요', '칭찬': '잘했어요', '얼굴 놓침': '어디 있어요?', '삼켜도 돼요': '삼켜도 돼요'}


class LiveKidScreen:
    def __init__(self, width: int = 1280, height: int = 800, show_number: bool = False, swallow_prompt: bool = False, dots: bool = True):
        self.W, self.H = width, height
        self.show_number, self.swallow_prompt, self.dots = show_number, swallow_prompt, dots
        self.p = {k: 0.0 for k in TAU}
        self.p['eye_open'] = 1.0
        self.speed = 1.0                                   # [ and ] keys: all time constants are divided by this
        now = time.time()
        self._last = now
        self._chew_t = self._intake_t = self._swallow_t = -10.0
        self._chews = 0
        self._blink_t = now + random.uniform(2.0, 4.0); self._blink_n = 1
        self._gaze_t = now + 3.0; self._gaze = (0.0, 0.0)
        self._forced = (None, -1.0)
        self.situation = '대기'
        self._word, self._word_shown = '', ''
        self._dot_pop = (-1, -10.0)
        self._rng = random.Random(7)

    # ------------------------------------------------ events
    def on_chew(self):
        self._chew_t = time.time(); self._chews += 1
        self._dot_pop = (self._chews, self._chew_t)

    def on_intake(self, side_dish: bool = False):
        self._intake_t = time.time(); self._chews = 0

    def on_swallow(self):
        self._swallow_t = time.time()

    def call(self, situation: str, seconds: float = 3.0):
        """Force a situation now (used by the live test and by a caregiver button)."""
        self._forced = (situation, time.time() + seconds)

    # ------------------------------------------------ which situation
    def _situation(self, state, mouth_open, face_visible, now, cue):
        if self._forced[0] and now < self._forced[1]:
            return self._forced[0]
        if now - self._intake_t < 1.3:
            return '숟가락 입 안으로'
        if state == 'great' or (now - self._swallow_t < 2.2 and state != 'early'):
            return '칭찬'
        if not face_visible or state == 'noface':
            return '얼굴 놓침'
        if cue:
            return cue
        if state == 'slow':
            return '천천히'
        if state == 'ok':
            return '삼켜도 돼요' if self.swallow_prompt else '잘 씹는 중'
        if state == 'more':
            if now - self._chew_t > 3.0 and now - self._intake_t > 5.0:
                return '아직이에요'
            return '잘 씹는 중'
        if mouth_open > 0.40:
            return '아~ 따라 하기'
        if mouth_open > 0.12:
            return '입 조금 벌림'
        return '대기'

    # ------------------------------------------------ targets for the parameters
    def _targets(self, s, mouth_open, now, t):
        T = dict(eye_open=1.0, eye_smile=0.0, lid=0.0, look_x=self._gaze[0], look_y=self._gaze[1], mouth_open=0.0, mouth_smile=0.15, mouth_o=0.0,
                 chew_face=0.0, sweat=0.0, sparkle=0.0, bg=0.0, zzz=0.0, shift=0.0, dots=0.0, spoon=0.0)
        word = WORDS.get(s, '')
        chewing_now = now - self._chew_t < 1.4
        if s == '대기':
            pass
        elif s in ('입 조금 벌림', '아~ 따라 하기'):
            T['mouth_open'] = min(1.0, mouth_open * 1.25); word = '아~' if s == '아~ 따라 하기' else ''
        elif s == '숟가락 입 안으로':
            k = (now - self._intake_t) / 1.3                                  # 0..1: spoon comes in, mouth closes on it, spoon leaves
            T['spoon'] = 1.0 if k < 0.55 else 0.0
            T['mouth_open'] = 0.85 if k < 0.45 else 0.0
            T['eye_smile'] = 1.0 if k > 0.45 else 0.0
            word = '냠' if k > 0.5 else ''
        elif s in ('잘 씹는 중', '삼켜도 돼요'):
            T['eye_smile'] = 1.0; T['chew_face'] = 1.0 if chewing_now else 0.35; T['dots'] = 1.0
            word = '냠냠' if chewing_now else ''
            if s == '삼켜도 돼요':
                word = '삼켜도 돼요'
        elif s == '아직이에요':
            T['sweat'] = 1.0; T['mouth_o'] = 1.0; T['dots'] = 1.0
        elif s == '천천히':
            T['lid'] = 0.55; T['mouth_smile'] = 0.0; T['dots'] = 1.0; T['chew_face'] = 0.35 if chewing_now else 0.0
        elif s == '칭찬':
            T['eye_smile'] = 1.0; T['mouth_open'] = 0.55; T['mouth_smile'] = 1.0; T['sparkle'] = 1.0; T['bg'] = 1.0
        elif s == '얼굴 놓침':
            T['look_x'] = 0.9 * math.sin(2 * math.pi * 0.35 * t); T['look_y'] = -0.1; T['mouth_o'] = 0.6
        elif s == '식사 시작':
            T['mouth_smile'] = 1.0; T['eye_smile'] = 0.6
        elif s == '식사 끝':
            T['mouth_smile'] = 1.0; T['eye_smile'] = 1.0; T['sparkle'] = 0.6
        elif s == '다음 한 입 기다림':
            T['lid'] = 0.25; T['mouth_smile'] = 0.3
        elif s == '다음 한 입 거의':
            T['mouth_smile'] = 0.6; T['look_y'] = 0.25
        elif s == '한 입 먹어요':
            T['mouth_open'] = 0.35 + 0.25 * (0.5 + 0.5 * math.sin(2 * math.pi * 0.7 * t)); T['mouth_smile'] = 0.6
        elif s == '우물쭈물':
            T['chew_face'] = 0.5 + 0.5 * (0.5 + 0.5 * math.sin(2 * math.pi * 1.2 * t)); T['dots'] = 1.0      # shows the motion to copy
        elif s == '입 다물고':
            T['mouth_smile'] = 0.0; T['chew_face'] = 0.6; T['dots'] = 1.0
        elif s == '졸림':
            T['lid'] = 0.85; T['zzz'] = 1.0
        elif s in ('물 한 모금', '물 마시는 중'):
            T['mouth_o'] = 0.7 if s == '물 마시는 중' else 0.0; T['mouth_smile'] = 0.4
        return T, word

    # ------------------------------------------------ drawing helpers
    def _head_poly(self, cx, top, a, b):
        pts = []
        n = 2.7
        for i in range(0, 41):
            th = math.pi - math.pi * i / 40
            c, s_ = math.cos(th), math.sin(th)
            pts.append((cx + a * math.copysign(abs(c) ** (2 / n), c), top + b - b * abs(s_) ** (2 / n)))
        return np.array([(cx - a, self.H + 40)] + pts + [(cx + a, self.H + 40)], np.int32)

    def _eye(self, img, ex, ey, rx, ry, P):
        smile, openv, lid = P['eye_smile'], P['eye_open'], P['lid']
        th = max(3, int(self.W * 0.0075))
        if smile > 0.5:                                                       # ^ ^
            k = (smile - 0.5) * 2
            cv2.ellipse(img, (int(ex), int(ey + ry * 0.35)), (int(rx * 1.25), int(ry * (0.55 + 0.25 * k))), 0, 200, 340, INK, th + 1, cv2.LINE_AA)
            return
        h = max(1.5, ry * openv * (1 - 0.5 * smile))
        dx, dy = P['look_x'] * rx * 0.55, P['look_y'] * ry * 0.45
        cv2.ellipse(img, (int(ex + dx), int(ey + dy)), (int(rx), int(h)), 0, 0, 360, INK, -1, cv2.LINE_AA)
        if h > ry * 0.45:
            cv2.circle(img, (int(ex + dx - rx * 0.28), int(ey + dy - h * 0.38)), max(2, int(rx * 0.30)), (255, 255, 255), -1, cv2.LINE_AA)
        if lid > 0.02:                                                        # eyelid: cover the upper part with the face colour
            y0 = ey - ry - 4
            cv2.rectangle(img, (int(ex - rx * 1.4), int(y0)), (int(ex + rx * 1.4), int(y0 + (2 * ry) * lid * 0.9 + 4)), CREAM, -1)
            cv2.line(img, (int(ex - rx * 1.05), int(y0 + (2 * ry) * lid * 0.9 + 4)), (int(ex + rx * 1.05), int(y0 + (2 * ry) * lid * 0.9 + 4)), INK, th, cv2.LINE_AA)

    def _mouth(self, img, mx, my, P, pulse):
        W = self.W
        th = max(3, int(W * 0.0065))
        o, sm, oo, ch = P['mouth_open'], P['mouth_smile'], P['mouth_o'], P['chew_face']
        if o > 0.06:                                                          # open: a 'D' (flat top, round bottom)
            w = W * (0.030 + 0.020 * sm + 0.012 * o); h = self.H * (0.02 + 0.10 * o)
            pts = [(mx - w, my)] + [(mx + w * math.cos(a), my + h * math.sin(a)) for a in np.linspace(0, math.pi, 24)] + [(mx - w, my)]
            cv2.fillPoly(img, [np.array(pts, np.int32)], MOUTH_RED, cv2.LINE_AA)
            cv2.polylines(img, [np.array(pts, np.int32)], True, INK, th, cv2.LINE_AA)
            return
        if ch > 0.2:                                                          # chewing: a small 'w' that squashes on each chew
            w = W * 0.022 * (1 + 0.25 * pulse); h = self.H * 0.016 * (1 - 0.5 * pulse)
            for sx in (-1, 1):
                cv2.ellipse(img, (int(mx + sx * w * 0.5), int(my - h * 0.2 + self.H * 0.004 * pulse)), (int(w * 0.5), int(max(2, h))), 0, 0, 180, INK, th, cv2.LINE_AA)
            return
        if oo > 0.3:                                                          # small 'o'
            r = W * 0.008 * (0.6 + 0.6 * oo)
            cv2.circle(img, (int(mx), int(my)), int(r), INK, -1, cv2.LINE_AA)
            return
        w = W * (0.022 + 0.012 * sm)                                          # line that bends into a smile
        if sm < 0.08:
            cv2.line(img, (int(mx - w), int(my)), (int(mx + w), int(my)), INK, th, cv2.LINE_AA)
        else:
            cv2.ellipse(img, (int(mx), int(my - self.H * 0.012 * sm)), (int(w), int(self.H * 0.03 * sm + 2)), 0, 20, 160, INK, th, cv2.LINE_AA)

    # ------------------------------------------------ render
    def render(self, state: str, progress: float, count: int, target: int, mouth_open: float, face_visible: bool, t: float, cue: str = None) -> np.ndarray:
        now = time.time()
        dt = min(0.1, max(0.0, now - self._last)); self._last = now
        if not face_visible and state == 'idle':
            state = 'noface'
        s = self._situation(state, mouth_open, face_visible, now, cue)
        self.situation = s
        # idle life: gaze drift and blinking run in every situation
        if now > self._gaze_t:
            self._gaze = (self._rng.uniform(-0.5, 0.5), self._rng.uniform(-0.25, 0.25)) if self._rng.random() < 0.6 else (0.0, 0.0)
            self._gaze_t = now + self._rng.uniform(2.0, 5.0)
        T, word = self._targets(s, mouth_open, now, t)
        if now > self._blink_t:
            self._blink_t = now + self._rng.uniform(2.4, 5.5); self._blink_until = now + 0.13
            if self._rng.random() < 0.2:
                self._blink_t = now + 0.32
        if now < getattr(self, '_blink_until', -1):
            T['eye_open'] = 0.05
        P = self.p
        for k, target_v in T.items():
            P[k] += (target_v - P[k]) * (1.0 - math.exp(-dt * self.speed / TAU[k]))
        if word != self._word:
            self._word = word
        P['text'] += ((1.0 if self._word == self._word_shown and self._word else 0.0) - P['text']) * (1.0 - math.exp(-dt * self.speed / TAU['text']))
        if self._word != self._word_shown and P['text'] < 0.08:                 # swap the word only when the old one has faded
            self._word_shown = self._word

        W, H = self.W, self.H
        pulse = math.sin(math.pi * min(1.0, (now - self._chew_t) / 0.38)) if now - self._chew_t < 0.38 else 0.0     # one chew = one motion
        bg = BG_BLUE + (BG_YELLOW - BG_BLUE) * P['bg']
        img = np.empty((H, W, 3), np.uint8); img[:] = bg.astype(np.uint8)
        breath = math.sin(2 * math.pi * 0.22 * t)
        hop = 0.0
        if s == '칭찬':
            hop = -abs(math.sin(2 * math.pi * 1.1 * t)) * H * 0.018
        cx = W / 2 + P['shift'] * W * 0.25
        a = W * 0.285; b = H * (0.40 + 0.006 * breath)
        top = H * 0.075 + pulse * H * 0.010 + hop - breath * H * 0.004
        ey = top + H * 0.275; ex = W * 0.118; rx, ry = W * 0.0235, H * 0.052
        my = ey + H * 0.118
        # cheek that bulges on each chew (left side, as in the art)
        bulge = P['chew_face'] * (0.55 + 0.45 * pulse)
        if bulge > 0.03:
            r = W * 0.045 * bulge
            cv2.circle(img, (int(cx - a + r * 0.25), int(ey + H * 0.075)), int(r), CREAM, -1, cv2.LINE_AA)
            cv2.circle(img, (int(cx - a + r * 0.25), int(ey + H * 0.075)), int(r), INK, max(3, int(W * 0.0065)), cv2.LINE_AA)
        poly = self._head_poly(cx, top, a, b)
        cv2.fillPoly(img, [poly], CREAM, cv2.LINE_AA)
        cv2.polylines(img, [poly], False, INK, max(4, int(W * 0.0075)), cv2.LINE_AA)
        if bulge > 0.03:                                                      # hide the head outline where the cheek joins
            r = W * 0.045 * bulge
            cv2.circle(img, (int(cx - a + r * 0.25 + r * 0.55), int(ey + H * 0.075)), int(r * 0.80), CREAM, -1, cv2.LINE_AA)
        for sx in (-1, 1):                                                    # blush
            ov = img.copy()
            cv2.ellipse(ov, (int(cx + sx * W * 0.19), int(ey + H * 0.085)), (int(W * 0.033), int(H * 0.021)), 0, 0, 360, BLUSH, -1, cv2.LINE_AA)
            cv2.addWeighted(ov, 0.85, img, 0.15, 0, img)
        self._eye(img, cx - ex, ey, rx, ry, P); self._eye(img, cx + ex, ey, rx, ry, P)
        self._mouth(img, cx, my, P, pulse)
        if P['spoon'] > 0.02 or (s == '숟가락 입 안으로'):                       # spoon from the left into the mouth
            k = P['spoon']
            tipx = (cx - W * 0.42) + (cx - W * 0.01 - (cx - W * 0.42)) * k
            if k > 0.03:
                cv2.line(img, (int(tipx - W * 0.30), int(my + H * 0.012)), (int(tipx - W * 0.03), int(my + H * 0.004)), INK, max(5, int(W * 0.010)), cv2.LINE_AA)
                cv2.line(img, (int(tipx - W * 0.30), int(my + H * 0.012)), (int(tipx - W * 0.03), int(my + H * 0.004)), (255, 255, 255), max(2, int(W * 0.005)), cv2.LINE_AA)
                cv2.ellipse(img, (int(tipx), int(my)), (int(W * 0.034), int(H * 0.026)), 0, 0, 360, (255, 255, 255), -1, cv2.LINE_AA)
                cv2.ellipse(img, (int(tipx), int(my)), (int(W * 0.034), int(H * 0.026)), 0, 0, 360, INK, max(3, int(W * 0.005)), cv2.LINE_AA)
                cv2.ellipse(img, (int(tipx), int(my - H * 0.012)), (int(W * 0.022), int(H * 0.016)), 0, 180, 360, (225, 235, 240), -1, cv2.LINE_AA)
        if P['sweat'] > 0.05:                                                 # sweat drop by the right eye
            k = P['sweat']; x0, y0 = cx + ex + rx * 1.6, ey - ry * (1.3 - 0.25 * math.sin(2 * math.pi * 0.8 * t)); r = W * 0.010 * k
            cv2.circle(img, (int(x0), int(y0 + r)), int(r), DROP, -1, cv2.LINE_AA)
            cv2.fillPoly(img, [np.array([(x0 - r * 0.9, y0 + r * 0.6), (x0, y0 - r * 1.3), (x0 + r * 0.9, y0 + r * 0.6)], np.int32)], DROP, cv2.LINE_AA)
        if P['sparkle'] > 0.05:                                               # confetti around the head
            rr = random.Random(3)
            for i in range(14):
                ang = rr.uniform(0, 2 * math.pi); rad = rr.uniform(0.30, 0.46) * W
                x0 = cx + rad * math.cos(ang); y0 = H * 0.40 + rad * 0.55 * math.sin(ang) + H * 0.02 * math.sin(2 * math.pi * 0.9 * t + i)
                sz = W * 0.015 * P['sparkle'] * (0.7 + 0.3 * math.sin(2 * math.pi * 1.3 * t + i))
                cv2.ellipse(img, (int(x0), int(y0)), (int(sz * 1.3), int(max(1, sz * 0.6))), math.degrees(ang) + 40 * t, 0, 360, (70, 170, 235), -1, cv2.LINE_AA)
        if P['zzz'] > 0.05:
            for i, sc in enumerate((0.9, 1.2, 1.6)):
                ph = (t * 0.35 + i * 0.33) % 1.0
                put_text(img, 'z', (int(cx + a * 0.72 + i * W * 0.03), int(top + H * 0.02 - ph * H * 0.05 - i * H * 0.04)), size=int(H * 0.05 * sc), color_bgr=INK, bold=True)
        # chew dots (inside the face, low): live count / target
        if self.dots and P['dots'] > 0.05 and target and target <= 12:
            yd = H * 0.865; n = int(target); span = W * 0.34; step = span / n
            for i in range(n):
                xd = cx - span / 2 + step * (i + 0.5)
                pop = 1.0
                if i == self._dot_pop[0] - 1 and now - self._dot_pop[1] < 0.3:
                    pop = 1.0 + 0.6 * math.sin(math.pi * (now - self._dot_pop[1]) / 0.3)
                rxd, ryd = W * 0.0075 * pop * P['dots'], H * 0.019 * pop * P['dots']
                cv2.ellipse(img, (int(xd), int(yd)), (int(max(1, rxd)), int(max(1, ryd))), 12, 0, 360, INK, -1 if i < count else max(2, int(W * 0.0025)), cv2.LINE_AA)
        elif self.dots and P['dots'] > 0.5 and target and target > 12:
            put_text(img, f'{count}/{int(target)}', (int(cx), int(H * 0.835)), size=int(H * 0.055), color_bgr=INK, bold=True, anchor='ct')
        # one word inside the face, fading in and out
        if self._word_shown and P['text'] > 0.05:
            ov = img.copy()
            if self._word_shown in ('냠냠', '냠'):
                put_text(ov, self._word_shown, (int(cx - a - W * 0.075), int(top + H * 0.10 - pulse * H * 0.012)), size=int(H * 0.058), color_bgr=INK, bold=True)
            elif self._word_shown == '아~':
                put_text(ov, self._word_shown, (int(cx + W * 0.085), int(my - H * 0.01)), size=int(H * 0.06), color_bgr=INK, bold=True)
            elif self._word_shown == '어디 있어요?':
                put_text(ov, self._word_shown, (int(cx), int(my + H * 0.10)), size=int(H * 0.058), color_bgr=INK, bold=True, anchor='ct')
            else:
                put_text(ov, self._word_shown, (int(cx), int(my + H * 0.085)), size=int(H * 0.075), color_bgr=INK, bold=True, anchor='ct')
            cv2.addWeighted(ov, P['text'], img, 1 - P['text'], 0, img)
        # whole-face tilt: slow sway for 천천히, small 'no' for 아직이에요
        ang = 0.0
        if s == '천천히':
            ang = 1.6 * math.sin(2 * math.pi * 0.25 * t)
        elif s == '아직이에요':
            ang = 1.8 * math.sin(2 * math.pi * 1.1 * t)
        if abs(ang) > 0.05:
            M = cv2.getRotationMatrix2D((cx, H * 0.95), ang, 1.0)
            img = cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=tuple(int(v) for v in bg))
        if self.show_number and state in ('more', 'slow', 'ok'):
            put_text(img, f'{count}', (W - 30, 12), size=int(H * 0.09), color_bgr=(90, 90, 90), bold=True, anchor='rt')
        return img
