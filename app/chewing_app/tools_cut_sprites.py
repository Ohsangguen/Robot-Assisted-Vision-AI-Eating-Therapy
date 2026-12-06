"""Cut the character sprites we use from the 4 character sheets (1536x1024 each) with hand-picked boxes,
key out the background (flood fill from the border; the body is white inside a closed outline), save RGBA PNGs
to assets/char/ and a contact sheet to assets/char/_chosen.png.
   python tools_cut_sprites.py "<folder with 캐릭터 1..4.png>"
"""
import sys
from pathlib import Path
import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE / 'assets' / 'char'
OUT.mkdir(parents=True, exist_ok=True)
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('.')

# name: (sheet, x0, y0, x1, y1)  — big-face style cuts
SPRITES = {
    # sheet 4 — 다양한 입 모양 (확대)
    'open':        (4, 220, 467, 388, 568),    # 입 크게 벌림 (stop before the neighbour's ear)
    'oh':          (4, 385, 467, 555, 568),    # 오~  (surprise / too fast)
    'mm':          (4, 560, 467, 722, 568),    # 음~  (stop before the neighbour's ear)
    'chew_a':      (4, 715, 467, 895, 568),    # 씹기(오물오물)
    'chew_b':      (4, 880, 467, 1060, 568),   # 입에 음식 있음
    'yummy':       (4, 1085, 467, 1265, 568),  # 맛있음(웃음)
    'honey':       (4, 1280, 467, 1470, 568),  # 꿀맛
    # sheet 4 — 확대 얼굴 (same scale pair: closed-mouth smile <-> open mouth)
    'big_open':    (4, 905, 60, 1205, 235),     # start below the band title "확대 얼굴"
    'big_smile':   (4, 1210, 25, 1525, 235),
    # sheet 3 — 확대 컷 (입, 표정 변화)
    'tight':       (3, 335, 845, 505, 975),    # 꽉 다물기 (swallow)
    'grin':        (3, 515, 845, 685, 975),    # 방긋
    'eat_spoon':   (3, 680, 845, 850, 975),    # 맛있게 먹기
    # sheet 3 — small full-body reactions
    'happy_hearts': (3, 1375, 670, 1525, 775),  # 행복해
    'swallow':      (3, 690, 265, 845, 380),    # 삼키기
    # sheet 2
    'sleepy':      (2, 1395, 290, 1525, 405),   # 졸림
    'surprised':   (2, 605, 290, 745, 405),     # 놀람
    # sheet 1
    'joy':         (1, 250, 770, 445, 970),     # 기쁨 (heart)
}


def imread_u(path):
    return cv2.imdecode(np.fromfile(str(path), dtype=np.uint8), cv2.IMREAD_COLOR)


def key_alpha(tile, ink_thr=150):
    """The body is drawn in the background colour, so colour keying is impossible: segment by OUTLINES.
    Dark lines block a flood fill from the border; a crop edge becomes a wall only where an outline is cut by it
    (so the open head top of a zoomed face does not leak), and everything the fill cannot reach is the character."""
    h, w = tile.shape[:2]
    gray = cv2.cvtColor(tile, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(tile, cv2.COLOR_BGR2HSV)
    ink = ((gray < 185) | (hsv[:, :, 1] > 60)).astype(np.uint8)            # outlines (incl. anti-aliased) + colour
    ink = cv2.dilate(ink, np.ones((3, 3), np.uint8), iterations=2)
    blocked = ink.copy()
    # where an outline is cut by a crop edge, wall only the span between the outermost crossings (= the body);
    # the corners outside stay open so the flood fill still has background seeds
    def span(hit):
        idx = np.nonzero(hit)[0]
        return (idx.min(), idx.max()) if len(idx) >= 2 else None
    s = span(ink[0:4, :].any(axis=0))
    if s: blocked[0:2, s[0]:s[1] + 1] = 1
    s = span(ink[-4:, :].any(axis=0))
    if s: blocked[-2:, s[0]:s[1] + 1] = 1
    s = span(ink[:, 0:4].any(axis=1))
    if s: blocked[s[0]:s[1] + 1, 0:2] = 1
    s = span(ink[:, -4:].any(axis=1))
    if s: blocked[s[0]:s[1] + 1, -2:] = 1
    # the zoomed faces are drawn with OPEN outlines (no line across the head top / chin):
    # close them by connecting the two outline endpoints nearest the top and nearest the bottom
    ys, xs = np.nonzero(ink)
    if len(xs) > 50:
        def endpoint(side_mask, pick_top):
            if not side_mask.any():
                return None
            yy, xx = ys[side_mask], xs[side_mask]
            i = np.argmin(yy) if pick_top else np.argmax(yy)
            return int(xx[i]), int(yy[i])
        left, right = xs < w * 0.5, xs >= w * 0.5
        top_band = ys < h * 0.45
        bot_band = ys > h * 0.55
        for band, pick_top in ((top_band, True), (bot_band, False)):
            a = endpoint(band & left, pick_top); b = endpoint(band & right, pick_top)
            if a and b and abs(a[0] - b[0]) > w * 0.15:
                cv2.line(blocked, a, b, 1, 3)
    field = (blocked * 255).astype(np.uint8)
    mask = np.zeros((h + 2, w + 2), np.uint8)
    for s in [(x, 0) for x in range(w)] + [(x, h - 1) for x in range(w)] + [(0, y) for y in range(h)] + [(w - 1, y) for y in range(h)]:
        if field[s[1], s[0]] == 0 and mask[s[1] + 1, s[0] + 1] == 0:
            cv2.floodFill(field, mask, s, 128, 0, 0, cv2.FLOODFILL_MASK_ONLY | (255 << 8) | 4)
    bg = mask[1:-1, 1:-1] > 0
    alpha = np.where(bg, 0, 255).astype(np.uint8)
    alpha[0:2, :] = alpha[2:3, :]; alpha[-2:, :] = alpha[-3:-2, :]        # undo the wall rows
    alpha[:, 0:2] = alpha[:, 2:3]; alpha[:, -2:] = alpha[:, -3:-2]
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))      # drop specks (label text)
    # keep only components touching the centre region (the character), drop stray text/sparkle bits far away
    n, lab, stats, cent = cv2.connectedComponentsWithStats(alpha, 8)
    if n > 2:
        keep = np.zeros_like(alpha)
        areas = stats[1:, cv2.CC_STAT_AREA]
        main = 1 + int(np.argmax(areas))
        keep[lab == main] = 255
        for i in range(1, n):            # keep decorations (sparkles/hearts) that are reasonably large
            if i != main and stats[i, cv2.CC_STAT_AREA] > 0.01 * areas.max():
                keep[lab == i] = 255
        alpha = keep
    alpha = cv2.GaussianBlur(alpha, (3, 3), 0)
    return alpha


sheets = {k: imread_u(SRC / f'캐릭터 {k}.png') for k in (1, 2, 3, 4)}
tiles = []
for name, (sh, x0, y0, x1, y1) in SPRITES.items():
    img = sheets[sh]
    tile = img[y0:y1, x0:x1]
    alpha = key_alpha(tile)
    ys, xs = np.nonzero(alpha > 10)
    if len(xs):                      # trim to content
        tile = tile[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        alpha = alpha[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    rgba = np.dstack([tile, alpha])
    cv2.imencode('.png', rgba)[1].tofile(str(OUT / f'{name}.png'))
    tiles.append((name, rgba))
    print(f'{name:13s} {rgba.shape[1]}x{rgba.shape[0]}')

# contact sheet on a coloured background to check the keying
cols = 6; cell = 200
rows = (len(tiles) + cols - 1) // cols
sheet = np.full((rows * (cell + 30), cols * cell, 3), (90, 170, 90), np.uint8)
for i, (name, rgba) in enumerate(tiles):
    r, c = divmod(i, cols)
    h, w = rgba.shape[:2]
    s = min((cell - 20) / w, (cell - 20) / h)
    sm = cv2.resize(rgba, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
    y0, x0 = r * (cell + 30) + 10, c * cell + 10
    a = sm[:, :, 3:4] / 255.0
    roi = sheet[y0:y0 + sm.shape[0], x0:x0 + sm.shape[1]]
    sheet[y0:y0 + sm.shape[0], x0:x0 + sm.shape[1]] = (roi * (1 - a) + sm[:, :, :3] * a).astype(np.uint8)
    cv2.putText(sheet, name, (x0, y0 + cell - 2), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1, cv2.LINE_AA)
cv2.imencode('.png', sheet)[1].tofile(str(OUT / '_chosen.png'))
print('->', OUT)
