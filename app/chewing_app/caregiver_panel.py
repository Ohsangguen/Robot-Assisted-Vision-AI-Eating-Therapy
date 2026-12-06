"""
Caregiver buttons: a small window of large buttons (mouse or touch).  One press shows a situation on the subject's screen for a
few seconds and speaks its sentence, or starts / ends the meal, or switches the automatic guidance on and off.

    panel = CaregiverPanel(); ...; for b in panel.poll(): ...; panel.show(t, guidance_on, meal_phase)

Every press is returned as a Button (kind: 'call' | 'meal_start' | 'meal_end' | 'guidance' | 'clear').
These are for the situations the camera cannot judge by itself yet (bite too large, chewing on one side, check the mouth, stop).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Optional

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

WINDOW = 'Caregiver'
FONT = r'C:\Windows\Fonts\malgunbd.ttf'


@dataclass(frozen=True)
class Button:
    label: str
    kind: str = 'call'
    situation: Optional[str] = None       # name of the subject-screen situation (assets/figma_vec/<draft>/<name>.json)
    seconds: float = 4.0
    say: Optional[str] = None
    color: tuple = (245, 238, 225)        # BGR


WARN, GOOD, CTRL = (205, 215, 250), (205, 240, 215), (235, 235, 235)
BUTTONS = [
    Button('식사 시작', 'meal_start', '식사 시작', 3.0, '맛있게 먹어요', CTRL), Button('식사 끝', 'meal_end', '식사 끝', 4.0, '다 먹었어요', CTRL),
    Button('안내 켜기/끄기', 'guidance', color=CTRL), Button('해제', 'clear', color=CTRL),
    Button('멈춰', 'call', '멈춰', 4.0, '잠깐 멈춰요', WARN), Button('천천히', 'call', '천천히', 4.0, '천천히 먹어요', WARN),
    Button('한 입이 커요', 'call', '한 입이 커요', 4.0, '조금만 떠요', WARN), Button('아직이에요', 'call', '아직이에요', 4.0, '아직이에요. 더 씹어요', WARN),
    Button('꼭꼭', 'call', '꼭꼭', 4.0, '꼭꼭 씹어요'), Button('반대쪽으로', 'call', '반대쪽으로', 4.0, '반대쪽으로도 씹어요'),
    Button('입 다물고', 'call', '입 다물고', 4.0, '입 다물고 씹어요'), Button('입 안 확인', 'call', '입 안 확인', 5.0, '아 해 보세요'),
    Button('물 한 모금', 'call', '물 한 모금', 4.0, '물 한 모금 마셔요'), Button('삼켜도 돼요', 'call', '삼켜도 돼요', 3.0, '꿀꺽 삼켜요'),
    Button('조금 남았어요', 'call', '조금 남았어요', 3.0, '조금 남았어요'), Button('칭찬', 'call', '칭찬', 3.0, '잘했어요', GOOD),
]
COLS, BW, BH, PAD, HEAD = 4, 210, 84, 8, 34


class CaregiverPanel:
    def __init__(self, buttons=BUTTONS, window: bool = True):
        self.buttons = list(buttons)
        rows = (len(self.buttons) + COLS - 1) // COLS
        self.W, self.H = COLS * BW + (COLS + 1) * PAD, HEAD + rows * BH + (rows + 1) * PAD
        self._font = ImageFont.truetype(FONT, 24); self._small = ImageFont.truetype(FONT, 16)
        self._pressed = []
        self._active = (None, -1.0)           # (button index, until t)
        self._flash = (None, -1.0)
        self._t = 0.0
        self._key = None
        self._img = None
        self.window = window
        if window:
            cv2.namedWindow(WINDOW, cv2.WINDOW_AUTOSIZE)
            cv2.setMouseCallback(WINDOW, self._mouse)

    def rect(self, i):
        r, c = divmod(i, COLS)
        x, y = PAD + c * (BW + PAD), HEAD + PAD + r * (BH + PAD)
        return x, y, x + BW, y + BH

    def _mouse(self, event, x, y, flags, param):
        if event == cv2.EVENT_LBUTTONDOWN:
            self.press_at(x, y)

    def press_at(self, x, y):
        for i in range(len(self.buttons)):
            x0, y0, x1, y1 = self.rect(i)
            if x0 <= x < x1 and y0 <= y < y1:
                self.press(i)
                return True
        return False

    def press(self, i):
        b = self.buttons[i]
        self._pressed.append(b)
        self._flash = (i, self._t + 0.25)
        if b.kind in ('call', 'meal_start', 'meal_end') and b.situation:
            self._active = (i, self._t + b.seconds)
        elif b.kind == 'clear':
            self._active = (None, -1.0)

    def poll(self):
        out, self._pressed = self._pressed, []
        return out

    def render(self, t: float, guidance_on: bool, meal_phase: str):
        self._t = t
        act = self._active[0] if t < self._active[1] else None
        key = (act, self._flash[0] if t < self._flash[1] else None, guidance_on, meal_phase)
        if key == self._key and self._img is not None:
            return self._img
        im = Image.new('RGB', (self.W, self.H), (40, 40, 40)); d = ImageDraw.Draw(im)
        phase = {'pre': '식사 전', 'ready': '준비', 'eating': '식사 중', 'done': '식사 끝'}.get(meal_phase, meal_phase)
        d.text((PAD + 2, 7), f'보호자 버튼     식사: {phase}     자동 안내: {"켜짐" if guidance_on else "꺼짐"}', fill=(255, 255, 255), font=self._small)
        for i, b in enumerate(self.buttons):
            x0, y0, x1, y1 = self.rect(i)
            col = b.color[::-1]
            if i == key[1]:
                col = (255, 255, 255)
            d.rounded_rectangle((x0, y0, x1, y1), 12, fill=col, outline=(230, 120, 30) if i == act else (90, 90, 90), width=6 if i == act else 1)
            w = d.textlength(b.label, font=self._font)
            d.text((x0 + (BW - w) / 2, y0 + (BH - 30) / 2), b.label, fill=(30, 30, 30), font=self._font)
        self._img, self._key = np.array(im)[..., ::-1].copy(), key
        return self._img

    def show(self, t: float, guidance_on: bool, meal_phase: str):
        img = self.render(t, guidance_on, meal_phase)
        if self.window:
            cv2.imshow(WINDOW, img)
