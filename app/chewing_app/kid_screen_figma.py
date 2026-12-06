"""
User-facing screen drawn with the Figma animation frames (assets/figma/<draft>/<상황>/01..24.png, 12 fps, 2 s per clip).

Same interface as kid_screen.KidScreen (+ an optional `cue`), so workers.kid_screen_proc can use either.

Which situation is shown, highest priority first:
    숟가락 입 안으로 (intake event)  >  칭찬  >  얼굴 놓침  >  cue from MealSession (식사 시작/끝, 다음 한 입 *, 우물쭈물, 입 다물고, 졸림, 물 *)
    >  천천히  >  잘 씹는 중 / 아직이에요  >  입 조금 벌림 / 아~ 따라 하기  >  대기 (+ 깜빡임, 둘러보기)
Not wired (no reliable signal yet; plan 09 G2-G6): 숟가락 다가옴, 식판 보기, 한 입이 커요, 단단한 음식, 꼭꼭, 씹기 왼쪽/오른쪽/양쪽,
    반대쪽으로, 꿀꺽, 입 안 확인, 조금 남았어요, 멈춰, 걱정, 화남, 선생님 불러요.

'삼켜도 돼요' is OFF by default: a swallow cue driven by a chew count that can be wrong is a safety decision, not a display one.
Frames are kept as PNG bytes and decoded when shown (a decoded clip is ~55 MB; 22 clips would not fit comfortably).
"""
from __future__ import annotations

import json
import time
from pathlib import Path

import cv2
import numpy as np

from textdraw import put_text

HERE = Path(__file__).resolve().parent
FIGMA_DIR = HERE / 'assets' / 'figma'
FPS = 12.0
CLIP_S = 2.0

BASE = ['대기', '깜빡임', '둘러보기', '얼굴 놓침', '입 조금 벌림', '아~ 따라 하기', '숟가락 입 안으로', '잘 씹는 중', '천천히', '아직이에요', '칭찬', '삼켜도 돼요']
CUES = ['식사 시작', '식사 끝', '다음 한 입 기다림', '다음 한 입 거의', '한 입 먹어요', '우물쭈물', '입 다물고', '졸림', '물 한 모금', '물 마시는 중']
WIRED = BASE + CUES
TEXT = {'more': '꼭꼭 씹어요', 'slow': '천천히 씹어요', 'ok': '잘하고 있어요', 'great': '아주 잘했어요', 'early': '다음엔 조금 더 씹어요',
        'idle': '맛있게 먹어요', 'noface': '얼굴이 안 보여요'}
CUE_TEXT = {'식사 시작': '맛있게 먹어요', '식사 끝': '다 먹었어요', '다음 한 입 기다림': '조금 기다려요', '다음 한 입 거의': '거의 됐어요',
            '한 입 먹어요': '한 입 먹어요', '우물쭈물': '씹어 볼까요?', '입 다물고': '입 다물고 씹어요', '졸림': '일어나요', '물 한 모금': '물 한 모금 마셔요',
            '물 마시는 중': '물 마시는 중', '아직이에요': '아직이에요, 더 씹어요'}
BAR = {'more': (110, 120, 235), 'slow': (90, 200, 235), 'ok': (120, 200, 90), 'great': (110, 195, 235), 'early': (110, 120, 235),
       'idle': (215, 200, 170), 'noface': (190, 190, 190)}

# The '잘 씹는 중' art has a row of chew dots and a fixed "5/8"-style number drawn in. The real count differs, so that strip is painted
# over and redrawn from the live count/target. Strip position as a fraction of the frame (x0, x1, y0, y1), per draft.
COUNT_STRIP = {'draft2': (0.20, 0.995, 0.79, 0.97), 'draft4': (0.19, 0.858, 0.79, 0.955)}
COUNT_CLIPS = ('잘 씹는 중',)


def available(draft: str) -> bool:
    return (FIGMA_DIR / draft / '대기' / '01.png').exists()


def _once_table() -> dict:
    """상황 -> True if Figma marks it '(한 번)' (play once, then hold the last frame), False for '(반복)'."""
    p = FIGMA_DIR / 'frames_index.json'
    if not p.exists():
        return {}
    return {f['state']: '(한 번)' in (f.get('label') or '') for f in json.loads(p.read_text(encoding='utf-8'))}


class FigmaKidScreen:
    def __init__(self, width: int = 1280, height: int = 800, draft: str = 'draft4', show_number: bool = False, swallow_prompt: bool = False,
                 band: bool = True):
        self.W, self.H = width, height
        self.show_number, self.swallow_prompt, self.band = show_number, swallow_prompt, band
        self.band_h = int(height * 0.12) if band else 0
        self.view_h = height - self.band_h
        self.once = _once_table()
        self.clips, self.missing = {}, []
        for name in WIRED:
            files = sorted((FIGMA_DIR / draft / name).glob('*.png'))
            if files:
                self.clips[name] = [f.read_bytes() for f in files]
            else:
                self.missing.append(name)
        if '대기' not in self.clips:
            raise FileNotFoundError(f'Figma frames not found under {FIGMA_DIR / draft} (need at least 대기/01.png ...)')
        self._cache_key, self._cache_img = None, None
        self.strip = None
        first = self._decode('대기', 0)
        self.fh, self.fw = first.shape[:2]
        self.bgc = tuple(int(v) for v in np.median(first[:6, :].reshape(-1, 3), axis=0))
        self.strip = None
        key = draft.split('_')[0]
        if key in COUNT_STRIP and COUNT_CLIPS[0] in self.clips:
            self._find_strip(COUNT_CLIPS[0], COUNT_STRIP[key])
        self.timing = self._load_timing()
        self.speed = 1.0                                     # live multiplier ([ and ] keys in the user window)
        self._clip, self._once, self._phase = '대기', False, 0.0
        self._clip_since = self._last_now = time.time()
        self._prev_img = self._cur_img = None
        self._fade_t0 = 0.0
        self._chew_iv = []                                   # last few intervals between detected chews [s]
        self._cache2_key, self._cache2_img = None, None
        self._chew_t = self._intake_t = self._swallow_t = -10.0
        self._chews = 0
        self._bar = np.array(BAR['idle'], np.float32)
        self._next_blink = time.time() + 5.0
        self._next_look = time.time() + 19.0

    # ------------------------------------------------ frames
    def _decode(self, name, k):
        if self._cache_key == (name, k):
            return self._cache_img
        img = cv2.imdecode(np.frombuffer(self.clips[name][k], np.uint8), cv2.IMREAD_COLOR)
        h, w = img.shape[:2]
        s = min(self.W / w, self.view_h / h)
        img = cv2.resize(img, (max(1, int(w * s)), max(1, int(h * s))), interpolation=cv2.INTER_CUBIC if s > 1 else cv2.INTER_AREA)
        if self.strip is not None and name in COUNT_CLIPS:
            s_ = self.strip
            img[s_['y0']:s_['y1'], s_['x0']:s_['x1']] = s_['bg']
        self._cache_key, self._cache_img = (name, k), img
        return img

    def _decode2(self, name, k):
        """Second cache slot, for the neighbour frame used in blending."""
        if self._cache2_key == (name, k):
            return self._cache2_img
        keep = (self._cache_key, self._cache_img)
        self._cache_key = None
        img = self._decode(name, k)
        self._cache2_key, self._cache2_img = (name, k), img
        self._cache_key, self._cache_img = keep
        return img

    def _find_strip(self, name, frac):
        fr0 = self._decode(name, 0)
        h, w = fr0.shape[:2]
        x0, x1, y0, y1 = int(frac[0] * w), int(frac[1] * w), int(frac[2] * h), int(frac[3] * h)
        region = fr0[y0:y1, x0:x1].reshape(-1, 3).astype(np.int32)
        bg = np.median(fr0[max(0, y0 - 6):y0 - 2, x0:x1].reshape(-1, 3), axis=0)              # face colour just above the strip
        dark = region[np.argmin(region.sum(1))]                                                # the art's own ink colour
        self.strip = dict(x0=x0, x1=x1, y0=y0, y1=y1, ink=tuple(int(v) for v in dark), bg=tuple(int(v) for v in bg))
        self._cache_key = None                                                                 # re-decode with the strip painted over

    def _draw_count(self, img, ox, oy, count, target):
        s = self.strip
        cy = oy + (s['y0'] + s['y1']) // 2
        hh = s['y1'] - s['y0']
        target = max(1, int(target)); count = max(0, int(count))
        tx = ox + s['x1'] - int(hh * 2.2)                                                      # number at the right end of the strip
        if target <= 12:
            span = (tx - int(hh * 0.4)) - (ox + s['x0'])
            step = span / target
            ry, rx = int(hh * 0.30), int(hh * 0.19)
            for i in range(target):
                cx = int(ox + s['x0'] + step * (i + 0.5))
                cv2.ellipse(img, (cx, cy), (rx, ry), 12, 0, 360, s['ink'], -1 if i < min(count, target) else max(1, hh // 22), cv2.LINE_AA)
        put_text(img, f'{count}/{target}', (tx, cy - int(hh * 0.36)), size=int(hh * 0.62), color_bgr=s['ink'], bold=True, anchor='lt')

    # ------------------------------------------------ events from the pipeline
    def on_chew(self):
        now = time.time()
        if 0.25 < now - self._chew_t < 2.0:
            self._chew_iv = (self._chew_iv + [now - self._chew_t])[-4:]
        self._chew_t = now
        self._chews += 1

    def on_intake(self, side_dish: bool = False):
        self._intake_t = time.time()
        self._chews = 0
        self._chew_iv = []

    def on_swallow(self):
        self._swallow_t = time.time()

    # ------------------------------------------------ timing (assets/figma/timing.json)
    def _load_timing(self):
        t = dict(speed=1.0, default_loop_s=4.0, default_once_s=3.2, min_dwell_s=2.0, fade_s=0.35, blend_frames=True, chew_sync=True,
                 chews_per_clip=2, chew_sync_min_s=1.6, chew_sync_max_s=6.0, chew_pause_after_s=1.6, clips={})
        p = FIGMA_DIR / 'timing.json'
        if p.exists():
            try:
                t.update({k: v for k, v in json.loads(p.read_text(encoding='utf-8')).items() if not k.startswith('_')})
            except Exception as e:
                print('[kid] timing.json ignored:', e)
        return t

    def _duration(self, name, once, now):
        """Seconds for one pass of the clip, or None while it should stand still (chewing clip, nobody chewing)."""
        T = self.timing
        if T['chew_sync'] and name in COUNT_CLIPS:
            if now - self._chew_t > T['chew_pause_after_s']:
                return None
            iv = sorted(self._chew_iv)
            if iv:                                                          # the art shows chews_per_clip chews per pass
                d = T['chews_per_clip'] * iv[len(iv) // 2]
                return float(min(T['chew_sync_max_s'], max(T['chew_sync_min_s'], d)))
        d = T['clips'].get(name, T['default_once_s'] if once else T['default_loop_s'])
        return float(d) / max(0.2, self.speed * T['speed'])

    # ------------------------------------------------ which clip
    def _want(self, state, mouth_open, face_visible, now, cue):
        """-> (clip name, play once?)"""
        if now - self._intake_t < self._duration('숟가락 입 안으로', True, now):
            return '숟가락 입 안으로', True
        if state == 'great' or (now - self._swallow_t < self._duration('칭찬', True, now) and state != 'early'):
            return '칭찬', True
        if not face_visible or state == 'noface':
            return '얼굴 놓침', False
        if cue and cue in self.clips:
            return cue, self.once.get(cue, False)
        if state == 'slow':
            return '천천히', False
        if state == 'ok':
            return ('삼켜도 돼요', True) if self.swallow_prompt else ('잘 씹는 중', False)
        if state == 'more':
            if now - self._chew_t > 3.0 and now - self._intake_t > 5.0:       # has food, stopped chewing before the target
                return '아직이에요', False
            return '잘 씹는 중', False
        if mouth_open > 0.40:                                                 # idle / early: mirror the mouth, otherwise wait
            return '아~ 따라 하기', False
        if mouth_open > 0.12:
            return '입 조금 벌림', False
        if now > self._next_look:
            self._next_look = now + 19.0
            return '둘러보기', True
        if now > self._next_blink:
            self._next_blink = now + 6.0
            return '깜빡임', True
        return '대기', False

    URGENT = ('숟가락 입 안으로', '칭찬', '얼굴 놓침')

    def _frame(self, state, mouth_open, face_visible, now, cue):
        T = self.timing
        name, once = self._want(state, mouth_open, face_visible, now, cue)
        if name not in self.clips:
            name, once = '대기', False
        if name != self._clip:
            running_once = self._once and self._phase < 1.0
            dwell_ok = now - self._clip_since >= T['min_dwell_s'] / max(0.2, self.speed * T['speed'])
            chew_now = name in COUNT_CLIPS and now - self._chew_t < 0.6           # a real chew just happened: show chewing at once
            if name in self.URGENT or chew_now or self._clip in ('깜빡임', '둘러보기') or (not running_once and dwell_ok):
                self._prev_img, self._fade_t0 = self._cur_img, now            # cross-fade from what is on screen
                self._clip, self._once, self._phase, self._clip_since = name, once, 0.0, now
        dt = min(0.25, max(0.0, now - self._last_now)); self._last_now = now
        dur = self._duration(self._clip, self._once, now)
        if dur:
            self._phase += dt / dur
        n = len(self.clips[self._clip])
        if self._once:
            self._phase = min(self._phase, 1.0)
            pos = self._phase * (n - 1)
        else:
            self._phase %= 1.0
            pos = self._phase * n
        k0 = int(pos) % n
        img = self._decode(self._clip, k0)
        frac = pos - int(pos)
        if T['blend_frames'] and frac > 0.02 and (dur is None or dur > 2.4):   # slow playback: blend neighbours so it does not stutter
            k1 = min(k0 + 1, n - 1) if self._once else (k0 + 1) % n
            if k1 != k0:
                img = cv2.addWeighted(img, 1.0 - frac, self._decode2(self._clip, k1), frac, 0)
        if self._prev_img is not None:
            a = (now - self._fade_t0) / max(1e-3, T['fade_s'])
            if a < 1.0 and self._prev_img.shape == img.shape:
                img = cv2.addWeighted(self._prev_img, 1.0 - a, img, a, 0)
            else:
                self._prev_img = None
        self._cur_img = img
        return img
    # ------------------------------------------------ render
    def render(self, state: str, progress: float, count: int, target: int, mouth_open: float, face_visible: bool, t: float,
               cue: str = None) -> np.ndarray:
        now = time.time()
        if not face_visible and state == 'idle':
            state = 'noface'
        img = np.empty((self.H, self.W, 3), np.uint8)
        img[:] = self.bgc
        fr = self._frame(state, mouth_open, face_visible, now, cue)
        fh, fw = fr.shape[:2]
        x0, y0 = (self.W - fw) // 2, (self.view_h - fh) // 2
        img[y0:y0 + fh, x0:x0 + fw] = fr
        if self.strip is not None and self._clip in COUNT_CLIPS:
            self._draw_count(img, x0, y0, count, target)
        if self.band:
            self._bar += (np.array(BAR.get(state, BAR['idle']), np.float32) - self._bar) * 0.08
            yb = self.view_h
            cv2.rectangle(img, (0, yb), (self.W, self.H), tuple(int(v) for v in self._bar.astype(np.uint8)), -1)
            bx0, bx1, by = 40, self.W - 40, yb + 8
            cv2.rectangle(img, (bx0, by), (bx1, by + 8), (255, 255, 255), -1, cv2.LINE_AA)
            if progress > 0:
                cv2.rectangle(img, (bx0, by), (bx0 + int((bx1 - bx0) * progress), by + 8), (90, 200, 110) if state in ('ok', 'great') else (70, 70, 70), -1, cv2.LINE_AA)
            text = CUE_TEXT.get(self._clip) or TEXT.get(state, TEXT['idle'])
            if state == 'ok' and self.swallow_prompt:
                text = '꿀꺽 해도 돼요'
            put_text(img, text, (self.W // 2, by + 14), size=int(self.band_h * 0.52), color_bgr=(255, 255, 255), bold=True, anchor='ct')
        if self.show_number and state in ('more', 'slow', 'ok'):
            put_text(img, f'{count}', (self.W - 30, 12), size=int(self.H * 0.09), color_bgr=(90, 90, 90), bold=True, anchor='rt')
        return img
