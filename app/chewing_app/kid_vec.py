"""
Exact vector data of the Figma animation frames, and a renderer for it.

assets/figma_vec/<draft>/<상황>.json  (written from the Figma file itself, 2026-11-15):
    frames[24] -> nodes[] in paint order, each: k = layer path ('그림/얼굴/눈 왼쪽'), m = 2x3 matrix to frame coordinates,
    fg = fill outlines + f = [r, g, b, a],  sg = stroke outlines (Figma's own outlined stroke) + s = colour.  Text is glyph outlines.
So nothing here is redrawn by eye: every shape is the designer's path.

parse():  path data -> list of contours (numpy arrays, already in frame coordinates), cubic/quadratic curves flattened.
draw():   fills the contours with sub-pixel anti-aliasing (cv2, 1/16 px).
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import cv2
import numpy as np

VEC_DIR = Path(__file__).resolve().parent / 'assets' / 'figma_vec'
SHIFT = 4
_TOK = re.compile(r'[MLCQZ]|-?\d*\.?\d+(?:e-?\d+)?', re.I)


def _contours(d: str, m, seg: int = 14):
    """SVG path data (absolute M/L/C/Q/Z) -> list of (N, 2) arrays in frame coordinates."""
    tok = _TOK.findall(d)
    out, cur, i = [], [], 0
    t = np.linspace(0, 1, seg + 1)[1:, None]
    while i < len(tok):
        c = tok[i].upper(); i += 1
        if c == 'M':
            if len(cur) > 1:
                out.append(cur)
            cur = [(float(tok[i]), float(tok[i + 1]))]; i += 2
        elif c == 'L':
            cur.append((float(tok[i]), float(tok[i + 1]))); i += 2
        elif c == 'C':
            p0 = np.array(cur[-1]); p1, p2, p3 = (np.array((float(tok[i + k]), float(tok[i + k + 1]))) for k in (0, 2, 4)); i += 6
            pts = (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3
            cur.extend(map(tuple, pts))
        elif c == 'Q':
            p0 = np.array(cur[-1]); p1, p2 = (np.array((float(tok[i + k]), float(tok[i + k + 1]))) for k in (0, 2)); i += 4
            pts = (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2
            cur.extend(map(tuple, pts))
        elif c == 'Z':
            if len(cur) > 1:
                out.append(cur)
            cur = [cur[0]] if cur else []
    if len(cur) > 1:
        out.append(cur)
    M = np.array(m, np.float64)
    return [np.asarray(c, np.float64) @ M[:, :2].T + M[:, 2] for c in out]


def _area(c):
    x, y = c[:, 0], c[:, 1]
    return float(np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)))


class Shape:
    __slots__ = ('key', 'kind', 'cont', 'bgr', 'alpha', 'sig', 'mode', 'tag', 'idx', 'inner')

    def __init__(self, key, kind, cont, rgba, nonzero=True):
        self.key, self.kind, self.cont = key, kind, cont
        self.tag = self.idx = self.inner = None            # tag: 'dot' (rice-grain counter) / 'count' (the '5/8' text)
        sg = [_area(c) > 0 for c in cont]
        # 'eo' even-odd in one call / 'each' = union of same-direction contours / 'mask' = outer contours minus opposite-direction holes
        self.mode = 'eo' if (not nonzero or len(cont) == 1) else ('each' if all(sg) or not any(sg) else ('mask', sg, sum(sg) * 2 >= len(sg)))
        self.bgr = (int(rgba[2]), int(rgba[1]), int(rgba[0])); self.alpha = float(rgba[3])
        self.sig = tuple(len(c) for c in cont)                     # same signature in two frames -> the points can be interpolated


def load_state(draft: str, state: str):
    """-> (frame w, frame h, [frame0 shapes, frame1 shapes, ...])  shapes are in paint order."""
    D = json.loads((VEC_DIR / draft / f'{state}.json').read_text(encoding='utf-8'))
    frames = []
    for fr in sorted(D['frames'], key=lambda f: f['num']):
        shapes, seen, dot_i = [], {}, 0
        for n in fr['nodes']:
            tag = 'dot' if '밥알 횟수' in n['k'] else ('count' if re.fullmatch(r'\d+\s*/\s*\d+', n.get('chars') or '') else None)
            if tag == 'dot':
                dot_i += 1
            for kind, geo, colr in (('f', n.get('fg'), n.get('f')), ('s', n.get('sg'), n.get('s'))):
                if not geo or not colr:
                    continue
                cont = [c for g in geo for c in _contours(g['d'], n['m'])]
                if not cont:
                    continue
                base = f"{n['k']}|{kind}"; seen[base] = seen.get(base, 0) + 1
                sh = Shape(f'{base}#{seen[base]}', kind, cont, colr, any(g.get('r') != 'EVENODD' for g in geo))
                sh.tag = tag
                if tag == 'dot':
                    sh.idx = dot_i - 1
                    sh.inner = [c for d in (n.get('vp') or []) for c in _contours(d, n['m'])] or None
                shapes.append(sh)
        frames.append(shapes)
    return float(D['frames'][0]['w']), float(D['frames'][0]['h']), frames


def load_all(draft: str):
    """All situations of a draft: {name: (w, h, frames)}.  Parsing takes several seconds, so the result is kept next to the data
    (figma_vec/<draft>.cache.pkl) and rebuilt only when a JSON file is newer."""
    import pickle
    files = sorted((VEC_DIR / draft).glob('*.json'))
    cache = VEC_DIR / f'{draft}.cache.pkl'
    stamp = [(p.name, p.stat().st_mtime_ns, p.stat().st_size) for p in files]
    if cache.exists():
        try:
            with open(cache, 'rb') as f:
                got = pickle.load(f)
            if got.get('stamp') == stamp:
                return got['states']
        except Exception:
            pass
    st = {p.stem: load_state(draft, p.stem) for p in files}
    try:
        with open(cache, 'wb') as f:
            pickle.dump({'stamp': stamp, 'states': st}, f, protocol=pickle.HIGHEST_PROTOCOL)
    except OSError:
        pass
    return st


def cached(draft: str) -> bool:
    return (VEC_DIR / f'{draft}.cache.pkl').exists()


def available(draft: str) -> bool:
    return (VEC_DIR / draft / '대기.json').exists()


def states(draft: str):
    return sorted(p.stem for p in (VEC_DIR / draft).glob('*.json'))


def draw(img, shapes, scale: float, ox: float = 0.0, oy: float = 0.0, skip=None, lt=cv2.LINE_AA):
    """Paint shapes onto img (BGR). scale = output px per frame unit; (ox, oy) = where the frame's corner goes."""
    k = 1 << SHIFT
    for s in shapes:
        if skip and skip(s):
            continue
        polys = [np.round((c * scale + (ox, oy)) * k).astype(np.int32) for c in s.cont]
        if s.alpha <= 0.004:
            continue
        if s.alpha >= 0.999 and s.mode == 'eo':
            cv2.fillPoly(img, polys, s.bgr, lt, SHIFT)
        elif s.alpha >= 0.999 and s.mode == 'each':
            for p in polys:
                cv2.fillPoly(img, [p], s.bgr, lt, SHIFT)
        else:
            _masked(img, polys, s, k, lt)
    return img


def render(shapes, W: int, H: int, scale: float, ox: float = 0.0, oy: float = 0.0, ss: int = 3, skip=None):
    """Exact-coverage picture: paint without edge smoothing at ss times the size, then average down.
    (cv2's own smoothed fill makes every shape about half a pixel fatter, which is visible against the Figma export.)"""
    big = np.zeros((H * ss, W * ss, 3), np.uint8)
    draw(big, shapes, scale * ss, ox * ss, oy * ss, skip, cv2.LINE_8)
    return cv2.resize(big, (W, H), interpolation=cv2.INTER_AREA)


def _masked(img, polys, s, k, lt=cv2.LINE_AA):
    """Shapes that need more than one plain fill: holes cut by opposite-direction contours, or see-through paint."""
    H, W = img.shape[:2]
    allp = np.concatenate(polys)
    x0, y0 = np.maximum(allp.min(0) // k - 2, 0); x1, y1 = np.minimum(allp.max(0) // k + 3, (W, H))
    if x1 <= x0 or y1 <= y0:
        return
    off = np.array((x0 * k, y0 * k), np.int32)
    roi = img[y0:y1, x0:x1]
    hard = lt == cv2.LINE_8                              # the supersampled path: 8-bit OpenCV operations only (float blending here cost 0.1-0.5 s per frame)
    opaque = s.alpha >= 0.999
    if hard and s.mode in ('eo', 'each'):
        dst = roi.copy()
        if s.mode == 'eo':
            cv2.fillPoly(dst, [p - off for p in polys], s.bgr, lt, SHIFT)
        else:
            for p in polys:
                cv2.fillPoly(dst, [p - off], s.bgr, lt, SHIFT)
        cv2.addWeighted(dst, s.alpha, roi, 1.0 - s.alpha, 0, dst=roi)
        return
    mask = np.zeros((y1 - y0, x1 - x0), np.uint8)
    if s.mode == 'eo':
        cv2.fillPoly(mask, [p - off for p in polys], 255, lt, SHIFT)
    elif s.mode == 'each':
        for p in polys:
            cv2.fillPoly(mask, [p - off], 255, lt, SHIFT)
    else:
        _, sg, pos = s.mode
        for p, g in zip(polys, sg):
            if g == pos:
                cv2.fillPoly(mask, [p - off], 255, lt, SHIFT)
        for p, g in zip(polys, sg):
            if g != pos:
                cv2.fillPoly(mask, [p - off], 0, lt, SHIFT)
    if hard:
        solid = np.empty_like(roi)
        cv2.rectangle(solid, (0, 0), (roi.shape[1], roi.shape[0]), s.bgr, -1)
        if opaque:
            cv2.copyTo(solid, mask, roi)
        else:
            dst = roi.copy()
            cv2.copyTo(solid, mask, dst)
            cv2.addWeighted(dst, s.alpha, roi, 1.0 - s.alpha, 0, dst=roi)
        return
    a = (mask.astype(np.float32) * (s.alpha / 255.0))[..., None]
    roi[:] = (roi * (1 - a) + np.array(s.bgr, np.float32) * a + 0.5).astype(np.uint8)


def clone(s, cont=None, alpha=None):
    n = Shape.__new__(Shape)
    for a in Shape.__slots__:
        setattr(n, a, getattr(s, a))
    if cont is not None:
        n.cont = cont
    if alpha is not None:
        n.alpha = alpha
    return n


def _mid(s):
    return np.concatenate(s.cont).mean(0)


def travel(a, b) -> float:
    """Largest distance (frame units) any layer present in both lists has to move to get from a to b."""
    bm = {s.key: s for s in b}
    d = [float(np.abs(_mid(s) - _mid(bm[s.key])).max()) for s in a
         if s.tag is None and s.key in bm and bm[s.key].sig == s.sig and s.alpha > 0.5 and bm[s.key].alpha > 0.5]
    return max(d) if d else 0.0


def blend(a, b, t: float, jump: float | None = None, seq: bool = False):
    """Go from shape list a to shape list b.  Layers present in both with the same outline structure move point by point;
    a layer only in a fades out, a layer only in b fades in (kept at b's depth).
    jump: a layer that would have to move further than this, measured against how the biggest layer (the head) moves, is treated
    as two layers (fade) instead of being slid across the picture."""
    if t <= 0.001:
        return a
    if t >= 0.999:
        return b
    bm = {s.key: s for s in b}
    out, done = [], {}
    ref = 0.0
    fo, fi = 1.0 - t, t
    if seq:            # layers that cannot move into each other (open eye -> smiling eye): the old one leaves first, the new one arrives after, so two are never both half visible
        u = min(1.0, t / 0.55); fo = 1.0 - u * u * (3 - 2 * u)
        u = max(0.0, (t - 0.45) / 0.55); fi = u * u * (3 - 2 * u)
    if jump is not None:
        best = 0.0
        for s in a:
            o = bm.get(s.key)
            if o is not None and o.sig == s.sig and not s.key.endswith('배경|f#1'):
                ext = float(np.ptp(s.cont[0], 0).max())
                if ext > best:
                    best, ref = ext, _mid(o) - _mid(s)
    for s in a:
        o = bm.get(s.key)
        if o is not None and o.sig == s.sig and s.key not in done and (jump is None or np.abs(_mid(o) - _mid(s) - ref).max() <= jump):
            n = clone(o, [ca + (cb - ca) * t for ca, cb in zip(s.cont, o.cont)], s.alpha + (o.alpha - s.alpha) * t)
            n.bgr = tuple(int(round(x + (y - x) * t)) for x, y in zip(s.bgr, o.bgr))
            done[s.key] = n; out.append(n)
        else:
            out.append(clone(s, alpha=s.alpha * fo))
    pos = 0
    for s in b:
        n = done.get(s.key)
        if n is not None:
            pos = next(i for i, x in enumerate(out) if x is n) + 1
        else:
            out.insert(pos, clone(s, alpha=s.alpha * fi)); pos += 1
    return out
