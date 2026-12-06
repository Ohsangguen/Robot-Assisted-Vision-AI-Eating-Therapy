"""
Subject-facing screen drawn from the designer's own Figma shapes (kid_vec), moved by code.

- Every outline, colour and position is the exported Figma path (checked pixel by pixel in tests/kid_vec_check.py).
- A situation is 24 key poses.  The screen does not flip through them: it holds a continuous position between poses and moves the
  outline points, so the motion is smooth at any frame rate and any speed.
- Changing situation moves each layer from where it is now to where the new situation wants it (0.3 s); layers that exist in only
  one of the two fade.  A change can interrupt another change.
- Chewing situations: one chew of the character = 12 poses; its length follows the person's measured chew interval.
- The rice-grain counter and the 'n/N' text are not the baked '5/8': they show the live count and target.
- Nothing else is added to the picture (no band, no bar).
"""
from __future__ import annotations

import random
import threading
import math
import time

import cv2
import numpy as np

import kid_vec as kv

N_POSE = 24
TRANSITION_S, TRANSITION_PER_UNIT, TRANSITION_MAX_S = 0.95, 0.014, 1.80      # was 0.60 / 0.011 / 1.30: the user found the changes too sudden (2026-11-18)
# Motion added by code on top of the designer's poses (the shapes themselves are not changed, the drawing is only moved down a little):
#   each counted chew dips the face by CHEW_DIP of the frame height and lets it come back; while waiting it breathes by BREATH.
#   Both numbers are my choice, not from the Figma file.  bob = False switches it off.
CHEW_DIP, BREATH, BREATH_S = 0.020, 0.005, 3.6
# A layer that would have to move much further than the head does is not slid across the face, it fades out there and in here (frame units):
WRAP_JUMP, POSE_JUMP, SWITCH_JUMP = 8.0, 16.0, 25.0       # loop end -> start / neighbouring poses (a cut in the design) / change of situation
WRAP_HOLD = 30.0                                        # last pose far from the first: do not loop, hold the last pose, then ease back
HOLD_S = 1.4
LOOP_S = 2.8                                             # one pass over the 24 poses, unless listed below
DUR = {'깜빡임': 1.3, '둘러보기': 3.6, '숟가락 입 안으로': 1.5, '꿀꺽': 1.5, '칭찬': 2.4, '식사 시작': 3.0, '식사 끝': 3.0, '졸림': 4.0, '대기': 3.6,
       '다음 한 입 기다림': 3.2, '다음 한 입 거의': 2.6, '물 마시는 중': 2.4}
ONCE = ('깜빡임', '둘러보기', '숟가락 입 안으로', '꿀꺽')            # played once and held on the last pose; everything else loops
CHEW = ('잘 씹는 중', '씹기 양쪽', '씹기 왼쪽', '씹기 오른쪽', '단단한 음식', '꼭꼭', '더 씹어요')
# Situations made from another one's drawing with only the sentence replaced (no Figma frame of their own yet): name -> (drawing, sentence).
# The sentence is set in the place, height and colour of the original one, with the counter's font.  Provisional until the designer draws it.
DERIVED = {'더 씹어요': ('꼭꼭', '더 씹어요!')}
CHEW_DEFAULT_S, CHEW_MIN_S, CHEW_MAX_S = 1.0, 0.45, 1.6
# Once a situation is on the screen it stays at least this long, so that it can be seen and its words read (user, 2026-11-15:
#  'a situation that changes after 0.1-3 s cannot be checked').  Only a real event (food going in, swallow, caregiver button) cuts in, and not in the first second.
MIN_SHOW_S, MIN_SHOW_WORDS_S, MIN_BEFORE_EVENT_S = 2.0, 3.0, 1.0
FONT_FILES = (r'C:\Windows\Fonts\NotoSansKR-VF.ttf', r'C:\Windows\Fonts\malgunbd.ttf')


def _smoother(x):
    x = min(1.0, max(0.0, x))
    return x * x * x * (x * (x * 6 - 15) + 10)


def _smooth(x):
    x = min(1.0, max(0.0, x))
    return x * x * (3 - 2 * x)


class VecKidScreen:
    def __init__(self, width: int = 1280, height: int = 800, draft: str = 'draft4', show_number: bool = True, swallow_prompt: bool = False,
                 ss: int | None = None, scale: float | None = None):
        self.W, self.H, self.draft = width, height, draft
        self.ss = ss or (3 if width * height <= 1_100_000 else 2)        # edge smoothing: paint this many times larger, then average down
        self.show_number, self.swallow_prompt = show_number, swallow_prompt
        self.names = set(kv.states(draft)); self._base_names = set(self.names)
        self.names |= {k for k, (src, _) in DERIVED.items() if src in self.names}
        self._cache, self._lock = (kv.load_all(draft) if kv.cached(draft) else {}), threading.Lock()
        self.fw, self.fh, _ = self._state('대기')
        self.scale = scale or min(width / self.fw, height / self.fh)
        self.ox = (width - self.fw * self.scale) / 2
        self.oy = height - self.fh * self.scale                # the head is cut by the frame's bottom edge: keep that edge on the screen's
        self.speed = 1.0
        now = time.time()
        self._last = now
        self.situation, self._since = '대기', now
        self._phase = 0.0
        self._shapes = None
        self._snap, self._tr_t0, self._tr_s = None, -10.0, TRANSITION_S
        self._wrap, self._held = {}, None
        self._words = {}
        self._chew_t = self._intake_t = self._swallow_t = -10.0
        self._chew_s = CHEW_DEFAULT_S
        self._chew_lock = False; self.bob = True
        self._cur_label = self._out_label = self._out_name = None; self._wkeys = {}
        self._chews = 0
        self._pop = (-1, -10.0)
        self._forced = (None, -1.0)
        self._rng = random.Random(7)
        self._blink = (now + 4.0, now + 4.0 + DUR['깜빡임']); self._look = (now + 11.0, now + 11.0 + DUR['둘러보기'])
        self._font = {}
        self._loader = threading.Thread(target=self._preload, daemon=True); self._loader.start()

    # ------------------------------------------------ data
    def _state(self, name):
        name = DERIVED[name][0] if name in DERIVED else name
        with self._lock:
            if name not in self._cache:
                self._cache[name] = kv.load_state(self.draft, name)
            return self._cache[name]

    def _preload(self):
        try:                                                # open the counter font now, not at the first chew
            fr = self._state('잘 씹는 중')[2][0] if '잘 씹는 중' in self.names else []
            txt = [x for x in fr if x.tag == 'count']
            if txt:
                bb = np.concatenate([c for x in txt for c in x.cont])
                for ss in (self.ss, 2):
                    self._text_mask('0/0', self._label_px(float(np.ptp(bb[:, 1])), self.scale * ss))
        except Exception:
            pass
        if len(self._cache) >= len(self._base_names):
            return
        first = ['깜빡임', '잘 씹는 중', '숟가락 입 안으로', '입 조금 벌림', '아~ 따라 하기', '칭찬', '꿀꺽', '얼굴 놓침', '천천히', '아직이에요']
        for n in first + sorted(self._base_names - set(first)):
            if n in self._base_names:
                self._state(n)
        kv.load_all(self.draft)                              # first run only: leaves the cache file for the next start

    # ------------------------------------------------ events
    def on_chew(self):
        now = time.time()
        gap = now - self._chew_t
        if CHEW_MIN_S * 0.7 < gap < CHEW_MAX_S * 1.5:
            self._chew_s += 0.35 * (min(CHEW_MAX_S, max(CHEW_MIN_S, gap)) - self._chew_s)
        self._chew_t = now; self._chews += 1; self._chew_lock = True
        self._pop = (self._chews, now)

    def on_intake(self, side_dish: bool = False):
        self._intake_t = time.time(); self._chews = 0

    def on_swallow(self):
        self._swallow_t = time.time()

    def call(self, situation: str, seconds: float = 3.0):
        """Show a situation now, for this many seconds (live test, caregiver button)."""
        self._forced = (situation, time.time() + seconds)

    # ------------------------------------------------ which situation
    def _want(self, state, mouth_open, face_visible, now, cue):
        if self._forced[0] and now < self._forced[1]:
            return self._forced[0]
        if now - self._intake_t < DUR['숟가락 입 안으로']:
            return '숟가락 입 안으로'
        if now - self._swallow_t < DUR['꿀꺽'] and state != 'early':
            return '꿀꺽'
        if state == 'great' or (now - self._swallow_t < DUR['꿀꺽'] + 2.4 and state != 'early'):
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
        for name, win in (('깜빡임', '_blink'), ('둘러보기', '_look')):                 # small life while waiting
            a, b = getattr(self, win)
            if a <= now < b:
                return name
            if now >= b:
                gap = self._rng.uniform(3.0, 6.0) if name == '깜빡임' else self._rng.uniform(12.0, 20.0)
                setattr(self, win, (now + gap, now + gap + DUR[name]))
        return '대기'

    def _duration(self, name):
        if name in CHEW:
            return 2.0 * self._chew_s                       # 24 poses = two chews
        return DUR.get(name, LOOP_S)

    # ------------------------------------------------ drawing helpers
    def _pil_font(self, px):
        """The font file is opened once per size (opening the variable font takes ~0.1 s)."""
        key = ('font', px)
        if key not in self._font:
            from PIL import ImageFont
            font = None
            for f in FONT_FILES:
                try:
                    font = ImageFont.truetype(f, px)
                    if f.endswith('-VF.ttf'):
                        try:
                            font.set_variation_by_name('Bold')
                        except Exception:
                            font.set_variation_by_axes([700])
                    break
                except Exception:
                    font = None
            self._font[key] = font or ImageFont.load_default()
        return self._font[key]

    def _text_mask(self, text, px):
        key = (text, px)
        if key not in self._font:
            from PIL import Image, ImageDraw
            font = self._pil_font(px)
            im = Image.new('L', (int(px * (len(text) + 2)), int(px * 2.2)), 0)
            ImageDraw.Draw(im).text((px // 2, px // 3), text, fill=255, font=font)
            m = np.array(im); ys, xs = np.where(m > 0)
            self._font[key] = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1] if len(xs) else np.zeros((1, 1), np.uint8)
        return self._font[key]

    def _counter(self, shapes, count, target, now):
        """Replace the designer's sample counter ('5/8', five dark grains) by the live one, keeping its shapes and places."""
        dots, txt, rest = {}, [], []
        for s in shapes:
            if s.tag == 'dot':
                if s.idx not in dots or s.alpha > dots[s.idx].alpha:
                    dots[s.idx] = s
            elif s.tag == 'count':
                txt.append(s)
            else:
                rest.append(s)
        if not dots:
            return rest + txt, None
        vis = max(s.alpha for s in dots.values())
        tmpl = [dots[i] for i in sorted(dots)]
        n0 = len(tmpl)
        cen = [np.concatenate(s.cont).mean(0) for s in tmpl]
        pitch0 = (cen[-1][0] - cen[0][0]) / max(1, n0 - 1)
        ink = next((s.bgr for s in tmpl if s.kind == 'f'), (33, 35, 43)); line = next((s.bgr for s in tmpl if s.kind == 's'), (110, 125, 140))
        target = max(1, int(target)); count = max(0, int(count))
        pitch = pitch0 if target <= n0 else (cen[-1][0] - cen[0][0]) / (target - 1)
        size = min(1.0, pitch / (pitch0 * 0.55))
        x0 = cen[0][0] + (pitch0 * (n0 - target) / 2 if target < n0 else 0.0)
        out = []
        for i in range(target):
            t = tmpl[i % n0]; c = cen[i % n0]; filled = i < count
            k = size
            if filled and i == self._pop[0] - 1:
                k *= 1.0 + 0.45 * (1 - _smooth((now - self._pop[1]) / 0.30))
            move = lambda cc: [(q - c) * k + (x0 + pitch * i, c[1]) for q in cc]
            if filled:
                src = t.cont if t.kind == 'f' else (t.inner or t.cont)
                n = kv.Shape(f'dot{i}', 'f', move(src), (ink[2], ink[1], ink[0], vis), False)
                if t.kind != 'f' and not t.inner:
                    n.mode = 'each'
            elif t.kind == 's':
                n = kv.clone(t, move(t.cont), vis); n.bgr = line
            else:
                n = kv.Shape(f'dot{i}', 'line', move(t.cont), (line[2], line[1], line[0], vis), False)
            out.append(n)
        label = None
        if txt and self.show_number:
            bb = np.concatenate([c for s in txt for c in s.cont])
            right0 = cen[-1][0] + (np.concatenate(tmpl[-1].cont)[:, 0].max() - cen[-1][0])
            right = x0 + pitch * (target - 1) + (right0 - cen[-1][0]) * size
            label = (f'{min(count, 999)}/{target}', bb[:, 0].min() + (right - right0), bb[:, 1].min(), bb[:, 1].max(), txt[0].bgr, max(s.alpha for s in txt))
        return rest + out, label

    def _paint(self, shapes, label):
        ss, W, H = self.ss, self.W, self.H
        bg = shapes[0] if shapes and shapes[0].key.endswith('배경|f#1') else None
        bgc = bg.bgr if bg is not None else (255, 230, 207)
        top = max(0, int(self.oy - 0.15 * self.fh * self.scale))      # rows above this are plain background: not supersampled
        Hr = H - top
        if getattr(self, '_big', None) is None or self._big.shape[:2] != (Hr * ss, W * ss):
            self._big = np.empty((Hr * ss, W * ss, 3), np.uint8); self._out = np.empty((H, W, 3), np.uint8)
        big, out = self._big, self._out
        cv2.rectangle(big, (0, 0), (W * ss, Hr * ss), bgc, -1)
        sc, ox, oy = self.scale * ss, self.ox * ss, (self.oy - top) * ss
        k = 1 << kv.SHIFT
        run = []
        for s in shapes:
            if s is bg:
                continue
            if s.kind == 'line':
                if run:
                    kv.draw(big, run, sc, ox, oy, lt=cv2.LINE_8); run = []
                th = max(1, int(round(1.6 * sc)))
                cv2.polylines(big, [np.round((c * sc + (ox, oy)) * k).astype(np.int32) for c in s.cont], True, s.bgr, th, cv2.LINE_8, kv.SHIFT)
            else:
                run.append(s)
        if run:
            kv.draw(big, run, sc, ox, oy, lt=cv2.LINE_8)
        for label in (label if isinstance(label, list) else ([label] if label else [])):
            text, left, t_top, bottom, bgr, alpha = label[:6]
            px = self._label_px(bottom - t_top, sc)
            m = self._text_mask(text, px)
            x = int(round(left * sc + ox)) - (m.shape[1] // 2 if len(label) > 6 else 0); y = int(round(bottom * sc + oy)) - m.shape[0]
            x0, y0 = max(0, x), max(0, y); x1, y1 = min(W * ss, x + m.shape[1]), min(Hr * ss, y + m.shape[0])
            if x1 > x0 and y1 > y0:
                a = (m[y0 - y:y1 - y, x0 - x:x1 - x].astype(np.float32) * (alpha / 255.0))[..., None]
                roi = big[y0:y1, x0:x1]
                roi[:] = (roi * (1 - a) + np.array(bgr, np.float32) * a + 0.5).astype(np.uint8)
        if top:
            cv2.rectangle(out, (0, 0), (W, top), bgc, -1)
        if ss > 1:
            cv2.resize(big, (W, Hr), dst=out[top:], interpolation=cv2.INTER_AREA)
        else:
            out[top:] = big
        return out

    def _label_px(self, digit_h_units, sc):
        """Font size in pixels so that the text is as tall as the designer's '5/8' (measured once)."""
        key = ('ratio',)
        if key not in self._font:
            m = self._text_mask('5/8', 200)
            self._font[key] = 200.0 / m.shape[0]
        return max(6, int(round(digit_h_units * sc * self._font[key])))

    # ------------------------------------------------ frame
    def render(self, state: str, progress: float, count: int, target: int, mouth_open: float, face_visible: bool, t: float, cue: str = None) -> np.ndarray:
        now = time.time()
        dt = min(0.2, max(0.0, now - self._last)); self._last = now
        want = self._want(state, mouth_open, face_visible, now, cue)
        if want not in self.names:
            want = '대기'
        urgent = want in ('숟가락 입 안으로', '꿀꺽', '물 마시는 중') or (self._forced[0] == want and now < self._forced[1])
        shown = now - self._since
        need = MIN_BEFORE_EVENT_S if urgent else (MIN_SHOW_WORDS_S if self._has_words(self.situation) else MIN_SHOW_S)
        if self.situation in ONCE and not urgent:
            need = max(MIN_BEFORE_EVENT_S, DUR.get(self.situation, need))
        if self._forced[0] == want and now < self._forced[1]:
            need = 0.0                                      # caregiver button: at once
        if want != self.situation and shown >= need:
            self._out_label, self._out_name = (self._cur_label, self.situation) if self.situation in DERIVED else (None, None)
            self.situation, self._since = want, now
            self._restart(now)
        name = self.situation
        _, _, frames = self._state(name)
        n = len(frames)
        if name not in self._wrap:
            self._wrap[name] = kv.travel(frames[-1], frames[0])
        hold = name in ONCE or self._wrap[name] > WRAP_HOLD
        self._phase += dt * n / self._duration(name) * self.speed
        if self._chew_lock and name in CHEW and n >= 4:           # a chew was just counted: pull the loop toward the start of a chew pose (soft, no jump)
            half = n / 2.0; r = self._phase % half
            self._phase += 0.35 * ((half - r) if r > half / 2 else -r)
        self._chew_lock = False
        if hold:
            if self._phase >= n - 1.0:
                self._phase = n - 1.0
                self._held = self._held or now
                if name not in ONCE and now - self._held > HOLD_S:      # still the same situation: ease back to the first pose and play again
                    self._restart(now)
        else:
            self._phase %= n
        i = int(self._phase); f = self._phase - i
        shapes = kv.blend(frames[i], frames[(i + 1) % n], f, WRAP_JUMP if i == n - 1 else POSE_JUMP) if f > 0.001 and i + 1 < n + (0 if hold else 1) else frames[i]
        if self._snap is not None:
            e = _smooth((now - self._tr_t0) / self._tr_s)
            if e >= 1.0:
                self._snap = None
            else:
                # a sentence comes first, on the plain background, and the face follows (user, 2026-11-18: 'the words and the face pop up at once')
                words = [x for x in shapes if x.tag is None and not x.key.startswith('그림/')]
                if words:
                    ids = {id(x) for x in words}; rest = [x for x in shapes if id(x) not in ids]
                    old = {x.key for x in self._snap}; wa = _smooth((e - 0.22) / 0.33)
                    shapes = kv.blend(self._snap, rest, e, SWITCH_JUMP, seq=True) + [x if x.key in old else kv.clone(x, alpha=x.alpha * wa) for x in words]
                else:
                    shapes = kv.blend(self._snap, shapes, e, SWITCH_JUMP, seq=True)
        self._shapes = shapes
        shapes, label = self._counter(shapes, count, target, now)
        labels = [label] if label else []
        if self.bob:
            x = (now - self._chew_t) / max(0.25, min(0.55, 0.6 * self._chew_s))
            dy = self.fh * (CHEW_DIP * (math.sin(math.pi * x) if 0.0 < x < 1.0 else 0.0) + BREATH * 0.5 * (1 - math.cos(2 * math.pi * now / BREATH_S)))
            if dy > 1e-3:
                shapes = [kv.clone(x_, [c + (0.0, dy) for c in x_.cont], x_.alpha) if (x_.key.startswith('그림/') and not x_.key.endswith('배경|f#1') and x_.kind != 'line') else x_ for x_ in shapes]
        if name in DERIVED:                                  # take the original sentence out, set the new one in its place
            wk = self._word_keys(name)
            words = [s for s in shapes if s.key in wk]
            if words:
                ref = [s for s in frames[0] if s.key in wk]; bb = np.concatenate([c for s in ref for c in s.cont]); ids = {id(s) for s in words}
                shapes = [s for s in shapes if id(s) not in ids]
                self._cur_label = (DERIVED[name][1], float(bb[:, 0].mean()), float(bb[:, 1].min()), float(bb[:, 1].max()), ref[0].bgr, max(s.alpha for s in words), 'c')
                labels.append(self._cur_label)
        elif self._out_label is not None:                    # leaving such a situation: its sentence fades with the old drawing
            if self._snap is None:
                self._out_label = None
            else:
                wk = self._word_keys(self._out_name); ids = {id(s) for s in shapes if s.key in wk}; shapes = [s for s in shapes if id(s) not in ids]
                u = min(1.0, _smooth((now - self._tr_t0) / self._tr_s) / 0.55); L = self._out_label
                labels.append(L[:5] + (L[5] * (1.0 - u * u * (3 - 2 * u)),) + L[6:])
        return self._paint(shapes, labels)

    def _word_keys(self, name):
        if name not in self._wkeys:
            self._wkeys[name] = {s.key for fr in self._state(name)[2] for s in fr if s.tag is None and not s.key.startswith('그림/')}
        return self._wkeys[name]

    def _has_words(self, name):
        """Does this situation carry a sentence (text glyph layers named after the sentence)?"""
        if name not in self._words:
            frames = self._state(name)[2] if name in self.names else []
            self._words[name] = any(s.tag is None and not s.key.startswith('그림/') for fr in frames for s in fr)   # sentence layers sit outside the drawing group
        return self._words[name]

    def _restart(self, now):
        """Start the current situation from its first pose, moving there from whatever is on screen now."""
        self._snap, self._tr_t0, self._phase, self._held = self._shapes, now, 0.0, None
        first = self._state(self.situation)[2][0]
        far = kv.travel(self._snap, first) if self._snap else 0.0
        self._tr_s = min(TRANSITION_MAX_S, TRANSITION_S + TRANSITION_PER_UNIT * far)

    @property
    def _clip(self):                                        # name used by the preview/test scripts
        return self.situation
