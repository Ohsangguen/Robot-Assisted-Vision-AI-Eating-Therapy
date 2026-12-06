"""
Boxes around the foods of today's menu, in the live picture.

detector : YOLO-World (models/yolov8s-worldv2.pt, Ultralytics, AGPL-3.0) asked for the menu's foods by name.  The model reads English, so every
           camera class has a few English descriptions (PROMPTS); a box is shown under the menu's own Korean name ('대창구이').
           Measured on this PC (2026-11-18, daechang video): about 0.4 s a picture at 480 px, so it runs in its own process about once a second.
tracker  : between two detections every box follows the picture by optical flow (median movement of corner points inside the box), so the
           boxes stay on the food at the camera's frame rate.

What it is and is not: the boxes show WHERE the menu's foods are.  They do not decide which food went into the mouth and do not measure the
amount.

Setup check (start of the meal, before eating; user, 2026-11-18: 'a first step that checks the setting, the bowls or the tray'):
  1st  the table is looked at SETUP_N times at a larger picture size; only things found in at least SETUP_VOTE of the looks are kept (one look alone is not trusted)
  2nd  each kept box is cut out and named again by a different model (CLIP) among the menu's foods and the non-menu things; the two must agree
  ->   agreed boxes are 'confirmed' and locked: during the meal they are only followed, and corrected by the once-a-second detections;
       boxes that failed the 2nd check are shown with '?'; menu foods that were not found are listed so that the table can be rearranged.
  Tray and bowls are reported too (found / not found).  All thresholds are first settings.

Checked by eye on one video only: cans, bottles and sauce bowls are found reliably (score 0.6-0.9); 대창 and 김치 are found with low
scores (0.1-0.3) and sometimes missed.  The descriptions in PROMPTS are first guesses for the other foods, not checked.
"""
from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Optional

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
import sys as _sys
if str(HERE / 'pinn') not in _sys.path:
    _sys.path.insert(0, str(HERE / 'pinn'))
MODEL = HERE / 'models' / 'yolov8s-worldv2.pt'
PROMPTS = {
    '밥': ['bowl of white rice', 'cooked rice'], '죽': ['bowl of porridge', 'rice porridge'], '두부': ['tofu'], '요거트': ['yogurt cup'],
    '계란': ['fried egg', 'boiled egg', 'rolled omelette'], '바나나': ['banana'], '빵': ['bread'],
    '김치': ['kimchi', 'red spicy cabbage', 'red vegetable side dish'], '나물': ['seasoned vegetables', 'green vegetable side dish'],
    '생선': ['grilled fish'], '면': ['noodles', 'noodle bowl'], '고기': ['grilled meat', 'braised meat', 'shredded meat side dish'],
    '대창': ['grilled sausage', 'grilled intestine'], '오징어': ['squid'], '견과': ['nuts'], '당근': ['carrot'],
    '샤인머스켓': ['green grapes'], '포도': ['grapes'], '딸기': ['strawberry'], '귤': ['tangerine'], '사과': ['apple'], '떡': ['rice cake'], '과자': ['cookie', 'cracker'],
}
DRINK_PROMPTS = ['beverage can', 'bottle', 'cup', 'glass of water']
OTHER_PROMPTS = ['sauce bowl', 'empty plate', 'spoon', 'chopsticks', 'food tray', 'rice bowl', 'soup bowl', 'plate', 'wooden spoon', 'ladle']   # things on the table that are not on the menu: found too, so that they are not
UTENSIL_WORDS = {'spoon': 'spoon', 'wooden spoon': 'spoon', 'ladle': 'spoon', 'chopsticks': 'chopsticks'}      # YOLO-World word -> utensil
UTENSIL_KO = {'spoon': '숟가락', 'chopsticks': '젓가락'}
SPOON_PROMPTS = ['food on a spoon', 'food held by chopsticks']             # the food on its way to the mouth, wherever the utensil is
MIN_SCORE = {'food': 0.08, 'drink': 0.30, 'other': 0.08, 'spoon': 0.10}                   # mistaken for a menu item (a glass sauce dish was called a cup), then left out
COLORS = {'food': (60, 220, 255), 'drink': (255, 190, 80)}                 # BGR
CONTAINERS = {'food tray': '식판', 'rice bowl': '밥그릇', 'soup bowl': '국그릇', 'plate': '접시', 'empty plate': '접시', 'sauce bowl': '종지'}
SETUP_N, SETUP_VOTE, SETUP_IMGSZ = 5, 0.6, 640          # setup check: this many looks at the table; a thing must be found in this share of them


def labels_from_menu(mres: Optional[dict]) -> Dict[str, dict]:
    """menu.candidates(...) -> {Korean label: dict(kind, prompts)}.  Without a menu: every camera class under its own name."""
    out = {}
    if mres:
        for d in mres.get('details', []):
            if d.get('level') == 'drink':
                out[d['menu']] = dict(kind='drink', prompts=DRINK_PROMPTS)
            elif d.get('cls') in PROMPTS:
                from food_planner import FOOD_TABLE
                out.setdefault(d['menu'], dict(kind='food', prompts=PROMPTS[d['cls']], cls=d['cls'], utensil=d.get('utensil'), tier=FOOD_TABLE.get(d['cls'], (0,))[0]))
            elif d.get('ref') and d['menu'] not in out:               # a menu food without a camera class (젓갈): still a food to find and to name
                out[d['menu']] = dict(kind='food', prompts=['side dish'], cls=None, utensil=d.get('utensil'), tier=3)
    else:
        for k in ('밥', '김치', '고기', '나물', '면'):
            out[k] = dict(kind='food', prompts=PROMPTS[k], cls=k, utensil=None, tier=0)
        out['음료'] = dict(kind='drink', prompts=DRINK_PROMPTS)
    out['_other'] = dict(kind='other', prompts=OTHER_PROMPTS)
    out['_spoon'] = dict(kind='spoon', prompts=SPOON_PROMPTS)
    return out


def _iou(a, b):
    x0, y0, x1, y1 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    i = max(0.0, x1 - x0) * max(0.0, y1 - y0)
    return i / max(1e-6, (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i)


def _inside(a, b):                      # share of a that lies in b
    x0, y0, x1, y1 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    return max(0.0, x1 - x0) * max(0.0, y1 - y0) / max(1e-6, (a[2] - a[0]) * (a[3] - a[1]))


class FoodBoxDetector:
    def __init__(self, labels: Dict[str, dict], imgsz: int = 480, threads: int = 2):
        import torch
        from ultralytics import YOLOWorld
        torch.set_num_threads(threads)
        import ultralytics.utils.torch_utils as _tu                         # ultralytics sets the thread count back to 8 at its first predict (select_device):
        _tu.NUM_THREADS = threads                                           # the detector then took 8 cores and the camera loop fell from 14 to 6 fps (measured 2026-11-18)
        if (Path.home() / '.cache' / 'clip' / 'ViT-B-32.pt').exists():      # ultralytics looks for CLIP in ./weights/clip of whatever folder the program was started in
            import ultralytics.nn.text_model as _tm                         # and downloads 338 MB again when it is not there: use the copy already on this PC
            _tm.WEIGHTS_DIR = Path.home() / '.cache'
        self.labels, self.imgsz = labels, imgsz
        self.prompts = [(p, k) for k, v in labels.items() for p in v['prompts']]
        self.model = YOLOWorld(str(MODEL))
        self.model.set_classes([p for p, _ in self.prompts])          # the text encoder runs once here (15 s; minutes on the very first run)
        self._clip = None

    def detect(self, frame_bgr, imgsz: Optional[int] = None, keep_other: bool = False) -> List[tuple]:
        """-> [(label, kind, score, (x0, y0, x1, y1))] in the picture's own pixels.  keep_other: also the non-menu things, under their English name."""
        H, W = frame_bgr.shape[:2]
        r = self.model.predict(frame_bgr, conf=0.05, imgsz=imgsz or self.imgsz, verbose=False)[0]
        raw = []
        for b in r.boxes:
            p, lab = self.prompts[int(b.cls[0])]; kind = self.labels[lab]['kind']; sc = float(b.conf[0]); box = tuple(float(v) for v in b.xyxy[0].tolist())
            if sc < MIN_SCORE[kind] or ((box[2] - box[0]) * (box[3] - box[1]) > 0.45 * W * H and p != 'food tray'):
                continue
            if kind == 'spoon':                                       # asked for separately (spoon_food_box); never a table box
                continue
            raw.append((p if kind == 'other' else lab, kind, sc, box))
        raw.sort(key=lambda d: -d[2]); keep = []
        for d in raw:                                                 # one box per thing: the best-scoring one wins where two overlap
            if all(_iou(d[3], k[3]) < 0.55 for k in keep if not {d[1], k[1]} == {'other', 'food'}):      # a non-menu thing only takes the place of a drink, never of a food
                keep.append(d)
        out = []
        for d in keep:                                                # a box that is mostly a container of two or more other boxes of the same food is dropped
            inner = [k for k in keep if k is not d and k[0] == d[0] and _inside(k[3], d[3]) > 0.8]
            if (len(inner) < 2 and d[1] != 'other') or (keep_other and d[1] == 'other'):
                out.append(d)
        return out

    # ------------------------------------------------ setup check
    def _clip_names(self, crops_bgr):
        """2nd check: name each cut-out again with CLIP (ViT-B/32, the same file YOLO-World's text side uses) among menu foods and non-menu things."""
        import torch, clip
        from PIL import Image
        if self._clip is None:
            model, pre = clip.load('ViT-B/32', device='cpu'); names = []; rows = []
            groups = [(k, v['prompts']) for k, v in self.labels.items() if v['kind'] not in ('other', 'spoon')] + [('_other', OTHER_PROMPTS + ['a hand', 'a person', 'a table', 'clothes'])]
            with torch.no_grad():
                for k, ps in groups:
                    e = model.encode_text(clip.tokenize([f'a photo of {p}' for p in ps])).float(); rows.append(e / e.norm(dim=-1, keepdim=True)); names.append(k)
            self._clip = (model, pre, names, rows)
        model, pre, names, rows = self._clip; out = []
        with torch.no_grad():
            for c in crops_bgr:
                e = model.encode_image(pre(Image.fromarray(c[:, :, ::-1])).unsqueeze(0)).float(); e = e / e.norm(dim=-1, keepdim=True)
                sim = torch.stack([(e @ r.T).max() for r in rows]); p = (100 * sim).softmax(0)
                k = int(p.argmax()); out.append((names[k], float(p[k])))
        return out

    def bite_probs(self, crops_bgr) -> Optional[Dict[str, float]]:
        """What is on its way to the mouth: CLIP on the hand-to-mouth crops, mean over the crops.  -> {menu label or '_other': share}."""
        import torch
        from PIL import Image
        crops_bgr = [c for c in crops_bgr if c is not None]
        if not crops_bgr:
            return None
        self._clip_names(crops_bgr[:1])                                # loads the model and the text side once
        model, pre, names, rows = self._clip; acc = None
        with torch.no_grad():
            for c in crops_bgr:
                e = model.encode_image(pre(Image.fromarray(c[:, :, ::-1])).unsqueeze(0)).float(); e = e / e.norm(dim=-1, keepdim=True)
                p = (100 * torch.stack([(e @ r.T).max() for r in rows])).softmax(0); acc = p if acc is None else acc + p
        acc = acc / len(crops_bgr)
        return {n: float(v) for n, v in zip(names, acc)}

    # ------------------------------------------------ reference pictures of today's foods
    def _embed(self, imgs_bgr):
        import torch
        from PIL import Image
        if self._clip is None:
            self._clip_names([np.zeros((32, 32, 3), np.uint8)])            # loads the model once
        model, pre = self._clip[0], self._clip[1]
        with torch.no_grad():
            e = model.encode_image(torch.stack([pre(Image.fromarray(np.ascontiguousarray(i[:, :, ::-1]))) for i in imgs_bgr])).float()
        return (e / e.norm(dim=-1, keepdim=True)).numpy()

    @staticmethod
    def _tiles(img, n=4, frac=0.35):
        H, W = img.shape[:2]; th, tw = max(8, int(H * frac)), max(8, int(W * frac))
        return [img[y:y + th, x:x + tw] for y in np.linspace(0, H - th, n).astype(int) for x in np.linspace(0, W - tw, n).astype(int)]

    def build_refs(self, frame_bgr, foods: Dict[str, list], other: list) -> List[str]:
        """Reference pictures from one frame of today's table: foods = {menu label: [boxes]}, other = [boxes of things that are not menu food:
        face, hand, clothes, bowls, cans, background].  Each box is cut into 4 x 4 overlapping pieces (0.35 of its size) + the whole box and every
        piece is kept as a CLIP image vector.  -> the labels that now have references.
        Why: asking by words ('kimchi') read sauce and lips as kimchi; comparing with the actual kimchi and the actual daechang on this table
        separated the three intakes of the daechang video (share of kimchi-like pieces 0.00 / 0.19 / 0.02 for daechang / daechang+kimchi / daechang)."""
        H, W = frame_bgr.shape[:2]
        cut = lambda b: frame_bgr[max(0, int(b[1])):min(H, int(b[3])), max(0, int(b[0])):min(W, int(b[2]))]
        self.refs = {}; self.ref_lab = {}
        for lab, boxes in list(foods.items()) + [('_other', other)]:
            imgs = [t for b in boxes for c in [cut(b)] if c.size and min(c.shape[:2]) >= 24 for t in self._tiles(c) + [c]]
            if imgs:
                self.refs[lab] = self._embed(imgs)
                px = np.concatenate([self._lab(cut(b)) for b in boxes if cut(b).size])            # colours of this food on this table (spoon method)
                self.ref_lab[lab] = px[np.random.RandomState(0).choice(len(px), min(len(px), 1500), replace=False)]
        return [k for k in self.refs if k != '_other']

    def ref_shares(self, crops_bgr) -> Optional[Dict[str, float]]:
        """Share of the pieces of the crops (4 x 4 pieces each) that look most like each food's references (mean of the three most similar
        reference pieces), '_other' included.  None when there are no references."""
        refs = getattr(self, 'refs', None); crops_bgr = [c for c in crops_bgr if c is not None]
        if not refs or '_other' not in refs or len(refs) < 2 or not crops_bgr:
            return None
        names = list(refs); acc = np.zeros(len(names)); n = 0
        for c in crops_bgr:
            for e in self._embed(self._tiles(c)):
                acc[int(np.argmax([np.sort(refs[k] @ e)[-3:].mean() for k in names]))] += 1; n += 1
        return {k: float(v / n) for k, v in zip(names, acc)}

    # ------------------------------------------------ the utensil itself
    def detect_utensils(self, frame_bgr) -> List[tuple]:
        """Spoons and chopsticks in the picture -> [(kind 'spoon' | 'chopsticks', score, box)].
        Two detectors, because neither is enough alone (porridge video, ten frames, 2026-11-18): YOLO-World asked by words finds the wooden spoon while
        it scoops (0.3-0.55) and COCO YOLOv8n has a 'spoon' class (0.25-0.66); both lose it when it is held level at the mouth, and chopsticks
        are found only weakly (COCO calls them fork or knife).  UtensilTracker fills the gaps by following the hand that holds it."""
        H, W = frame_bgr.shape[:2]; out = []
        for b in self.model.predict(frame_bgr, conf=0.04, imgsz=SETUP_IMGSZ, verbose=False)[0].boxes:
            p = self.prompts[int(b.cls[0])][0]; k = UTENSIL_WORDS.get(p); sc = float(b.conf[0])
            if k and sc >= (0.12 if k == 'chopsticks' else 0.15 if p == 'ladle' else 0.10):
                out.append((k, sc, tuple(float(v) for v in b.xyxy[0].tolist())))
        if getattr(self, '_coco', None) is None:
            try:
                from ultralytics import YOLO
                self._coco = YOLO(str(HERE / 'models' / 'yolov8n.pt'))
            except Exception as e:
                print('[utensil] COCO model not available:', e); self._coco = False
        if self._coco:
            for b in self._coco.predict(frame_bgr, conf=0.08, imgsz=SETUP_IMGSZ, verbose=False)[0].boxes:
                n = self._coco.names[int(b.cls[0])]; sc = float(b.conf[0])
                if n == 'spoon' and sc >= 0.20:
                    out.append(('spoon', sc, tuple(float(v) for v in b.xyxy[0].tolist())))
                elif n in ('fork', 'knife') and sc >= 0.25:
                    out.append(('chopsticks', sc, tuple(float(v) for v in b.xyxy[0].tolist())))
        return [d for d in out if (d[2][2] - d[2][0]) * (d[2][3] - d[2][1]) < 0.15 * W * H]

    # ------------------------------------------------ the spoon method: find the food on the utensil, compare its colours
    @staticmethod
    def _lab(img_bgr, n: int = 48):
        return cv2.cvtColor(cv2.resize(img_bgr, (n, n), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)

    SPOON_NEAR = 1.1                    # face lengths from the mouth within which the food on the utensil is looked for (in the last second before the intake)

    def spoon_food_box(self, frame_bgr, mouth_xy, face_len: float, near: Optional[float] = None):
        """The food on a spoon or between chopsticks near the mouth: YOLO-World asked for 'food on a spoon' / 'food held by chopsticks';
        of the answers the best-scoring small one (< 3 % of the picture) whose centre is within 3 face lengths of the mouth.
        (A spoon resting in the other hand and the plate also answer to these words: they are larger or further away.)  -> (box, score) or None."""
        H, W = frame_bgr.shape[:2]; best = None
        r = self.model.predict(frame_bgr, conf=0.05, imgsz=SETUP_IMGSZ, verbose=False)[0]
        for b in r.boxes:
            if self.labels[self.prompts[int(b.cls[0])][1]]['kind'] not in ('spoon', 'food'):      # the spoonful is sometimes named as a menu food instead ('rice porridge')
                continue
            sc = float(b.conf[0]); x0, y0, x1, y1 = [float(v) for v in b.xyxy[0].tolist()]
            if sc < 0.08 or (x1 - x0) * (y1 - y0) > 0.03 * W * H:
                continue
            d = float(np.hypot((x0 + x1) / 2 - mouth_xy[0], (y0 + y1) / 2 - mouth_xy[1])) / face_len
            if d > (near or self.SPOON_NEAR):                                  # the NEAREST one to the mouth, not the best-scoring: a spoon resting in the
                continue                                             # other hand scores higher but is further away (porridge video)
            if best is None or d < best[2]:
                best = ((x0, y0, x1, y1), sc, d)
        return None if best is None else best[:2]

    def color_shares(self, crop_bgr) -> Optional[Dict[str, float]]:
        """Share of the crop's pixels whose colour (Lab, lightness at half weight) is nearest to each food's reference pixels (mean distance to
        the 7 nearest of 1500 samples), '_other' included.  Porridge video, 5 mouthfuls found: the largest share was the right food 5 / 5
        (white porridge x3, kimchi, orange porridge).  It cannot tell a mixed mouthful: the brown of a wooden spoon reads as braised meat and
        two red side dishes read as each other.  Foods of one colour (two kinds of greens) will not be told apart either."""
        ref = getattr(self, 'ref_lab', None)
        if not ref or '_other' not in ref or len(ref) < 2 or crop_bgr is None or crop_bgr.size == 0:
            return None
        Q = self._lab(crop_bgr); names = list(ref); w = np.array([0.5, 1.0, 1.0], np.float32); D = []
        for k in names:
            d = (((Q[:, None, :] - ref[k][None, :, :]) ** 2) * w).sum(2); D.append(np.sort(np.partition(d, 7, axis=1)[:, :7], axis=1).mean(1))
        win = np.argmin(np.stack(D, 1), 1)
        return {k: float((win == i).mean()) for i, k in enumerate(names)}

    def look(self, crops_bgr, frames=None) -> Optional[dict]:
        """One answer for 'what is going into the mouth'.
          1. reference pictures on the hand-to-mouth crops (a piece held in the hand is large enough for this): kind 'ref' when a food is found;
          2. else, with frames = [(frame, mouth_xy, face_len)]: the spoon method - find the food on the utensil, compare colours: kind 'spoon';
          3. else by words: kind 'text'."""
        r = self.ref_shares(crops_bgr)
        if r is not None and any(v >= 0.08 for k, v in r.items() if k != '_other'):
            return dict(kind='ref', p=r)
        acc, n, boxes = {}, 0, []
        for item in frames or []:
            fr, mouth, fl = item[:3]; tip = item[3] if len(item) > 3 else None
            if tip is not None:                                   # the tracked utensil tip is known: look for the food right there, else take a square at the tip
                b = self.spoon_food_box(fr, tip, fl, near=0.9) or ((tip[0] - 0.3 * fl, tip[1] - 0.3 * fl, tip[0] + 0.3 * fl, tip[1] + 0.3 * fl), 0.0)
            else:
                b = self.spoon_food_box(fr, mouth, fl)
            if b is None:
                continue
            x0, y0, x1, y1 = [int(v) for v in b[0]]; sh = self.color_shares(fr[max(0, y0):y1, max(0, x0):x1])
            if sh is None:
                continue
            n += 1; boxes.append(b)
            for k, v in sh.items():
                acc[k] = acc.get(k, 0.0) + v
        if n:
            return dict(kind='spoon', p={k: v / n for k, v in acc.items()}, boxes=boxes)
        if r is not None:
            return dict(kind='ref', p=r)
        r = self.bite_probs(crops_bgr)
        return None if r is None else dict(kind='text', p=r)

    def setup(self, frames_bgr) -> dict:
        """Several looks at the table -> dict(items=[...], missing=[menu foods not confirmed], containers=[Korean names], n=looks).
        item: dict(label, kind, box, score, votes, clip, clip_p, status 'confirmed' | 'uncertain')."""
        n = len(frames_bgr); groups = []
        for fr in frames_bgr:
            for lab, kind, sc, box in self.detect(fr, SETUP_IMGSZ, keep_other=True):
                g = next((g for g in groups if g['label'] == lab and _iou(np.median(g['boxes'], 0), box) > 0.45), None)
                if g is None:
                    g = dict(label=lab, kind=kind, boxes=[], scores=[]); groups.append(g)
                g['boxes'].append(box); g['scores'].append(sc)
        kept = [g for g in groups if len(g['boxes']) >= SETUP_VOTE * n]
        containers = sorted({CONTAINERS[g['label']] for g in kept if g['kind'] == 'other' and g['label'] in CONTAINERS})
        cand = [g for g in kept if g['kind'] != 'other']; fr = frames_bgr[-1]; H, W = fr.shape[:2]; crops = []
        for g in cand:
            x0, y0, x1, y1 = np.median(g['boxes'], 0); px, py = 0.05 * (x1 - x0), 0.05 * (y1 - y0)
            crops.append(fr[max(0, int(y0 - py)):min(H, int(y1 + py)), max(0, int(x0 - px)):min(W, int(x1 + px))])
        try:
            names = self._clip_names(crops) if crops else []
        except Exception as e:                                        # no 2nd check possible: say so, do not pretend
            print('[food boxes] 2nd check (CLIP) not available:', e); names = [(None, 0.0)] * len(crops)
        items = []
        for g, (cn, cp) in zip(cand, names):
            sc = float(np.mean(g['scores'])); ok = cn == g['label'] or (g['kind'] == 'drink' and sc >= 0.5)
            items.append(dict(label=g['label'], kind=g['kind'], box=tuple(float(v) for v in np.median(g['boxes'], 0)), score=sc, votes=len(g['boxes']),
                              clip=cn, clip_p=round(cp, 2), status='confirmed' if ok else 'uncertain'))
        want = [k for k, v in self.labels.items() if v['kind'] not in ('other', 'spoon')]
        return dict(items=items, missing=[k for k in want if not any(i['label'] == k and i['status'] == 'confirmed' for i in items)], containers=containers, n=n)


def setup_text(res: dict) -> List[str]:
    """The setup check in words, for the screen and the log."""
    ok = {}; unsure = {}
    for i in res['items']:
        d = ok if i['status'] == 'confirmed' else unsure; d[i['label']] = d.get(i['label'], 0) + 1
    lines = ['세팅 확인  ' + ('  '.join(f'{k} {v}곳' for k, v in ok.items()) or '확인된 음식 없음')]
    if res['missing']:
        lines.append('못 찾음: ' + ', '.join(res['missing']) + '  (카메라에 보이게 놓아 주세요)')
    if unsure:
        lines.append('불확실(?): ' + ', '.join(unsure))
    lines.append('그릇: ' + (', '.join(res['containers']) if res['containers'] else '식판·그릇을 찾지 못함'))
    return lines


class BoxTracker:
    """Keeps the boxes on the food between detections.
    Boxes from the setup check are locked: they stay through eight detections without them (a hand or an arm is often in the way).
    A box that appears later is shown only after three detections in a row and is dropped after three without it."""
    def __init__(self, flow_width: int = 320):          # 480 cost 10 ms a frame in the live loop
        self.tracks: List[dict] = []
        self.flow_width = flow_width
        self._prev = None
        self.summary: List[str] = []
        self.locked = False
        self.note: Optional[str] = None                  # one more line for the screen (BiteFood.text())
        self.held: List[tuple] = []                      # HeldFood.shown(): what each hand holds, drawn on the hand
        self.utensils: List[dict] = []                   # UtensilTracker.tips(): spoon / chopsticks being held

    def lock(self, res: dict):
        self.tracks = [dict(label=i['label'], kind=i['kind'], score=i['score'], box=np.array(i['box'], np.float64), miss=0, hits=9, locked=True, status=i['status'], pinned=bool(i.get('pinned'))) for i in res['items']]      # pinned: pointed at by a person, kept even when the detector never finds it
        self.summary = setup_text(res); self.locked = True

    def detections(self, dets):
        used = set()
        for tr in self.tracks:
            best, bi = 0.3, None
            for i, d in enumerate(dets):
                if i in used or d[0] != tr['label']:
                    continue
                v = _iou(tr['box'], d[3])
                if v > best:
                    best, bi = v, i
            if bi is None:
                tr['miss'] += 1
            else:
                used.add(bi); d = dets[bi]
                tr['box'] = 0.5 * tr['box'] + 0.5 * np.array(d[3]); tr['score'] = d[2]; tr['miss'] = 0; tr['hits'] += 1
        self.tracks = [t for t in self.tracks if t.get('pinned') or t['miss'] < (8 if t.get('locked') else 3)]
        for i, d in enumerate(dets):
            if i not in used and d[1] not in ('other', 'spoon'):
                self.tracks.append(dict(label=d[0], kind=d[1], score=d[2], box=np.array(d[3], np.float64), miss=0, hits=1, locked=False, status='new'))

    def step(self, frame_bgr):
        """Call on every frame: moves each box with the picture inside it."""
        s = self.flow_width / frame_bgr.shape[1]
        g = cv2.cvtColor(cv2.resize(frame_bgr, None, fx=s, fy=s, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)
        if self._prev is not None and self._prev.shape == g.shape and self.tracks:
            for tr in self.tracks:
                x0, y0, x1, y1 = (tr['box'] * s).astype(int)
                x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(g.shape[1], x1), min(g.shape[0], y1)
                if x1 - x0 < 8 or y1 - y0 < 8:
                    continue
                p = cv2.goodFeaturesToTrack(self._prev[y0:y1, x0:x1], 24, 0.01, 4)
                if p is None or len(p) < 4:
                    continue
                p = p.reshape(-1, 2) + (x0, y0)
                q, st, _ = cv2.calcOpticalFlowPyrLK(self._prev, g, p.astype(np.float32), None, winSize=(15, 15), maxLevel=2)
                ok = st.reshape(-1) == 1
                if ok.sum() >= 4:
                    d = np.median((q.reshape(-1, 2) - p)[ok], 0) / s
                    if np.abs(d).max() < 0.08 * frame_bgr.shape[1]:            # a jump of the whole box in one frame is a hand passing, not the food
                        tr['box'] = tr['box'] + (d[0], d[1], d[0], d[1])
        self._prev = g

    def boxes(self):
        need = 3 if self.locked else 2
        return [(t['label'], t['kind'], t['score'], tuple(int(v) for v in t['box']), t.get('status', 'new')) for t in self.tracks if t.get('locked') or t['hits'] >= need]


def hand_points(pose_pts, reach: bool = True):
    """Hand points of the body tracker (wrist, index, pinky, thumb of both hands) as [(x, y)], plus, with reach=True, two points further out along
    wrist -> index: where the bowl of a spoon held in that hand would be (0.25 and 0.5 shoulder widths beyond the index knuckle; a spoon is about
    20 cm, held near the middle).  The spoon itself is not tracked: this is a guess at its tip, a first setting."""
    if pose_pts is None:
        return []
    p = pose_pts; out = [tuple(p[j, :2]) for j in (15, 16, 17, 18, 19, 20, 21, 22) if p[j, 2] > 0.5]
    if reach and p[11, 2] > 0.5 and p[12, 2] > 0.5:
        sw = float(np.linalg.norm(p[11, :2] - p[12, :2]))
        for w, f in ((15, 19), (16, 20)):
            if p[w, 2] > 0.5 and p[f, 2] > 0.5:
                d = p[f, :2] - p[w, :2]; n = float(np.linalg.norm(d))
                if n > 1e-3:
                    out += [tuple(p[f, :2] + d / n * sw * k) for k in (0.25, 0.5)]
    return out


def approach_crop(frame_bgr, hand_xy, mouth_xy, face_len: float, out: int = 224):
    """The picture between the hand and the mouth while the food is on its way: a square around the middle of hand and mouth, large enough for a
    spoon or a hand-held piece.  -> BGR crop of side `out`, or None."""
    hx, hy = hand_xy; mx, my = mouth_xy; cx, cy = (hx + mx) / 2, (hy + my) / 2
    side = max(1.3 * face_len, 1.5 * float(np.hypot(hx - mx, hy - my))); H, W = frame_bgr.shape[:2]
    x0, y0, x1, y1 = int(max(0, cx - side / 2)), int(max(0, cy - side / 2)), int(min(W, cx + side / 2)), int(min(H, cy + side / 2))
    if x1 - x0 < 16 or y1 - y0 < 16:
        return None
    return cv2.resize(frame_bgr[y0:y1, x0:x1], (out, out), interpolation=cv2.INTER_AREA)


class BiteFood:
    """Which menu food(s) is this mouthful?  Two kinds of evidence, nothing has to be marked in the menu beforehand (user, 2026-11-18):
      place       where the hand - or the guessed spoon tip, see hand_points - stayed since the last intake: a food box it was in for DWELL_S in total
      appearance  what the thing on its way to the mouth looks like: the picture between hand and mouth in the last ~1.5 s before the intake, named by CLIP
                  among today's menu foods and 'nothing / hand / spoon' (FoodBoxDetector.bite_probs); it arrives a moment after the intake
    Decision
      * a food is in the mouthful if place and appearance both point to it (appearance >= A_WITH_PLACE), or appearance alone is strong (>= A_ALONE):
        this is how kimchi laid on a piece that is still in the hand becomes 'both' without any marking;
      * if that leaves nothing: the most recent place; if the hand was nowhere: the same as the last mouthful; else unknown;
      * the harder food of a mixed mouthful sets the chewing target.
    All numbers are first settings, checked on one video.  Not seen: what is inside a soup bowl, food given by another person."""
    SPOON_PLACE = 0.10
    SPOON_MIN = 0.20                    # largest colour share a food needs on the spoon (porridge video: 0.25-0.43 for the right food)
    REF_MIN = 0.08                      # share of pieces that must look like a food's reference pictures (daechang video: 0.00 / 0.19 / 0.02 for kimchi)
    A_ONLY = 0.60                       # with no place evidence at all, one food may still be taken from the look if it is this clear
    DWELL_S, WINDOW_S, A_WITH_PLACE, A_ALONE = 0.4, 20.0, 0.20, 0.35      # 0.10 let kimchi (look 0.13) into a plain piece of daechang; the real mixed bite had 0.27 (daechang video, 3 bites)

    def __init__(self, labels: Dict[str, dict]):
        self.labels = labels
        self._dwell: Dict[str, float] = {}; self._last_seen: Dict[str, float] = {}; self._t_prev = None
        self.t_intake = -1e9; self.last: List[str] = []; self.log: List[dict] = []

    def update(self, t: float, pts, boxes):
        """pts: hand_points(...) now (may be empty).  boxes: BoxTracker.boxes()."""
        dt = 0.0 if self._t_prev is None else min(0.5, max(0.0, t - self._t_prev)); self._t_prev = t
        food = [(b[0], b[3]) for b in boxes if b[1] == 'food']
        at = set()
        for x, y in pts or []:
            inside = [(lab, bx) for lab, bx in food if bx[0] <= x <= bx[2] and bx[1] <= y <= bx[3]]
            if inside:
                at.add(min(inside, key=lambda d: (x - (d[1][0] + d[1][2]) / 2) ** 2 + (y - (d[1][1] + d[1][3]) / 2) ** 2)[0])
        for lab in at:
            self._dwell[lab] = self._dwell.get(lab, 0.0) + dt; self._last_seen[lab] = t

    def _decide(self, r):
        place, app = r['place'], r.get('appearance')
        # 2026-11-18, after the user saw everything called 'daechang + kimchi': a food is in the mouthful only if the hand was at it (or it was
        # already held) AND it also looks like it.  The look alone adds nothing: CLIP read sauce and lips as kimchi.  On the three intakes of the
        # daechang video this gives 대창 / 대창+파김치 / 대창, as in the picture.
        if r.get('look_kind') == 'spoon' and app is not None:
            # spoon method: the colours of the food found on the utensil.  Only the main food is taken (see FoodBoxDetector.color_shares).
            fs = {l: p for l, p in app.items() if l in self.labels and self.labels[l]['kind'] == 'food'}
            if fs:
                # colours cannot tell two red side dishes apart and read a wooden spoon as braised meat, so where the utensil went decides
                # between look-alikes: +SPOON_PLACE for a food whose box it was at; a second food only if it was at its box as well.
                sc = {l: p + (self.SPOON_PLACE if l in place else 0.0) for l, p in fs.items()}; main = max(sc, key=sc.get)
                if sc[main] >= self.SPOON_MIN:
                    foods = [main] + [l for l in place if l != main and fs.get(l, 0.0) >= 0.08]
                    r.update(foods=foods, main=main, how='spoon'); self.last = foods
                    return r
        if r.get('look_kind') == 'ref' and app is not None:
            # by reference pictures: a food is in the mouthful if enough pieces of the hand-to-mouth crops look like THAT food on this table
            # (>= REF_MIN); what was already held and is partly covered (daechang under the kimchi) stays in.
            foods = [l for l, p in app.items() if l in self.labels and self.labels[l]['kind'] == 'food' and p >= self.REF_MIN]
            foods += [l for l in (r.get('held') or [])[:1] if l in self.labels and l not in foods]       # only the piece held longest: it may be covered by what was laid on it
            if foods:
                foods.sort(key=lambda l: -self.labels.get(l, {}).get('tier', 0)); r.update(foods=foods, main=foods[0], how='ref'); self.last = foods
                return r
        base = [l for l in (r.get('held') or []) if l in self.labels]
        cand = list(dict.fromkeys(place + base)); foods = []; how = 'place'
        if app is not None and cand:
            foods = [l for l in cand if app.get(l, 0.0) >= self.A_WITH_PLACE]; how = 'place+look'
        if not foods:
            if cand:
                foods, how = [max(cand, key=lambda l: (app or {}).get(l, 0.0)) if app else cand[0]], 'place'
            elif app is not None and max(((p, l) for l, p in app.items() if l in self.labels and self.labels[l]['kind'] == 'food'), default=(0, None))[0] >= self.A_ONLY:
                foods, how = [max((p, l) for l, p in app.items() if l in self.labels and self.labels[l]['kind'] == 'food')[1]], 'look'
            elif r['prev']:
                foods, how = list(r['prev'][:1]), 'same as last'
            else:
                how = 'unknown'
        foods.sort(key=lambda l: -self.labels.get(l, {}).get('tier', 0))                  # the harder one first
        r.update(foods=foods, main=foods[0] if foods else None, how=how)
        if foods:
            self.last = foods
        return r

    def intake(self, t: float, held: Optional[List[str]] = None) -> dict:
        """Call when an intake is detected.  -> dict(foods=[main first], main, how, place=[...]).  appearance() may refine it a moment later."""
        place = [l for l, d in self._dwell.items() if d >= self.DWELL_S and t - self._last_seen.get(l, -1e9) <= self.WINDOW_S]
        place.sort(key=lambda l: -self._last_seen[l])
        r = dict(t=round(t, 2), place=place, prev=list(self.last), held=list(held or []), appearance=None, dwell={k: round(v, 2) for k, v in self._dwell.items()})
        self._dwell = {}; self.t_intake = t; self.log.append(r)
        return self._decide(r)

    def appearance(self, probs: Optional[Dict[str, float]], k: int = -1, kind: str = 'text') -> Optional[dict]:
        """The look of mouthful k (default: the last one) has arrived: decide again."""
        if not self.log or probs is None:
            return None
        r = self.log[k]; r['appearance'] = {a: round(float(b), 2) for a, b in probs.items()}; r['look_kind'] = kind
        if k in (-1, len(self.log) - 1) and len(self.log) >= 1:
            self.last = r['prev']                                      # undo the first guess before deciding again
        return self._decide(r)

    def text(self) -> Optional[str]:
        if not self.log:
            return None
        r = self.log[-1]; h = {'spoon': '숟가락 위 음식의 색', 'ref': '기준 사진과 비교', 'place': '손·숟가락이 간 곳', 'place+look': '간 곳 + 모습', 'look': '모습', 'same as last': '앞 입과 같음', 'unknown': '알 수 없음'}[r['how']]
        return '이번 입: ' + (' + '.join(r['foods']) if r['foods'] else '?') + f'  ({h})'


def hand_points_h(hands, reach: bool = True):
    """Points of the hand tracker's hands ([(21, 2) arrays]) as [(x, y)], plus, with reach=True, two points beyond the middle fingertip along
    wrist -> middle knuckle (0.6 and 1.2 palm lengths): where the bowl of a spoon held in that hand would be.  A guess at the spoon tip, first setting.
    The hand tracker finds the real hand (also a gloved one); the body tracker's hand points drift onto the table when the hand is covered
    (seen on the daechang video, 2026-11-18), so place and held food use this one."""
    out = []
    for h in hands or []:
        out += [tuple(p) for p in h]
        if reach:
            d = h[9] - h[0]; n = float(np.linalg.norm(d))
            if n > 1e-3:
                out += [tuple(h[12] + d / n * n * k) for k in (0.6, 1.2)]
    return out


class HeldFood:
    """What is in each hand right now, shown on the hand all the time (user, 2026-11-18: 'the piece of daechang in the hand should be shown, and when
    green-onion kimchi is put on it: kimchi + daechang').
    Held = the foods whose box a hand was at since the last intake (place), plus what was held at that intake if the hand is not empty afterwards.
    (The text below describes the first, look-based version; see look() for why it was changed.)
    Every LOOK_S the picture around a hand (hand tracker, 21 points) that is not over a food box is named by CLIP among today's menu foods and
    'nothing' (bite_probs); a food is 'held' with the same two kinds of evidence as BiteFood: the hand was at that food's box (place) and it looks
    like it (>= A_WITH_PLACE), or it looks like it strongly (>= A_ALONE).  'Nothing' twice in a row (>= EMPTY) empties the hand.
    A hand that is not seen for GONE_S is forgotten.  First settings, one video."""
    LOOK_S, A_WITH_PLACE, A_ALONE, EMPTY, DWELL_S, GONE_S = 1.0, 0.20, 0.35, 0.60, 0.4, 3.0
    EMPTY_S = 6.0
    NEAR_MOUTH, PLACE_S = 1.1, 15.0     # no look while the hand is this close to the mouth (in face lengths): red lips were read as kimchi (daechang video);
                                        # a box either hand was at counts as 'place' for this long (the hand tracker loses and re-finds hands, so it is not kept per hand)

    def __init__(self, labels: Dict[str, dict]):
        self.labels = labels
        self.slots: List[dict] = []                                  # one per hand being followed
        self.place: Dict[str, list] = {}                             # label -> [seconds a hand was at its box, last time]
        self.carry: List[str] = []; self.ok = set(); self._check = False; self._prev_read = None
        self._id = 0

    def regions(self, t: float, hands, boxes, face_len: float, mouth_xy=None):
        """Call on every hand-tracker result.  -> [(slot id, (x0, y0, x1, y1))] hands to look at now (then give look() the crop)."""
        out = []; food = [(b[0], b[3]) for b in boxes if b[1] == 'food']; used = set()
        for h in hands or []:
            tips = h[[4, 8, 12, 16, 20]].mean(0); c = 0.5 * h.mean(0) + 0.5 * tips; c = c + (tips - h[0]) * 0.25         # a little beyond the fingertips: where the thing is held
            st = min((x for x in self.slots if id(x) not in used), key=lambda x: float(np.hypot(*(x['c'] - c))), default=None)
            if st is None or float(np.hypot(*(st['c'] - c))) > 4.0 * face_len:
                self._id += 1; st = dict(id=self._id, held=[], dwell={}, empty=0, t_look=-1e9, t_prev=None); self.slots.append(st)
            used.add(id(st)); r = 0.8 * face_len
            dt = 0.0 if st['t_prev'] is None else min(0.5, max(0.0, t - st['t_prev'])); st['t_prev'] = t; st['c'] = c; st['t_seen'] = t
            st['box'] = (float(c[0] - r), float(c[1] - r), float(c[0] + r), float(c[1] + r))
            at = [lab for lab, bx in food if bx[0] <= c[0] <= bx[2] and bx[1] <= c[1] <= bx[3]]
            for lab in at:
                st['dwell'][lab] = st['dwell'].get(lab, 0.0) + dt
                pl = self.place.setdefault(lab, [0.0, t]); pl[0] = (pl[0] if t - pl[1] <= self.PLACE_S else 0.0) + dt; pl[1] = t
            near = mouth_xy is not None and float(np.hypot(c[0] - mouth_xy[0], c[1] - mouth_xy[1])) < self.NEAR_MOUTH * face_len
            st['t_now'] = t
            if not at and not near and t - st['t_look'] >= self.LOOK_S:
                st['t_look'] = t; out.append((st['id'], st['box']))
        self.slots = [x for x in self.slots if t - x.get('t_seen', t) <= self.GONE_S]
        return out

    def on_intake(self, t: float, eaten: Optional[List[str]] = None):
        """A mouthful went in.  What stays in the hand afterwards can only be something that was held before this pick-up round (a long piece that is
        bitten several times); what was picked and put on it since the last intake went in with the bite.  The next look away from the mouth
        says whether the hand is empty."""
        keep = [l for l in getattr(self, 'carry', []) if eaten is None or l in eaten]
        if not keep and eaten:
            keep = list(eaten[:1])                                   # nothing was held before: the main food of the bite may still be in the hand
        if getattr(self, 'ref_mode', False):
            # with reference pictures: the thing held longest (first read) may still be in the hand after the bite - a long piece bitten several
            # times - and stays until the hand is read empty; what was laid on it went in with the bite.  (Clearing everything here lost the
            # daechang: after the bite the hand was not read again before kimchi was laid on the piece and hid it.)
            keep = list(self.carry[:1]); self._prev_read = None
        self.carry = keep; self.place = {}; self.ok = set(); self._check = True; self.t_intake = t

    def recent_foods(self, t: float, within: float = 3.0) -> List[str]:
        """What was held now or up to `within` seconds ago: on the way to the mouth the hand is often read as empty just before the intake
        (daechang video: the held food was cleared one second before the bite and the daechang under the kimchi was lost)."""
        now = self.text_foods(t)
        if now:
            self._recent = (list(now), t)
            return now
        r = getattr(self, '_recent', None)
        return list(r[0]) if r and t - r[1] <= within else []

    def text_foods(self, t: float) -> List[str]:
        picked = sorted((l for l, (d, tl) in self.place.items() if d >= self.DWELL_S and t - tl <= self.PLACE_S and l in getattr(self, 'ok', set())), key=lambda l: self.place[l][1])
        return list(getattr(self, 'carry', [])) + [l for l in picked if l not in getattr(self, 'carry', [])]

    def look(self, slot_id: int, probs: Optional[Dict[str, float]], kind: str = 'text'):
        """The look at a hand (away from the mouth and from the food boxes) does two things:
          * after an intake: is the hand empty now?  ('nothing' >= EMPTY -> empty);
          * a food whose box a hand was at since the last intake is shown as held only once a look agrees (>= A_WITH_PLACE): a hand resting
            over the kimchi box without taking any must not add kimchi.
        It never adds a food the hand was not at (CLIP read lips and sauce as kimchi on the daechang video, 2026-11-18)."""
        if probs is None:
            return None
        if kind == 'ref':                                            # reference pictures: read the hand directly; a change must be seen twice in a row
            now = sorted(l for l, p in probs.items() if l in self.labels and self.labels[l]['kind'] == 'food' and p >= 0.08)
            self.ref_mode = True; t = (next((x for x in self.slots if x['id'] == slot_id), None) or {}).get('t_now', 0.0)
            if getattr(self, '_check', False):                       # first look after a bite: an empty hand is simply empty
                self._check = False
                if not now:
                    self.carry = []; self._seen = {}
                    return []
            if not hasattr(self, '_seen'):
                self._seen = {}; self._last_food_t = -1e9
            if now:
                self._last_food_t = t
            for l in now:                                            # a food is added once it was read twice within 2.5 s (either hand: the tracker swaps them)
                self._seen[l] = [x for x in self._seen.get(l, []) if t - x <= 2.5] + [t]
                if len(self._seen[l]) >= 2 and l not in self.carry:
                    self.carry.append(l)
            # foods add up until the mouthful goes in: the daechang is still there when kimchi is laid on it and hides it.  Emptied only when no
            # food was read for EMPTY_S (two reads from two different hands - one of them the free hand - used to empty it at once).
            if not now and t - self._last_food_t > self.EMPTY_S:
                self.carry = []
            self.ok = set(); self.place = {}
            return list(self.carry)
        if getattr(self, '_check', False):
            self._check = False
            if probs.get('_other', 0.0) >= self.EMPTY:
                self.carry = []
        if not hasattr(self, 'ok'):
            self.ok = set()
        for l, (d, tl) in self.place.items():
            if d >= self.DWELL_S and probs.get(l, 0.0) >= self.A_WITH_PLACE:
                self.ok.add(l)
        return list(getattr(self, 'carry', []))

    def shown(self, t: Optional[float] = None):
        """-> [(text, box)] to draw on every hand seen in the last 0.5 s, when something is held."""
        foods = self.text_foods(t if t is not None else 0.0)
        return [(' + '.join(foods), st['box']) for st in self.slots if foods and (t is None or t - st.get('t_seen', t) <= 0.5)]


class UtensilTracker:
    """Follows the spoon (and chopsticks) all the time (user, 2026-11-18: 'the spoon needs its own tracking; in the end everything is eaten with a spoon').
    A utensil is found by FoodBoxDetector.detect_utensils now and then; it is tied to the hand that holds it (the hand of the hand tracker
    nearest to the box), and its far end - the tip, the bowl of the spoon - is the point of the box furthest from that hand.  Between two
    detections the tip is carried along with the hand: its distance from the hand centre and its direction relative to the hand's own direction
    (wrist -> middle knuckle) are kept, so it moves and turns with the hand.  A utensil not found again for KEEP_S is dropped.
    Limits: the hand must be seen; a spoon turned inside the fingers moves differently from the hand; the tip of a box is only roughly the bowl."""
    KEEP_S = 1.2        # first version carried the tip for 3 s and turned it with the hand's direction: it swung to wrong places (porridge video 9-17 s).
                        # Now it is only shifted with the hand, and only for a short time; the detector is asked four times a second instead.

    def __init__(self):
        self.slots: List[dict] = []; self._id = 0

    def hands(self, t: float, hands, face_len: float):
        used = set()
        for h in hands or []:
            c = h.mean(0); d = h[9] - h[0]
            st = min((x for x in self.slots if id(x) not in used), key=lambda x: float(np.hypot(*(x['c'] - c))), default=None)
            if st is None or float(np.hypot(*(st['c'] - c))) > 4.0 * face_len:
                self._id += 1; st = dict(id=self._id, votes={}); self.slots.append(st)
            used.add(id(st)); st.update(c=c, ang=float(np.arctan2(d[1], d[0])), palm=float(np.hypot(*d)) or 1.0, t_seen=t, pts=h)
        self.slots = [x for x in self.slots if t - x['t_seen'] <= 1.5]

    def detections(self, t: float, dets):
        for kind, sc, (x0, y0, x1, y1) in sorted(dets, key=lambda d: -d[1]):
            best = None
            for st in self.slots:
                if t - st['t_seen'] > 0.6:
                    continue
                P = st['pts']; dx = np.maximum(np.maximum(x0 - P[:, 0], P[:, 0] - x1), 0); dy = np.maximum(np.maximum(y0 - P[:, 1], P[:, 1] - y1), 0)
                inside = int((np.hypot(dx, dy) <= 0.15 * st['palm']).sum())      # hand points in (or right at) the box: the hand must really be holding it
                if inside >= 3 and (best is None or inside > best[0]):
                    best = (inside, st)
            if best is None:
                continue
            st = best[1]
            if st.get('ut') and st['ut']['t'] == t:                  # this hand already got a better-scoring box in this round
                continue
            cand = np.array([(x0, y0), (x1, y0), (x0, y1), (x1, y1), ((x0 + x1) / 2, y0), ((x0 + x1) / 2, y1), (x0, (y0 + y1) / 2), (x1, (y0 + y1) / 2)])
            tip = cand[int(np.argmax(np.hypot(*(cand - st['c']).T)))]; v = tip - st['c']; r = float(np.hypot(*v))
            if r < 1.2 * st['palm']:                                 # the box is hardly larger than the hand: no tip to speak of
                continue
            st['votes'][kind] = st['votes'].get(kind, 0.0) + sc
            st['ut'] = dict(v=v, t=t, score=sc, box=(x0, y0, x1, y1))

    def tips(self, t: float) -> List[dict]:
        """-> [dict(id, kind, tip (x, y), hand (x, y), age s)] for every hand that holds a utensil now."""
        out = []
        for st in self.slots:
            u = st.get('ut')
            if not u or t - u['t'] > self.KEEP_S or t - st['t_seen'] > 0.5:
                continue
            out.append(dict(id=st['id'], kind=max(st['votes'], key=st['votes'].get), tip=(float(st['c'][0] + u['v'][0]), float(st['c'][1] + u['v'][1])),
                            hand=(float(st['c'][0]), float(st['c'][1])), age=round(t - u['t'], 2)))
        return out


def crop_box(frame_bgr, box, out: int = 224):
    H, W = frame_bgr.shape[:2]; x0, y0, x1, y1 = int(max(0, box[0])), int(max(0, box[1])), int(min(W, box[2])), int(min(H, box[3]))
    if x1 - x0 < 16 or y1 - y0 < 16:
        return None
    return cv2.resize(frame_bgr[y0:y1, x0:x1], (out, out), interpolation=cv2.INTER_AREA)


def draw(img, boxes, scale: float = 1.0, offset=(0, 0)):
    """Rectangles with the menu name, on a BGR picture shown at `scale` (and shifted by `offset`).  boxes: a list from BoxTracker.boxes() or the tracker itself
    (then the setup-check lines are written in the top-left corner too)."""
    from textdraw import put_text, text_width
    _src = boxes
    summary = list(getattr(boxes, 'summary', None) or []) + [x for x in [getattr(boxes, 'note', None)] if x]
    if hasattr(boxes, 'boxes'):
        boxes = boxes.boxes()
    for b in boxes:
        label, kind, score, (x0, y0, x1, y1) = b[:4]; status = b[4] if len(b) > 4 else 'new'
        col = COLORS.get(kind, (200, 200, 200))
        a = (int(x0 * scale + offset[0]), int(y0 * scale + offset[1])); c = (int(x1 * scale + offset[0]), int(y1 * scale + offset[1]))
        cv2.rectangle(img, a, c, col, 2 if status == 'confirmed' else 1, cv2.LINE_AA)
        txt = label + {'confirmed': '', 'uncertain': ' ?', 'new': ' (새로)'}[status] + f' {score:.2f}'; w = text_width(txt, 15, True, 'label') + 10; ty = a[1] - 22 if a[1] >= 24 else a[1] + 2
        cv2.rectangle(img, (a[0], ty), (a[0] + w, ty + 22), col, -1)
        put_text(img, txt, (a[0] + 4, ty + 2), size=15, color_bgr=(20, 20, 20), bold=True, face='label')
    for u in (getattr(_src, 'utensils', None) or []):                                  # the spoon / chopsticks: hand -> tip
        a = (int(u['hand'][0] * scale + offset[0]), int(u['hand'][1] * scale + offset[1])); c = (int(u['tip'][0] * scale + offset[0]), int(u['tip'][1] * scale + offset[1]))
        col = (255, 255, 255) if u['age'] < 0.6 else (190, 190, 190)                    # grey: carried along with the hand since the last detection
        cv2.line(img, a, c, col, 2, cv2.LINE_AA); cv2.circle(img, c, 9, col, 2, cv2.LINE_AA)
        t3 = UTENSIL_KO.get(u['kind'], '도구'); w = text_width(t3, 15, True, 'label') + 10
        cv2.rectangle(img, (c[0] + 10, c[1] - 12), (c[0] + 10 + w, c[1] + 10), col, -1); put_text(img, t3, (c[0] + 14, c[1] - 10), size=15, color_bgr=(20, 20, 20), bold=True, face='label')
    for txt, (x0, y0, x1, y1) in (getattr(_src, 'held', None) or []):                 # what the hand holds
        a = (int(x0 * scale + offset[0]), int(y0 * scale + offset[1])); c = (int(x1 * scale + offset[0]), int(y1 * scale + offset[1])); col = (120, 255, 150)
        cv2.rectangle(img, a, c, col, 2, cv2.LINE_AA); t2 = '손에: ' + txt; w = text_width(t2, 16, True, 'label') + 10; ty = c[1] + 2 if c[1] + 26 < img.shape[0] else a[1] - 24
        cv2.rectangle(img, (a[0], ty), (a[0] + w, ty + 24), col, -1); put_text(img, t2, (a[0] + 4, ty + 2), size=16, color_bgr=(20, 20, 20), bold=True, face='label')
    if summary:
        w = max(text_width(l, 14, False, 'label') for l in summary) + 16
        ov = img.copy(); cv2.rectangle(ov, (6, 6), (6 + w, 12 + 20 * len(summary)), (20, 20, 20), -1); cv2.addWeighted(ov, 0.6, img, 0.4, 0, dst=img)
        for i, l in enumerate(summary):
            put_text(img, l, (14, 9 + 20 * i), size=14, color_bgr=(240, 240, 240), face='label')
