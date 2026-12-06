"""Korean text on OpenCV images (cv2.putText has no Hangul). Rendered with PIL and cached per (text, size, color)."""
from __future__ import annotations

from functools import lru_cache

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

_FONT_CACHE = {}


FACES = {'label': ('Pretendard-Medium.otf', 'Pretendard-SemiBold.otf'), 'num': ('bahnschrift.ttf', 'bahnschrift.ttf')}   # face -> (regular, bold) file; missing -> Malgun Gothic
FONT_DIRS = ('C:/Windows/Fonts/', __import__('os').path.expandvars('%LOCALAPPDATA%/Microsoft/Windows/Fonts/'))


def font(size: int, bold: bool = False, face: str = None):
    key = (size, bold, face)
    if key not in _FONT_CACHE:
        f = None
        for name in ([FACES[face][1 if bold else 0]] if face in FACES else []) + ['malgunbd.ttf' if bold else 'malgun.ttf']:
            for d in FONT_DIRS:
                try:
                    f = ImageFont.truetype(d + name, size)
                    if name == 'bahnschrift.ttf':            # variable font: pick the weight by name
                        try:
                            f.set_variation_by_name('SemiBold' if bold else 'Regular')
                        except Exception:
                            pass
                    break
                except OSError:
                    f = None
            if f is not None:
                break
        _FONT_CACHE[key] = f or ImageFont.load_default()
    return _FONT_CACHE[key]


@lru_cache(maxsize=512)
def _sprite(text: str, size: int, bold: bool, color_rgb, face=None):
    f = font(size, bold, face)
    x0, y0, x1, y1 = f.getbbox(text)
    w, h = max(1, x1 - x0 + 4), max(1, y1 - y0 + 4)
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((2 - x0, 2 - y0), text, font=f, fill=color_rgb + (255,))
    return np.asarray(im)


def put_text(img: np.ndarray, text: str, xy, size: int = 24, color_bgr=(255, 255, 255), bold: bool = False, anchor: str = 'lt', face: str = None):
    """Alpha-blend a cached text sprite onto a BGR image. anchor: 'lt' left-top, 'ct' centre-top, 'rt' right-top."""
    if not text:
        return
    rgb = (int(color_bgr[2]), int(color_bgr[1]), int(color_bgr[0]))
    sp = _sprite(text, size, bold, rgb, face)
    h, w = sp.shape[:2]
    x, y = int(xy[0]), int(xy[1])
    if anchor == 'ct':
        x -= w // 2
    elif anchor == 'rt':
        x -= w
    H, W = img.shape[:2]
    x0, y0 = max(0, x), max(0, y)
    x1, y1 = min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0:
        return
    sub = sp[y0 - y:y1 - y, x0 - x:x1 - x]
    a = sub[:, :, 3:4].astype(np.float32) / 255.0
    bgr = sub[:, :, :3][:, :, ::-1].astype(np.float32)
    roi = img[y0:y1, x0:x1].astype(np.float32)
    img[y0:y1, x0:x1] = (roi * (1 - a) + bgr * a).astype(np.uint8)


def text_width(text: str, size: int, bold: bool = False, face: str = None) -> int:
    f = font(size, bold, face)
    x0, _, x1, _ = f.getbbox(text)
    return x1 - x0
