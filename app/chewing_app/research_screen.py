"""
Screen 1 (researcher / caregiver), one window:

    +-----------------------------+---------------------------+
    |  live video                 |  jaw: the tracked face in |
    |  (landmarks, hand, pose)    |  the head frame, side view|
    |                             +---------------------------+
    |                             |  upper body (pose)        |
    +-----------------------------+---------------------------+
    |  chewing metrics: food / amount / count vs reference / rate / opening / F_hat plot / meal / cue   |
    +---------------------------------------------------------------------------------------------------+

The jaw view draws the person's own 478 MediaPipe landmarks after removing head rotation (points @ R), seen from the side,
so what moves is the jaw and lips, not the head. It is an estimate from landmarks, not a measurement of the joint — the panel says so.
"""
from __future__ import annotations

import math
import cv2
import numpy as np
from mediapipe.tasks.python import vision as mp_vision

from textdraw import put_text, text_width
from pose_tracker import BONES
from teeth_view import TeethView

VW, VH = 960, 540               # video area
RW = 480                        # right column
JH = 310                        # jaw view height (pose view gets the rest)
BH = 230                        # bottom band
W, H = VW + RW, VH + BH
DH = 94                         # detail rows under the instrument band (the window is H + DH tall in that style)
C_BG = (24, 24, 28); C_PANEL = (32, 32, 38); C_TXT = (230, 230, 230); C_DIM = (150, 150, 150); C_LINE = (70, 70, 78)
C_FACE = (170, 170, 160); C_LIP = (120, 140, 255); C_JAW = (60, 200, 255); C_F = (60, 60, 255); C_OPEN = (200, 200, 200)
C_OK = (90, 210, 90); C_WARN = (60, 120, 240); C_ACC = (240, 170, 70)
STATE_TXT = {'more': '씹는 중', 'slow': '너무 빠름', 'ok': '기준 도달', 'great': '잘함', 'early': '일찍 삼킴', 'idle': '대기', 'noface': '얼굴 없음'}
F = mp_vision.FaceLandmarksConnections
CONTOUR = [(c.start, c.end) for c in F.FACE_LANDMARKS_FACE_OVAL + F.FACE_LANDMARKS_LEFT_EYE + F.FACE_LANDMARKS_RIGHT_EYE
           + F.FACE_LANDMARKS_LEFT_EYEBROW + F.FACE_LANDMARKS_RIGHT_EYEBROW + F.FACE_LANDMARKS_NOSE]
LIPS = [(c.start, c.end) for c in F.FACE_LANDMARKS_LIPS]
JAWLINE = [172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397]       # lower face oval, ear to ear through the chin


def _txt(img, s, xy, scale=0.5, col=C_TXT, th=1):
    cv2.putText(img, s, xy, cv2.FONT_HERSHEY_SIMPLEX, scale, col, th, cv2.LINE_AA)


def mesh_edges():
    """-> (tesselation edges, contour edges) of the 478-point face mesh as int arrays [n, 2]."""
    F = mp_vision.FaceLandmarksConnections
    g = lambda L: np.array([(c.start, c.end) for c in L], np.int32)
    return g(F.FACE_LANDMARKS_TESSELATION), g(F.FACE_LANDMARKS_CONTOURS)


class ResearchScreen:
    def __init__(self, fw: int, fh: int, view_yaw_deg: float = 48.0, dense_mesh: bool = False, band: str = 'classic'):
        self.fw, self.fh = fw, fh
        self.band = band                        # 'classic' (dark, as before) | 'instrument' (light-grey instrument style)
        self.dense = mesh_edges() if dense_mesh else None      # every mesh edge on the video (about 2 ms a frame: off in the live app)
        self.sv = VW / fw                         # video scale (keeps 16:9; other ratios are letterboxed)
        self.view_yaw = math.radians(view_yaw_deg)
        self._jaw_scale = None
        try:
            self.teeth = TeethView(width=232, height=196, bg=C_PANEL)
        except Exception as e:                    # mesh file missing -> the panel just has no teeth view
            print('[warn] teeth view off:', e); self.teeth = None

    # ------------------------------------------------ pieces
    def _video(self, frame, all_pts, hands, pose, food_boxes=None):
        s = min(VW / frame.shape[1], VH / frame.shape[0])
        v = cv2.resize(frame, (int(frame.shape[1] * s), int(frame.shape[0] * s)), interpolation=cv2.INTER_AREA)
        if food_boxes:                                               # today's menu foods found in the picture (food_boxes.py)
            import food_boxes as _fb
            _fb.draw(v, food_boxes, s)
        if all_pts is not None and self.dense is not None:
            Q = (all_pts[:, :2] * s).astype(np.int32); ov = v.copy()
            cv2.polylines(ov, list(Q[self.dense[0]]), False, (210, 210, 210), 1, cv2.LINE_AA)
            v = cv2.addWeighted(ov, 0.35, v, 0.65, 0)
            cv2.polylines(v, list(Q[self.dense[1]]), False, (90, 235, 235), 1, cv2.LINE_AA)
            for px, py in Q:
                cv2.circle(v, (int(px), int(py)), 1, (40, 220, 220), -1)
        elif all_pts is not None:
            for px, py in (all_pts[::3] * s).astype(int):
                cv2.circle(v, (int(px), int(py)), 1, (40, 220, 220), -1)
            for k, c in ((10, (255, 255, 0)), (1, (0, 255, 255)), (152, (0, 0, 255))):
                cv2.circle(v, tuple((all_pts[k] * s).astype(int)), 4, c, -1)
            cv2.line(v, tuple((all_pts[1] * s).astype(int)), tuple((all_pts[152] * s).astype(int)), (0, 0, 255), 2, cv2.LINE_AA)
        for hd in hands or []:
            for px, py in (hd * s).astype(int):
                cv2.circle(v, (int(px), int(py)), 3, (80, 220, 80), -1)
        if pose is not None:
            for a, b in BONES:
                if pose[a, 2] > 0.5 and pose[b, 2] > 0.5:
                    cv2.line(v, tuple((pose[a, :2] * s).astype(int)), tuple((pose[b, :2] * s).astype(int)), (255, 180, 60), 2, cv2.LINE_AA)
        out = np.full((VH, VW, 3), 0, np.uint8)
        y0, x0 = (VH - v.shape[0]) // 2, (VW - v.shape[1]) // 2
        out[y0:y0 + v.shape[0], x0:x0 + v.shape[1]] = v
        return out

    def _jaw(self, pts3, R, jaw_open, lip_mm, opening_mm):
        p = np.full((JH, RW, 3), C_PANEL, np.uint8)
        put_text(p, '턱 움직임', (10, 6), size=15, color_bgr=C_TXT, bold=True)
        put_text(p, '랜드마크 추정 · 관절 실측 아님 · 치아는 일반 모형', (RW - 10, 8), size=12, color_bgr=C_DIM, anchor='rt')
        if self.teeth is not None:                                   # right half: teeth mesh opened by the estimated opening
            # θ 의 벌림은 고개 숙임과 창 기준선 때문에 입을 다물고도 커질 수 있다. 입술이 닫혀 있으면 치아 사이가 그만큼 벌어질 수 없으므로
            # 치아 그림에는 min(θ 벌림, 입술 틈 + 6 mm) 를 쓴다 (6 mm = 입술을 다문 채 벌릴 수 있는 여유로 둔 값, 검증 안 함).
            t_open = opening_mm
            if opening_mm is not None and lip_mm is not None:
                t_open = min(opening_mm, lip_mm + 6.0)
            p[34:34 + 196, 244:244 + 232] = self.teeth.render(t_open)
            put_text(p, '치아(추정 벌림으로 회전)', (244 + 116, 34 + 178), size=12, color_bgr=C_DIM, anchor='ct')
        if pts3 is None:
            put_text(p, '얼굴 없음', (RW // 2, JH // 2 - 10), size=18, color_bgr=C_DIM, anchor='ct')
            return p
        hp = (pts3 - pts3.mean(0)) @ R                               # head frame: x right, y down, z toward/away from camera
        ref = float(np.linalg.norm(hp[10] - hp[1])) or 1.0           # forehead-nose
        hp = hp / ref
        c, s = math.cos(self.view_yaw), math.sin(self.view_yaw)
        u = hp[:, 0] * c + hp[:, 2] * s                              # turn the head about its vertical axis -> side view
        v = hp[:, 1]
        k = (JH - 110) / 2.05                                        # face height ≈ 2 forehead-nose units
        cx, cy = 118, 36 + (JH - 110) * 0.50
        X = (cx + u * k).astype(int); Y = (cy + v * k).astype(int)
        for a, b in CONTOUR:
            cv2.line(p, (int(X[a]), int(Y[a])), (int(X[b]), int(Y[b])), C_FACE, 1, cv2.LINE_AA)
        for i in range(len(JAWLINE) - 1):
            a, b = JAWLINE[i], JAWLINE[i + 1]
            cv2.line(p, (int(X[a]), int(Y[a])), (int(X[b]), int(Y[b])), C_JAW, 2, cv2.LINE_AA)
        for a, b in LIPS:
            cv2.line(p, (int(X[a]), int(Y[a])), (int(X[b]), int(Y[b])), C_LIP, 2, cv2.LINE_AA)
        cv2.line(p, (int(X[13]), int(Y[13])), (int(X[14]), int(Y[14])), C_OK, 3, cv2.LINE_AA)      # inner-lip gap
        cv2.circle(p, (int(X[152]), int(Y[152])), 5, (0, 0, 255), -1)
        cv2.circle(p, (int(X[1]), int(Y[1])), 4, (0, 255, 255), -1)
        # gauges on the right: jawOpen, lip gap, opening used by the model
        y = JH - 62                                                  # gauges in a row along the bottom
        for j, (lab, val, vmax, col, unit) in enumerate((('jawOpen', jaw_open, 1.0, C_JAW, ''), ('입술 틈', lip_mm, 40.0, C_OK, ' mm'),
                                                         ('벌림 θ', opening_mm, 40.0, C_OPEN, ' mm'))):
            gx = 14 + j * 156
            put_text(p, lab, (gx, y), size=13, color_bgr=C_DIM)
            cv2.rectangle(p, (gx, y + 22), (gx + 130, y + 32), (60, 60, 70), -1)
            if val is not None and np.isfinite(val):
                cv2.rectangle(p, (gx, y + 22), (gx + int(130 * min(1.0, max(0.0, val / vmax))), y + 32), col, -1)
                put_text(p, (f'{val:.2f}' if not unit else f'{val:.0f}{unit}'), (gx + 70, y - 2), size=15, color_bgr=C_TXT, bold=True)
        return p

    def _pose(self, pose, motion, sudden):
        hh = VH - JH
        p = np.full((hh, RW, 3), C_PANEL, np.uint8)
        cv2.line(p, (0, 0), (RW, 0), C_LINE, 1)
        put_text(p, '상체 움직임', (10, 6), size=15, color_bgr=C_TXT, bold=True)
        if pose is None:
            put_text(p, '몸이 안 보임', (RW // 2, hh // 2 - 10), size=16, color_bgr=C_DIM, anchor='ct')
            return p
        vis = pose[:, 2] > 0.5
        use = [i for i in (0, 11, 12, 13, 14, 15, 16, 23, 24) if vis[i]]
        if len(use) >= 2:
            xy = pose[use, :2]; lo, hi = xy.min(0), xy.max(0); span = max(hi - lo) or 1.0
            k = (hh - 60) / span; off = np.array([RW * 0.36, 34 + (hh - 60) / 2]) - (lo + hi) / 2 * k
            P = lambda i: tuple((pose[i, :2] * k + off).astype(int))
            for a, b in BONES:
                if vis[a] and vis[b]:
                    cv2.line(p, P(a), P(b), C_ACC, 3, cv2.LINE_AA)
            for i in use:
                cv2.circle(p, P(i), 5 if i else 9, (255, 220, 160), -1, cv2.LINE_AA)
        col = C_WARN if sudden else C_DIM
        put_text(p, '갑자기 움직임' if sudden else '움직임', (RW - 150, 30), size=14, color_bgr=col, bold=sudden)
        cv2.rectangle(p, (RW - 150, 56), (RW - 20, 68), (60, 60, 70), -1)
        cv2.rectangle(p, (RW - 150, 56), (RW - 150 + int(130 * min(1.0, motion / 4.0)), 68), col, -1)
        _txt(p, f'{motion:.1f} sw/s', (RW - 150, 86), 0.45, C_DIM)
        return p

    def _band(self, pinn, guid, state, meal, cue, fps, guidance_on, alerts, timing):
        b = np.full((BH, W, 3), C_BG, np.uint8)
        cv2.line(b, (0, 0), (W, 0), C_LINE, 1)
        # -- column 1: food / amount / count vs reference
        x = 14
        if pinn is not None:
            ref = pinn.get('ref')
            put_text(b, f"음식  {pinn['food']}", (x, 10), size=20, color_bgr=C_TXT, bold=True)
            put_text(b, f"{pinn['tier_name'] or '-'} · 한 입 {pinn['volume']:.0f} mL" + (' (고정값)' if True else ''), (x, 38), size=14, color_bgr=C_DIM)
            cnt = guid.count if guid.active else (guid.bites[-1].chews if guid.bites else 0)
            put_text(b, f'{cnt}', (x, 62), size=54, color_bgr=C_TXT, bold=True)
            put_text(b, f"/ {guid.target} 회", (x + 84, 92), size=20, color_bgr=C_DIM)
            frac = min(1.0, cnt / max(1, guid.target))
            cv2.rectangle(b, (x, 132), (x + 300, 146), (60, 60, 70), -1)
            cv2.rectangle(b, (x, 132), (x + int(300 * frac), 146), C_OK if frac >= 1 else C_ACC, -1)
            if ref:
                put_text(b, f"기준 {ref['chews']}회" + ('  [계수 임시]' if ref['provisional'] else ''), (x, 152), size=13, color_bgr=C_WARN if ref['provisional'] else C_DIM)
                put_text(b, f"= 음식 {ref['base']:.0f} × 양 {ref['volume_factor']:.2f} × 나이 {ref['age_factor']:.2f} × 성별 {ref['sex_factor']:.1f}", (x, 170), size=13, color_bgr=C_DIM)
            else:
                put_text(b, '기준: 등급표 (나이·성별 미입력)', (x, 154), size=13, color_bgr=C_DIM)
            put_text(b, f"힘 보정 ×{pinn['factor']:.2f} → 목표 {pinn['needed']}회", (x, 188), size=13, color_bgr=C_DIM)
        # -- column 2: rate / force / state
        x = 420
        put_text(b, STATE_TXT.get(state, state), (x, 10), size=20, color_bgr=C_OK if state in ('ok', 'great') else C_TXT, bold=True)
        put_text(b, '안내 켜짐' if guidance_on else '측정만', (x + 150, 14), size=14, color_bgr=C_DIM)
        if pinn is not None:
            tt = pinn.get('trough_times') or []
            last_t = pinn.get('last_t', 0.0)
            rate = sum(1 for c in tt if c > last_t - 5.0) / 5.0 * 60
            fl = pinn['forces'][-1] if pinn['forces'] else None
            med = float(np.median(pinn['forces'])) if pinn['forces'] else None
            put_text(b, f'저작 속도  {rate:3.0f} 회/분', (x, 44), size=16, color_bgr=C_TXT)
            put_text(b, '추정 저작력  ' + (f'{fl:3.0f} N' if fl else '-- N') + (f'   이번 입 중앙 {med:3.0f} N' if med else ''), (x, 70), size=16, color_bgr=(200, 140, 255))
            put_text(b, '(실제 힘과의 일치는 검증 전)', (x, 94), size=12, color_bgr=C_DIM)
            put_text(b, f"전체 저작 {pinn['total']}   버린 극소 {pinn.get('rejected', 0)}   버린 투입 {pinn.get('intake_rejected', 0)}", (x, 116), size=13, color_bgr=C_DIM)
        if meal is not None:
            m = meal.summary()
            el = (meal._last_activity - m['t_start']) if m['t_start'] is not None else 0.0
            ph = {'pre': '식사 전', 'ready': '준비', 'eating': '식사 중', 'done': '식사 끝'}[m['phase']]
            put_text(b, f"식사  {ph} · 한 입 {m['bites']}번째" + (f" · {el / 60:.1f}분" if m['t_start'] is not None else ''), (x, 140), size=16, color_bgr=C_TXT, bold=True)
            if m['gap_median'] is not None:
                put_text(b, f"한 입 간격 중앙 {m['gap_median']:.1f}초 · {meal.pace_s:.0f}초보다 짧은 간격 {m['gaps_under_pace']}/{m['n_gaps']}", (x, 164), size=13,
                         color_bgr=C_WARN if m['gaps_under_pace'] else C_DIM)
        put_text(b, '대상자 화면: ' + (cue or '(기본)'), (x, 186), size=13, color_bgr=C_ACC)
        # -- column 3: plot
        px0, px1, top, bot = 860, W - 14, 26, BH - 34
        cv2.rectangle(b, (px0, 6), (px1, BH - 26), (18, 18, 22), -1)
        if pinn is not None and len(pinn['th_hist']) >= 3:
            k = float(pinn.get('k', 1.0)); lim = 45 * k
            _txt(b, f'opening 0-{lim:.0f} mm (grey)   F_hat 0-120 N (red)   last 11 s', (px0 + 6, 20), 0.38, C_DIM)
            t = np.array([a for a, _ in pinn['th_hist']]); a = np.array([v for _, v in pinn['th_hist']]); f = np.array([v for _, v in pinn['F_hist']])
            xs = np.linspace(px0 + 6, px1 - 6, len(a)).astype(int)
            cv2.polylines(b, [np.column_stack([xs, (bot - np.clip(a, 0, lim) / lim * (bot - top)).astype(int)])], False, C_OPEN, 1, cv2.LINE_AA)
            cv2.polylines(b, [np.column_stack([xs, (bot - np.clip(f, 0, 120) / 120 * (bot - top)).astype(int)])], False, C_F, 2, cv2.LINE_AA)
            for c in pinn.get('trough_times') or []:
                if t[0] <= c <= t[-1]:
                    xc = int(np.interp(c, t, xs)); cv2.line(b, (xc, bot), (xc, bot + 6), C_OK, 2)
        for i, al in enumerate(alerts[:2]):
            put_text(b, al, (420 + 260, 186 - 22 * i), size=13, color_bgr=C_WARN, bold=True)
        _txt(b, f'{fps:4.1f} fps  {timing}   [q] quit [r] reset [g] guidance [b] meal start [e] meal end [1-5] tier [+/-] target [s] save', (14, BH - 8), 0.38, C_DIM)
        return b

    # ------------------------------------------------ metrics band, instrument style
    def _band2(self, pinn, guid, state, meal, cue, fps, guidance_on, alerts, timing):
        """Light-grey instrument band (2026-11-18, after the design review in the README):
        no colour while things are normal, live values in one dark blue, yellow cell only for something to look at (ISA-101 high-performance HMI);
        three type sizes; numerals in Bahnschrift (DIN), labels in Pretendard; no frames, the 1 s grid is the only structure of the plot (Tufte)."""
        BG, GRID, LAB, LIVE, WARN, INK = (217, 217, 217), (184, 184, 184), (74, 74, 74), (111, 42, 11), (0, 168, 224), (26, 26, 26)
        S_NUM, S_LAB, S_AX = 46, 16, 13
        b = np.full((BH, W, 3), BG, np.uint8)
        cv2.line(b, (0, 0), (W, 0), (128, 128, 128), 1)
        m = meal.summary() if meal is not None else None
        # -- one status line
        ph = {'pre': '식사 전', 'ready': '준비', 'eating': '식사 중', 'done': '식사 끝'}[m['phase']] if m else ''
        left = []
        if pinn is not None:
            ref = pinn.get('ref') or {}
            left.append(f"{pinn['food']}   한 입 {pinn['volume']:.1f} g" + (f"   기준 {ref['chews']}회" if ref else ''))
        if m:
            left.append(ph + (f"   {m['bites']}번째 입" if m['bites'] else ''))
        left.append(STATE_TXT.get(state, state) + (f"   화면: {cue}" if cue else ''))
        put_text(b, '      '.join(left), (16, 6), size=S_LAB, color_bgr=LAB, face='label')
        put_text(b, timing + ('' if guidance_on else '   측정만'), (W - 16, 6), size=S_AX, color_bgr=LAB, anchor='rt', face='num')
        cv2.line(b, (0, 30), (W, 30), GRID, 1)
        # -- numeric cells
        cnt = guid.count if guid.active else (guid.bites[-1].chews if guid.bites else 0)
        tt = (pinn.get('trough_times') or []) if pinn is not None else []
        last_t = pinn.get('last_t', 0.0) if pinn is not None else 0.0
        rate = sum(1 for c in tt if c > last_t - 5.0) / 5.0 * 60
        fl = pinn['forces'][-1] if (pinn is not None and pinn['forces']) else None
        irt = m['bite_irt_median'] if m else None
        cells = [('저작 횟수', f'{cnt}', f'/ {guid.target} 회', 200, '씹는 중 투입' if cue == '아직이에요' else ('덜 씹음' if state == 'early' else None)),
                 ('저작 속도', f'{rate:.0f}', '회/분', 120, '빠름' if state == 'slow' else None),
                 ('추정 저작력', f'{fl:.0f}' if fl else '–', 'N  미검증', 120, None),
                 ('한 입 간격', f'{irt:.0f}' if irt else '–', '초', 120, '짧음' if (irt and meal is not None and irt < meal.bite_irt_s) else None)]
        x = 0
        for lab, val, unit, wd, warn in cells:
            if warn:
                tw = text_width(warn, S_LAB, True, 'label') + 16
                cv2.rectangle(b, (x + 14, 156), (x + 14 + tw, 180), WARN, -1)
                put_text(b, warn, (x + 22, 159), size=S_LAB, color_bgr=INK, face='label', bold=True)
            put_text(b, lab, (x + 16, 42), size=S_LAB, color_bgr=LAB, face='label')
            put_text(b, val, (x + 16, 74), size=S_NUM, color_bgr=LIVE, face='num', bold=True)
            put_text(b, unit, (x + 16, 132), size=S_LAB, color_bgr=LAB, face='label')
            if x:
                cv2.line(b, (x, 40), (x, BH - 10), GRID, 1)
            x += wd
        # analog indicator of count against target: track 0..1.5 x target, a mark at the target, a pointer at the count
        tx0, tx1, ty = 16, 184, 204; tg = max(1, int(guid.target)); full = 1.5 * tg
        cv2.line(b, (tx0, ty), (tx1, ty), (128, 128, 128), 2)
        xg = int(tx0 + (tx1 - tx0) * tg / full); cv2.line(b, (xg, ty - 9), (xg, ty + 9), INK, 2)
        xp = int(tx0 + (tx1 - tx0) * min(cnt, full) / full); cv2.fillPoly(b, [np.array([[xp, ty - 3], [xp - 6, ty - 14], [xp + 6, ty - 14]], np.int32)], LIVE)
        put_text(b, '0', (tx0, ty + 10), size=S_AX, color_bgr=LAB, face='num'); put_text(b, f'{tg}', (xg, ty + 10), size=S_AX, color_bgr=LAB, anchor='ct', face='num')
        # -- plot: 11 s, 80 px per second
        px0, px1, top, bot = 606, W - 54, 64, BH - 34; PPS = (px1 - px0) / 11.0
        if pinn is not None and len(pinn['th_hist']) >= 3:
            k = float(pinn.get('k', 1.0)); lim = 45 * k
            t = np.array([a for a, _ in pinn['th_hist']]); a = np.array([v for _, v in pinn['th_hist']]); f = np.array([v for _, v in pinn['F_hist']])
            xs = (px1 - (t[-1] - t) * PPS)
            for s_ in range(0, 12):
                xg = int(px1 - s_ * PPS); cv2.line(b, (xg, top), (xg, bot), GRID, 1)
                if s_ % 2 == 0:
                    put_text(b, f'-{s_}' if s_ else '0 s', (xg, bot + 12), size=S_AX, color_bgr=LAB, anchor='ct', face='num')
            for fr_, la, ra in ((0.0, '0', '0'), (0.5, f'{lim / 2:.0f}', '60'), (1.0, f'{lim:.0f}', '120')):
                yg = int(bot - fr_ * (bot - top)); cv2.line(b, (px0, yg), (px1, yg), GRID, 1)
                put_text(b, la, (px0 - 8, yg - 8), size=S_AX, color_bgr=INK, anchor='rt', face='num'); put_text(b, ra, (px1 + 8, yg - 8), size=S_AX, color_bgr=LIVE, face='num')
            ok_ = xs >= px0
            cv2.polylines(b, [np.column_stack([xs[ok_], bot - np.clip(a[ok_], 0, lim) / lim * (bot - top)]).astype(np.int32)], False, INK, 1, cv2.LINE_AA)
            cv2.polylines(b, [np.column_stack([xs[ok_], bot - np.clip(f[ok_], 0, 120) / 120 * (bot - top)]).astype(np.int32)], False, LIVE, 2, cv2.LINE_AA)
            for c in tt:
                if t[0] <= c <= t[-1] and px1 - (t[-1] - c) * PPS >= px0:
                    xc = int(px1 - (t[-1] - c) * PPS); cv2.line(b, (xc, bot + 2), (xc, bot + 8), INK, 2)
        put_text(b, '턱 벌림 mm', (px0, 38), size=S_AX, color_bgr=INK, face='label'); put_text(b, '추정 저작력 N', (px1, 38), size=S_AX, color_bgr=LIVE, anchor='rt', face='label')
        for i, al in enumerate(alerts[:1]):
            cv2.rectangle(b, (px0 + 8, top + 4), (px0 + 150, top + 28), WARN, -1); put_text(b, al, (px0 + 16, top + 7), size=S_LAB, color_bgr=INK, face='label', bold=True)
        return b

    def _detail(self, pinn, guid, meal, fps, guidance_on):
        """Detail rows under the instrument band: how the target was computed, counts, meal totals, system. Label left, value right, one size."""
        BG, GRID, LAB, INK = (206, 206, 206), (176, 176, 176), (86, 86, 86), (26, 26, 26); S = 14
        d = np.full((DH, W, 3), BG, np.uint8); cv2.line(d, (0, 0), (W, 0), GRID, 1)
        cols = []
        ref = (pinn or {}).get('ref') or {}
        if pinn is not None:
            c1 = [('기준 계산', f"음식 {ref['base']:.0f} × 양 {ref['volume_factor']:.2f} × 나이 {ref['age_factor']:.2f} × 성별 {ref['sex_factor']:.1f} = {ref['chews']}회" if ref else '등급표(나이·성별 미입력)'),
                  ('힘 보정', f"×{pinn['factor']:.2f}  →  목표 {pinn['needed']}회" + (f"   앞 입 남은 몫 {ref.get('carry_g', 0):.1f} g 포함" if ref.get('carry_g') else '')),
                  ('근거', str(ref.get('source') or ref.get('basis') or '-')[:34])]
            med = float(np.median(pinn['forces'])) if pinn['forces'] else None
            c2 = [('전체 저작', f"{pinn['total']}회   거른 움직임 {pinn.get('rejected', 0)}   거른 투입 {pinn.get('intake_rejected', 0)}"),
                  ('이번 입 저작력', (f'중앙 {med:.0f} N' if med else '–') + (f"   본인 기준 {pinn['F_ref']:.0f} N" if pinn.get('F_ref') else '')),
                  ('삼킴 후보', f"{getattr(guid, 'swallow_total', 0)}회   기준 {guid.swallow_gap():.2f}초 이상 입 다문 멈춤" if hasattr(guid, 'swallow_gap') else '–')]
            cols += [c1, c2]
        if meal is not None:
            m = meal.summary(); el = (meal._last_activity - m['t_start']) if m['t_start'] is not None else 0.0
            cols.append([('식사', f"{el / 60:.1f}분   투입 {m['bites']}회   잘 씹은 입 {m['good_bites']}"),
                         ('한 입 간격', (f"중앙 {m['bite_irt_median']:.0f}초   {meal.bite_irt_s:.0f}초 미만 {m['bite_irt_under']}/{m['n_irt']}" if m['bite_irt_median'] else '–')),
                         ('판정', f"추가 투입 {m['crams']}   덜 씹고 삼킴 {m['early_swallows']}   마심 {m['drinks']}")])
        if pinn is not None:
            cols.append([('처리', f"{fps:.0f} fps  추론 {pinn.get('infer_ms', 0):.0f} ms"), ('안내', '켜짐' if guidance_on else '측정만'), ('모델', f"K {pinn.get('k', 1.0):.2f}   학습 {pinn.get('train_fps', 30)} fps")])
        x = 0
        for wd, col in zip((440, 390, 330, 280), cols):
            for r, (lab, val) in enumerate(col):
                y = 10 + r * 26
                put_text(d, lab, (x + 16, y), size=S, color_bgr=LAB, face='label'); put_text(d, val, (x + 108, y), size=S, color_bgr=INK, face='label')
            if x:
                cv2.line(d, (x, 8), (x, DH - 8), GRID, 1)
            x += wd
        return d

    # ------------------------------------------------ whole screen
    def render(self, frame, face, tracker, hands, pose_tracker, t, guid, pinn, state, meal, cue, fps, guidance_on, timing='', panels: bool = True, food_boxes=None) -> np.ndarray:
        """panels=False: only the live video is redrawn, the jaw / body / metrics panels keep their last picture (they cost most of the time)."""
        pts3 = tracker.last_pts if face is not None else None
        all2d = tracker.last_all_2d if face is not None else None
        R = tracker.last_matrix[:3, :3] if (face is not None and tracker.last_matrix is not None) else np.eye(3, dtype=np.float32)
        jaw = lip_mm = None
        if pts3 is not None:
            jaw = tracker.last_blend.get('jawOpen')
            fn = float(np.linalg.norm(pts3[10, :2] - pts3[1, :2])) or 1.0
            lip_mm = float(np.linalg.norm(pts3[13, :2] - pts3[14, :2]) / fn * 88.0)            # forehead-nose taken as 88 mm
        opening = pinn['th_hist'][-1][1] / float(pinn.get('k', 1.0)) * 1.6 if (pinn is not None and pinn['th_hist']) else None   # real-mm scale
        pose = pose_tracker.pts if pose_tracker is not None else None
        sudden = pose_tracker.sudden(t) if pose_tracker is not None else False
        alerts = []
        if sudden:
            alerts.append('갑자기 움직임')
        if not panels and getattr(self, '_img', None) is not None:
            self._img[:VH, :VW] = self._video(frame, all2d, hands, pose, food_boxes)
            cv2.line(self._img, (VW, 0), (VW, VH), C_LINE, 1)
            return self._img
        img = np.full((H, W, 3), C_BG, np.uint8)
        img[:VH, :VW] = self._video(frame, all2d, hands, pose, food_boxes)
        img[:JH, VW:] = self._jaw(pts3, R, jaw, lip_mm, opening)
        img[JH:VH, VW:] = self._pose(pose, pose_tracker.motion if pose_tracker is not None else 0.0, sudden)
        cv2.line(img, (VW, 0), (VW, VH), C_LINE, 1)
        img[VH:] = (self._band2 if self.band == 'instrument' else self._band)(pinn, guid, state, meal, cue, fps, guidance_on, alerts, timing)
        if self.band == 'instrument':
            img = np.vstack([img, self._detail(pinn, guid, meal, fps, guidance_on)])
        self._img = img
        return img
