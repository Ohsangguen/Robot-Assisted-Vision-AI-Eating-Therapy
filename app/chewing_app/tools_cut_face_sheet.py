"""Cut face tiles out of a face sheet (grid of cream tiles separated by thin white gaps) into assets/face/fNN.png,
then upscale each tile with OpenCV dnn_superres (EDSR x4 if available, else FSRCNN x4, else Lanczos) and a light
clean-up for flat cartoon line art.
    python tools_cut_face_sheet.py assets/face_sheet_v2.png [--no-sr]
"""
import os, sys
from pathlib import Path
import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE / 'assets' / 'face'
MODELS = Path(os.environ.get('SR_MODELS', 'sr_models'))      # ASCII path: cv2.dnn cannot open non-ASCII paths
src = Path(sys.argv[1]) if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else HERE / 'assets' / 'face_sheet_v2.png'
use_sr = '--no-sr' not in sys.argv
img = cv2.imdecode(np.fromfile(str(src), dtype=np.uint8), cv2.IMREAD_COLOR)
H, W = img.shape[:2]
print('sheet', W, 'x', H)

# gaps between tiles are white-ish (untinted); tiles are cream (R - B > ~3)
tint = (img[:, :, 2].astype(int) - img[:, :, 0].astype(int)).astype(np.float32)
light = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)


def runs(profile, thr, min_len):
    on = profile > thr
    out, s = [], None
    for i, v in enumerate(on):
        if v and s is None: s = i
        if not v and s is not None:
            if i - s >= min_len: out.append((s, i))
            s = None
    if s is not None and len(on) - s >= min_len: out.append((s, len(on)))
    return out


# gap rows/cols are near-white (gray > 251); tile rows/cols are darker (cream + drawings)
col = 255.0 - light.mean(axis=0); row = 255.0 - light.mean(axis=1)
cols = runs(col, 3.0, W // 14)
rows = runs(row, 3.0, H // 12)
print('grid', len(cols), 'cols x', len(rows), 'rows')
boxes = [(c0, r0, c1 - c0, r1 - r0) for (r0, r1) in rows for (c0, c1) in cols]
for p in OUT.glob('f*.png'):
    p.unlink()
OUT.mkdir(parents=True, exist_ok=True)

sr = None
if use_sr:
    for name, scale in (('EDSR_x4.pb', 4), ('FSRCNN_x4.pb', 4)):
        p = MODELS / name
        if p.exists():
            try:
                sr = cv2.dnn_superres.DnnSuperResImpl_create()
                sr.readModel(str(p))
                sr.setModel(name.split('_')[0].lower(), scale)
                print('super-resolution:', name)
                break
            except Exception as e:
                print('sr load failed', name, e); sr = None


sr2 = None
p2 = MODELS / 'FSRCNN_x2.pb'
if use_sr and p2.exists():
    try:
        sr2 = cv2.dnn_superres.DnnSuperResImpl_create(); sr2.readModel(str(p2)); sr2.setModel('fsrcnn', 2)
        print('second pass: FSRCNN_x2 -> 8x total')
    except Exception as e:
        print('sr2 load failed', e); sr2 = None


def upscale(tile):
    if sr is not None:
        up = sr.upsample(tile)                      # x4 (EDSR)
    else:
        up = cv2.resize(tile, None, fx=4, fy=4, interpolation=cv2.INTER_LANCZOS4)
    if sr2 is not None:
        up = sr2.upsample(up)                       # x2 more (FSRCNN, fast)
    else:
        up = cv2.resize(up, None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4)
    # cartoon clean-up at the final size: smooth flat areas, keep edges crisp
    up = cv2.bilateralFilter(up, 9, 20, 11)
    blur = cv2.GaussianBlur(up, (0, 0), 2.0)
    up = cv2.addWeighted(up, 1.35, blur, -0.35, 0)
    return up


for i, (x, y, w, h) in enumerate(boxes, start=1):
    pad = 3
    tile = img[y + pad:y + h - pad, x + pad:x + w - pad]
    # fill the tile edge with its own median colour so cut gaps/borders don't show
    bg = np.median(tile.reshape(-1, 3), axis=0)
    big = upscale(tile)
    cv2.imencode('.png', big)[1].tofile(str(OUT / f'f{i:02d}.png'))
    if i == 1:
        print('tile', tile.shape[1], 'x', tile.shape[0], '-> upscaled', big.shape[1], 'x', big.shape[0])
print(len(boxes), 'tiles ->', OUT)

# contact sheet
n = len(boxes); cols_n = len(cols)
cell = (160, 100)
sheet = np.full((len(rows) * (cell[1] + 6), cols_n * (cell[0] + 6), 3), 255, np.uint8)
for i in range(n):
    t = cv2.resize(cv2.imdecode(np.fromfile(str(OUT / f'f{i + 1:02d}.png'), np.uint8), cv2.IMREAD_COLOR), cell, interpolation=cv2.INTER_AREA)
    r, c = divmod(i, cols_n)
    y0, x0 = r * (cell[1] + 6), c * (cell[0] + 6)
    sheet[y0:y0 + cell[1], x0:x0 + cell[0]] = t
    cv2.putText(sheet, str(i + 1), (x0 + 4, y0 + 18), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 255), 2)
cv2.imencode('.png', sheet)[1].tofile(str(OUT / '_contact.png'))
