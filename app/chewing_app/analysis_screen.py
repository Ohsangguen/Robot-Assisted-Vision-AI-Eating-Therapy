"""
Researcher / developer screen: camera + landmarks + metrics panel.
Left: video with 478 landmarks, key points, mouth-opening line, face box, (optional) detection boxes.
Right: VMO detector metrics (original Chewing Analyzer), PINN block (bite / target / F̂ / food), opening+F̂ plot.
"""
from __future__ import annotations

import cv2
import numpy as np

from config import (CHIN_TIP, NOSE_TOP, RIGHT_EYE_OUTER, LEFT_EYE_OUTER, MOUTH_INNER_TOP, MOUTH_INNER_BOTTOM,
                    MOUTH_OUTER_LEFT, MOUTH_OUTER_RIGHT, JAW_LEFT, JAW_RIGHT)
from textdraw import put_text

PANEL_W = 440
C_BG = (24, 24, 28); C_TXT = (230, 230, 230); C_DIM = (160, 160, 160); C_ACC = (80, 220, 80)
C_ACC2 = (80, 160, 240); C_WARN = (60, 120, 240); C_LM = (40, 220, 220); C_BOX = (90, 200, 90); C_KEY = (50, 50, 230)
C_F = (60, 60, 255); C_OPEN = (190, 190, 190); C_PINK = (200, 140, 255)
STATE_COL = {'more': (70, 70, 230), 'slow': (40, 200, 240), 'ok': (90, 210, 90), 'great': (60, 190, 255),
             'early': (60, 120, 240), 'idle': (160, 160, 160), 'noface': (120, 120, 120)}
STATE_TXT = {'more': 'MORE CHEWING', 'slow': 'TOO FAST', 'ok': 'SWALLOW OK', 'great': 'GREAT', 'early': 'EARLY SWALLOW',
             'idle': 'IDLE', 'noface': 'NO FACE'}


def _txt(img, s, xy, scale=0.5, col=C_TXT, th=1):
    cv2.putText(img, s, xy, cv2.FONT_HERSHEY_SIMPLEX, scale, col, th, cv2.LINE_AA)


class AnalysisScreen:
    def __init__(self, fw: int, fh: int):
        self.fw, self.fh = fw, fh

    def render(self, frame, face, all_pts, features, metrics, fps, snapshot, peak_times, guid, pinn, food_dets, state,
               guidance_on: bool, phase_label: str, timing: str = '') -> np.ndarray:
        img = frame.copy()
        self._draw_face(img, face, all_pts, pinn)
        for name, conf, (x0, y0, x1, y1) in food_dets:
            col = (60, 200, 255) if name in ('spoon', 'fork') else (255, 170, 60)
            cv2.rectangle(img, (x0, y0), (x1, y1), col, 2)
            _txt(img, f'{name} {conf:.2f}', (x0, max(y0 - 6, 50)), 0.5, col, 1)
        col = STATE_COL.get(state, C_DIM)
        cv2.rectangle(img, (0, 0), (self.fw, 34), (20, 20, 20), -1)
        cv2.rectangle(img, (0, 0), (8, 34), col, -1)
        _txt(img, f'{phase_label}   state: {STATE_TXT.get(state, state)}', (16, 23), 0.6, col, 2)
        if guid.active:
            _txt(img, f'bite #{guid.cur_bite or len(guid.bites) + 1}: {guid.count}/{guid.target}', (self.fw - 210, 23), 0.6, C_TXT, 2)
        if pinn is not None and pinn['th_hist']:
            _txt(img, f'opening {pinn["th_hist"][-1][1]:4.1f} mm   F {pinn["F_hist"][-1][1]:5.1f} N', (16, self.fh - 14), 0.6, C_TXT, 2)
        panel = self._panel(features, metrics, fps, snapshot, peak_times, guid, pinn, state, guidance_on, timing)
        if panel.shape[0] != img.shape[0]:
            panel = cv2.resize(panel, (PANEL_W, img.shape[0]))
        return np.hstack([img, panel])

    def _draw_face(self, img, face, all_pts, pinn):
        if face is None:
            _txt(img, 'No face', (12, 60), 0.7, C_WARN, 2)
            return
        if all_pts is not None:
            for px, py in all_pts.astype(int)[::2]:
                cv2.circle(img, (int(px), int(py)), 1, C_LM, -1)
            # PINN θ points: forehead(10) - nose(1) - chin(152)
            for k, c in ((10, (255, 255, 0)), (1, (0, 255, 255)), (152, (0, 0, 255))):
                px, py = all_pts[k].astype(int)
                cv2.circle(img, (int(px), int(py)), 5, c, -1)
            cv2.line(img, tuple(all_pts[10].astype(int)), tuple(all_pts[1].astype(int)), (255, 255, 0), 1, cv2.LINE_AA)
            cv2.line(img, tuple(all_pts[1].astype(int)), tuple(all_pts[152].astype(int)), (0, 0, 255), 2, cv2.LINE_AA)
        x, y, w, h = face.bbox
        cv2.rectangle(img, (x, y), (x + w, y + h), C_BOX, 1)
        for idx in [RIGHT_EYE_OUTER, LEFT_EYE_OUTER, MOUTH_INNER_TOP, MOUTH_INNER_BOTTOM, MOUTH_OUTER_LEFT, MOUTH_OUTER_RIGHT, JAW_LEFT, JAW_RIGHT]:
            px, py = face.lms_2d[idx].astype(int)
            cv2.circle(img, (int(px), int(py)), 3, C_KEY, -1)
        cv2.line(img, tuple(face.lms_2d[MOUTH_INNER_TOP].astype(int)), tuple(face.lms_2d[MOUTH_INNER_BOTTOM].astype(int)), C_ACC, 2, cv2.LINE_AA)
        _txt(img, f'conf {face.confidence:.2f}  jawOpen {face.mouth_open:.2f}', (x, max(y - 8, 50)), 0.5, C_BOX, 1)

    def _panel(self, features, m, fps, snapshot, peak_times, guid, pinn, state, guidance_on, timing):
        h = self.fh
        p = np.full((h, PANEL_W, 3), C_BG, np.uint8)
        cv2.rectangle(p, (0, 0), (PANEL_W, 36), (40, 40, 48), -1)
        _txt(p, 'Chewing Analyzer', (12, 25), 0.7, C_TXT)
        _txt(p, f'{fps:5.1f} FPS', (PANEL_W - 100, 25), 0.55, C_ACC)
        y = 58
        col = STATE_COL.get(state, C_DIM)

        # ---- bite / guidance block (PINN counter) ----
        cv2.rectangle(p, (8, y - 16), (PANEL_W - 8, y + 74), (34, 34, 40), -1)
        cv2.rectangle(p, (8, y - 16), (14, y + 74), col, -1)
        _txt(p, 'THIS BITE  (PINN counter)', (20, y), 0.5, C_DIM)
        _txt(p, f'{STATE_TXT.get(state, state)}', (PANEL_W - 170, y), 0.5, col, 2)
        y += 26
        cnt = guid.count if guid.active else (guid.bites[-1].chews if guid.bites else 0)
        _txt(p, f'{cnt}', (20, y + 14), 1.2, C_TXT, 2)
        _txt(p, f'/ target {guid.target}', (90, y + 12), 0.55, C_DIM)
        frac = min(1.0, cnt / max(1, guid.target))
        cv2.rectangle(p, (220, y), (PANEL_W - 20, y + 12), (60, 60, 70), -1)
        cv2.rectangle(p, (220, y), (220 + int((PANEL_W - 240) * frac), y + 12), (90, 210, 90) if frac >= 1 else (240, 160, 80), -1)
        y += 32
        done = len(guid.bites); good = sum(1 for b in guid.bites if b.reached)
        _txt(p, f'bites {done}  reached {good}  early {done - good}   guidance {"ON" if guidance_on else "OFF"}', (20, y), 0.42, C_DIM)
        y += 34

        # ---- food (CLIP) + target rule ----
        if pinn is not None:
            tier = pinn['tier_name'] or '-'
            put_text(p, f"음식: {pinn['food']}  ({tier})", (12, y - 12), size=18, color_bgr=C_TXT, bold=True)
            prob = f"CLIP {pinn['prob'] * 100:.0f}%" if pinn['prob'] else ('CLIP ' + pinn['clip'])
            put_text(p, f"{pinn['volume']:.0f} mL → 목표 {pinn['needed']}회 · 힘 보정 ×{pinn['factor']:.2f} · {prob}", (12, y + 12), size=14, color_bgr=C_DIM)
            if pinn.get('top3'):
                put_text(p, '투입 시 분류: ' + '  '.join(f'{n} {pr * 100:.0f}%' for n, pr in pinn['top3']), (12, y + 30), size=13, color_bgr=(120, 130, 150))
                y += 18
            y += 44
            # ---- PINN force ----
            _txt(p, 'Chewing force  F_hat  (GRU-PINN v0.4)', (12, y), 0.5, C_TXT); y += 24
            fl = pinn['forces'][-1] if pinn['forces'] else None
            _txt(p, f'{fl:5.0f} N' if fl else '  --  N', (12, y + 12), 0.9, C_PINK, 2)
            cv2.rectangle(p, (130, y), (PANEL_W - 20, y + 12), (60, 60, 70), -1)
            if fl:
                cv2.rectangle(p, (130, y), (130 + int((PANEL_W - 150) * min(1, fl / 120)), y + 12), C_PINK, -1)
            med = float(np.median(pinn['forces'])) if pinn['forces'] else None
            fr = pinn['F_ref']
            _txt(p, (f'bite median {med:4.0f} N' if med else 'bite median  --') + (f'   F_ref {fr:4.0f} N' if fr else '   F_ref (from bite 2)'), (130, y + 28), 0.42, C_DIM)
            y += 36
            _txt(p, 'last chews: ' + ' '.join(f'{f:.0f}' for f in pinn['forces'][-6:]) + ' N', (12, y), 0.42, C_DIM); y += 18
            _txt(p, f'infer {pinn["infer_ms"]:.0f} ms / 0.5 s   total chews {pinn["total"]}   consumed ~{pinn["consumed_ml"]:.0f} mL', (12, y), 0.42, C_DIM); y += 18
            if pinn['feedback']:
                put_text(p, pinn['feedback'], (12, y - 10), size=14, color_bgr=C_ACC2)
            y += 24

        # ---- VMO detector (original analyzer) as cross-check ----
        _txt(p, 'VMO detector (cross-check)', (12, y), 0.5, C_TXT); y += 22
        _txt(p, f'chews {m.chew_count}   {m.recent_rate_hz * 60:4.0f}/min (10s)   avg {m.chew_rate_hz * 60:4.0f}/min', (12, y), 0.42, C_DIM); y += 18
        _txt(p, f'intensity {m.mean_intensity:.4f}   duration {m.mean_chew_duration * 1000:4.0f} ms   L {m.pct_left:3.0f}% C {m.pct_center:3.0f}% R {m.pct_right:3.0f}%', (12, y), 0.42, C_DIM); y += 18
        if features is not None:
            _txt(p, f'VMO {features.vmo:.3f}  jawOpen {features.mouth_open:.2f}  lat {features.jaw_lateral:+.3f}  yaw {features.yaw:+4.0f} pitch {features.pitch:+4.0f}', (12, y), 0.4, C_DIM)
        else:
            _txt(p, 'No face detected', (12, y), 0.5, C_WARN)
        y += 22

        # ---- plot: opening (grey) + F_hat (red), last 11 s ----
        ph = h - y - 28
        if pinn is not None and ph > 60:
            self._plot(p, y, ph, pinn)
        _txt(p, '[q] quit [r] reset [g] guidance [1-5] food tier [+/-] target [s] save [p] timing', (8, h - 10), 0.36, C_DIM)
        if timing:
            _txt(p, timing, (PANEL_W - 150, 25), 0.36, C_DIM)
        return p

    @staticmethod
    def _plot(p, y0, ph, pinn):
        cv2.rectangle(p, (6, y0), (PANEL_W - 6, y0 + ph), (18, 18, 22), -1)
        k = float(pinn.get('k', 1.0)); lim = 45 * k          # opening axis follows the model's θ scale
        _txt(p, f'opening 0-{lim:.0f} mm (grey)   F_hat 0-120 N (red)   troughs = chews   last 11 s', (10, y0 + 14), 0.36, C_DIM)
        th = pinn['th_hist']; F = pinn['F_hist']
        if len(th) < 3:
            return
        t = np.array([a for a, _ in th]); a = np.array([b for _, b in th]); f = np.array([b for _, b in F])
        top, bot = y0 + 22, y0 + ph - 8
        x = np.linspace(10, PANEL_W - 10, len(a)).astype(int)
        ya = (bot - np.clip(a, 0, lim) / lim * (bot - top)).astype(int)
        yf = (bot - np.clip(f, 0, 120) / 120 * (bot - top)).astype(int)
        # intake threshold line
        yi = int(bot - 25 / 45 * (bot - top))
        cv2.line(p, (10, yi), (PANEL_W - 10, yi), (70, 70, 80), 1)
        cv2.polylines(p, [np.column_stack([x, ya])], False, C_OPEN, 1, cv2.LINE_AA)
        cv2.polylines(p, [np.column_stack([x, yf])], False, C_F, 2, cv2.LINE_AA)
        t0, t1 = float(t[0]), float(t[-1])
        for tt in pinn['trough_times']:
            if t0 <= tt <= t1:
                xx = int(10 + (tt - t0) / max(t1 - t0, 1e-6) * (PANEL_W - 20))
                cv2.line(p, (xx, top), (xx, bot), (80, 80, 160), 1)
