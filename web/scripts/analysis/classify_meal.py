"""
One photo of a Korean meal (table, tray, lunch box) -> the dishes on it, as one line of JSON on stdout.

  python classify_meal.py --image <path> [--labels <json list of Korean dish names>] [--top 8] [--model siglip2|clip-ko|clip-en]
  -> {"foods": [{"name": "배추김치", "score": 0.61, "box": [x0, y0, x1, y1] | null}], "model": "...", "seconds": 7.4}
  python classify_meal.py --serve        # stays loaded: one request per stdin line (a path, or {"image": ..., "labels": [...], "top": 8}), one JSON line each

How: 1. dish regions by YOLO-World (generic words: bowl, plate, food ...), or a grid of tiles when fewer than two are found (box = null);
     2. every region is named among the labels by an image-text model (zero-shot, nothing is trained here):
          siglip2  google/siglip2-base-patch16-224 (Apache-2.0), reads the Korean names themselves + English descriptions   <- default
          clip-ko  Bingsu/clip-vit-base-patch32-ko (MIT), Korean names only
          clip-en  openai/clip-vit-base-patch32 (MIT), English descriptions only (LABELS / WORDS below)
     3. of regions that overlap, and of the same name twice, the better one is kept; weak and 'not food' answers are dropped.
Offline: weights are read from <app-dir>/models/yolov8s-worldv2.pt and the Hugging Face cache (~/.cache/huggingface); nothing is downloaded and
the photo never leaves this PC.  Text vectors are kept in ~/.cache/mealo_classify (safe to delete; the first run after that is slow).
Logs go to stderr.  It is a pre-fill for a person to correct: measured 2026-11-30 on ten photos it named about 6 dishes in 10 correctly.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

T0 = time.time()
APP_DIR = os.environ.get('MEALO_APP_DIR', str(Path(__file__).resolve().parents[3] / 'app' / 'chewing_app'))
CACHE_DIR = Path.home() / '.cache' / 'mealo_classify'
MODELS = {                                                          # lang: which descriptions of a label the model is given
    'siglip2': dict(repo='google/siglip2-base-patch16-224', lang='both', siglip=True),
    'clip-ko': dict(repo='Bingsu/clip-vit-base-patch32-ko', lang='ko', siglip=False),
    'clip-en': dict(repo='openai/clip-vit-base-patch32', lang='en', siglip=False),
}
YOLO_TEXT = 'clip-en'                                               # YOLO-World's words are read by this text model (ViT-B/32, as in its training)

# Korean name -> English descriptions ('|' separates alternatives).  Institutional-meal dishes.
LABELS = {
    # 밥
    '쌀밥': 'steamed white rice', '잡곡밥': 'steamed multigrain rice|purple mixed grain rice', '흑미밥': 'steamed black rice, purple rice',
    '현미밥': 'steamed brown rice', '콩밥': 'steamed rice with beans', '보리밥': 'steamed barley rice', '볶음밥': 'fried rice',
    '김치볶음밥': 'kimchi fried rice', '비빔밥': 'bibimbap', '카레라이스': 'curry rice', '짜장밥': 'rice with black bean sauce',
    '오므라이스': 'omelette rice with ketchup', '김밥': 'gimbap, seaweed rice rolls', '주먹밥': 'rice balls', '유부초밥': 'inari sushi, fried tofu rice pockets',
    '제육덮밥': 'spicy pork over rice', '불고기덮밥': 'bulgogi beef over rice', '콩나물밥': 'rice with bean sprouts',
    # 죽
    '흰죽': 'plain white rice porridge', '야채죽': 'rice porridge with vegetables', '호박죽': 'yellow pumpkin porridge', '팥죽': 'red bean porridge',
    '전복죽': 'abalone rice porridge', '소고기죽': 'beef rice porridge', '닭죽': 'chicken rice porridge',
    # 국 · 탕 · 찌개
    '미역국': 'seaweed soup, miyeokguk', '된장국': 'soybean paste soup, doenjang soup', '콩나물국': 'clear bean sprout soup', '소고기무국': 'clear beef and radish soup',
    '계란국': 'egg drop soup', '북엇국': 'dried pollack soup', '시래기국': 'dried radish greens soup', '어묵국': 'fish cake soup', '떡국': 'sliced rice cake soup, tteokguk',
    '만둣국': 'dumpling soup', '육개장': 'spicy red beef soup, yukgaejang', '설렁탕': 'milky white ox bone soup, seolleongtang', '갈비탕': 'short rib soup',
    '삼계탕': 'whole chicken ginseng soup, samgyetang', '감자탕': 'pork backbone stew', '추어탕': 'loach soup', '순두부찌개': 'soft tofu stew, sundubu jjigae',
    '김치찌개': 'kimchi stew, kimchi jjigae', '된장찌개': 'soybean paste stew, doenjang jjigae', '부대찌개': 'army stew with ham and ramen, budae jjigae',
    '동태찌개': 'pollack stew', '청국장': 'fermented soybean stew', '닭볶음탕': 'spicy braised chicken with potatoes', '매운탕': 'spicy fish stew',
    '김칫국': 'kimchi soup', '배추된장국': 'napa cabbage soybean paste soup', '아욱국': 'mallow soybean paste soup', '시금치된장국': 'spinach soybean paste soup',
    '감자국': 'clear potato soup', '유부장국': 'miso soup with fried tofu', '무국': 'clear radish soup', '순댓국': 'blood sausage soup',
    # 구이 · 튀김 · 고기
    '고등어구이': 'grilled mackerel', '갈치구이': 'grilled cutlassfish, grilled hairtail', '조기구이': 'grilled yellow croaker fish', '삼치구이': 'grilled spanish mackerel',
    '생선구이': 'grilled fish', '불고기': 'bulgogi, marinated beef', '갈비구이': 'grilled short ribs, galbi', '떡갈비': 'grilled short rib patties, tteokgalbi',
    '닭구이': 'grilled chicken', '삼겹살구이': 'grilled pork belly', '김구이': 'roasted seaweed sheets, gim', '함박스테이크': 'hamburg steak with sauce',
    '돈까스': 'pork cutlet, donkatsu', '생선까스': 'fried fish cutlet', '후라이드치킨': 'fried chicken', '양념치킨': 'Korean sweet and spicy fried chicken',
    '닭강정': 'glazed fried chicken bites, dakgangjeong', '탕수육': 'sweet and sour pork', '새우튀김': 'fried shrimp, shrimp tempura', '군만두': 'fried dumplings',
    '찐만두': 'steamed dumplings', '수육': 'boiled pork slices', '보쌈': 'boiled pork wraps, bossam', '훈제오리': 'smoked duck slices', '소시지구이': 'grilled sausages',
    '너비아니': 'grilled beef patties', '미트볼': 'meatballs in sauce', '오징어튀김': 'fried squid', '고구마튀김': 'fried sweet potato', '김말이튀김': 'fried seaweed rolls',
    # 볶음
    '제육볶음': 'spicy stir-fried pork, jeyuk bokkeum', '오징어볶음': 'spicy stir-fried squid', '닭갈비': 'spicy stir-fried chicken, dakgalbi',
    '소시지야채볶음': 'stir-fried sausages with vegetables', '어묵볶음': 'stir-fried fish cake', '멸치볶음': 'stir-fried dried anchovies',
    '감자채볶음': 'stir-fried shredded potato', '애호박볶음': 'stir-fried zucchini', '가지볶음': 'stir-fried eggplant', '버섯볶음': 'stir-fried mushrooms',
    '미역줄기볶음': 'stir-fried seaweed stems', '진미채볶음': 'spicy dried shredded squid', '잡채': 'japchae, glass noodles with vegetables',
    '떡볶이': 'tteokbokki, spicy rice cakes', '김치볶음': 'stir-fried kimchi', '낙지볶음': 'spicy stir-fried octopus', '주꾸미볶음': 'spicy stir-fried baby octopus',
    '양배추볶음': 'stir-fried cabbage', '당근볶음': 'stir-fried carrots', '건새우볶음': 'stir-fried dried shrimp', '오리불고기': 'spicy stir-fried duck',
    # 조림 · 찜 · 계란 · 전
    '두부조림': 'braised tofu in soy sauce', '감자조림': 'braised potatoes in soy sauce', '장조림': 'soy-braised beef, jangjorim', '메추리알장조림': 'soy-braised quail eggs',
    '연근조림': 'braised lotus root', '우엉조림': 'braised burdock root', '콩자반': 'sweet soy-braised black beans', '고등어조림': 'braised mackerel with radish',
    '갈치조림': 'braised cutlassfish', '코다리조림': 'braised pollack', '찜닭': 'soy-braised chicken with glass noodles, jjimdak', '갈비찜': 'braised short ribs',
    '계란찜': 'steamed egg custard', '계란말이': 'rolled omelette', '계란후라이': 'fried egg', '삶은계란': 'boiled egg', '스크램블에그': 'scrambled eggs',
    '동그랑땡': 'pan-fried meat patties', '생선전': 'pan-fried fish fillets in egg batter', '호박전': 'pan-fried zucchini slices in egg batter',
    '김치전': 'kimchi pancake', '파전': 'green onion pancake', '부추전': 'chive pancake', '감자전': 'potato pancake', '두부부침': 'pan-fried tofu',
    '땅콩조림': 'braised peanuts', '어묵조림': 'braised fish cake',
    # 나물 · 무침 · 샐러드
    '시금치나물': 'seasoned spinach', '콩나물무침': 'seasoned bean sprouts', '숙주나물': 'seasoned mung bean sprouts', '고사리나물': 'seasoned bracken fern',
    '도라지무침': 'seasoned bellflower root', '무생채': 'spicy shredded radish salad', '오이무침': 'spicy cucumber salad', '미역초무침': 'vinegared seaweed salad',
    '취나물': 'seasoned wild greens', '무나물': 'seasoned white radish strips', '가지나물': 'steamed seasoned eggplant', '브로콜리': 'blanched broccoli',
    '양배추샐러드': 'cabbage salad with dressing', '과일샐러드': 'fruit salad with mayonnaise', '감자샐러드': 'mashed potato salad', '마카로니샐러드': 'macaroni salad',
    '채소샐러드': 'green vegetable salad', '도토리묵': 'acorn jelly', '청포묵': 'mung bean jelly', '상추겉절이': 'fresh lettuce salad with red pepper dressing',
    '쌈채소': 'lettuce leaves for wraps', '단무지': 'yellow pickled radish', '피클': 'cucumber pickles', '깻잎장아찌': 'pickled perilla leaves',
    '조미김': 'seasoned seaweed snack sheets', '오이소박이': 'stuffed cucumber kimchi', '마늘쫑무침': 'seasoned garlic scapes', '부추무침': 'seasoned chives',
    '파래무침': 'seasoned green laver', '젓갈': 'salted fermented seafood',
    # 김치
    '배추김치': 'napa cabbage kimchi', '깍두기': 'cubed radish kimchi, kkakdugi', '총각김치': 'whole young radish kimchi', '열무김치': 'young radish greens kimchi',
    '백김치': 'white kimchi', '파김치': 'green onion kimchi', '부추김치': 'chive kimchi', '나박김치': 'water kimchi', '동치미': 'radish water kimchi', '갓김치': 'mustard leaf kimchi',
    '볶음김치': 'stir-fried kimchi',
    # 면
    '잔치국수': 'noodles in clear broth, janchi guksu', '칼국수': 'knife-cut noodle soup', '비빔국수': 'spicy mixed noodles', '짜장면': 'black bean sauce noodles, jajangmyeon',
    '짬뽕': 'spicy seafood noodle soup, jjamppong', '라면': 'ramen, instant noodles', '우동': 'udon noodle soup', '물냉면': 'cold buckwheat noodles in broth, naengmyeon',
    '비빔냉면': 'spicy cold buckwheat noodles', '스파게티': 'spaghetti with tomato sauce', '쫄면': 'spicy chewy noodles', '수제비': 'hand-pulled dough soup', '콩국수': 'noodles in cold soy milk broth',
    # 후식 · 간식 · 음료
    '사과': 'apple slices', '바나나': 'banana', '귤': 'tangerine', '오렌지': 'orange slices', '포도': 'grapes', '수박': 'watermelon slices', '딸기': 'strawberries',
    '방울토마토': 'cherry tomatoes', '배': 'Korean pear slices', '감': 'persimmon', '멜론': 'melon slices', '키위': 'kiwi fruit', '파인애플': 'pineapple chunks',
    '요구르트': 'small yogurt drink bottle', '요거트': 'yogurt cup', '우유': 'carton of milk', '두유': 'soy milk pack', '주스': 'juice', '식혜': 'sweet rice punch, sikhye',
    '떡': 'rice cake, tteok', '빵': 'bread', '케이크': 'cake', '과자': 'cookies, crackers', '젤리': 'jelly, pudding cup', '찐고구마': 'steamed sweet potato', '옥수수': 'corn on the cob',
    '순대': 'Korean blood sausage, sundae', '핫도그': 'corn dog', '샌드위치': 'sandwich', '햄버거': 'hamburger', '피자': 'pizza', '토스트': 'toast', '시리얼': 'cereal with milk',
    '송편': 'half-moon rice cakes', '약과': 'Korean honey cookie', '물': 'cup of water',
}
NOT_FOOD_EN = ['an empty bowl', 'an empty plate', 'an empty tray compartment', 'a spoon and chopsticks', 'a table surface', 'a hand', 'a person',
               'a paper cup', 'a napkin', 'a lid', 'a bottle', 'printed text', 'a food tray seen from far away', 'a blurry background']
NOT_FOOD_KO = ['빈 그릇', '빈 접시', '빈 식판', '숟가락과 젓가락', '식탁', '손', '사람', '종이컵', '휴지', '뚜껑', '병', '글자가 적힌 종이', '배경']
ONLY_IF_ASKED = {'물'}                                           # in LABELS for its English reading, but only named when --labels asks for it
# For labels that are not in LABELS: Korean pieces -> English words, read left to right (longest piece first).
WORDS = {
    '소고기': 'beef', '쇠고기': 'beef', '돼지고기': 'pork', '돼지': 'pork', '닭고기': 'chicken', '닭': 'chicken', '오리': 'duck', '계란': 'egg', '달걀': 'egg', '두부': 'tofu',
    '순두부': 'soft tofu', '유부': 'fried tofu', '어묵': 'fish cake', '햄': 'ham', '소시지': 'sausage', '소세지': 'sausage', '베이컨': 'bacon', '참치': 'tuna', '고등어': 'mackerel',
    '갈치': 'cutlassfish', '조기': 'croaker fish', '삼치': 'spanish mackerel', '동태': 'pollack', '명태': 'pollack', '북어': 'dried pollack', '황태': 'dried pollack', '코다리': 'pollack',
    '가자미': 'flounder', '임연수': 'atka mackerel', '연어': 'salmon', '생선': 'fish', '오징어': 'squid', '낙지': 'octopus', '주꾸미': 'baby octopus', '새우': 'shrimp', '멸치': 'anchovy',
    '조개': 'clam', '바지락': 'clam', '홍합': 'mussel', '굴': 'oyster', '게': 'crab', '미역': 'seaweed', '다시마': 'kelp', '김': 'seaweed', '파래': 'green laver', '시금치': 'spinach',
    '콩나물': 'bean sprout', '숙주': 'mung bean sprout', '고사리': 'bracken fern', '도라지': 'bellflower root', '무': 'radish', '배추': 'napa cabbage', '양배추': 'cabbage',
    '오이': 'cucumber', '가지': 'eggplant', '애호박': 'zucchini', '호박': 'pumpkin', '단호박': 'sweet pumpkin', '감자': 'potato', '고구마': 'sweet potato', '당근': 'carrot',
    '양파': 'onion', '대파': 'green onion', '파': 'green onion', '부추': 'chive', '마늘': 'garlic', '고추': 'chili pepper', '피망': 'bell pepper', '파프리카': 'bell pepper',
    '버섯': 'mushroom', '표고': 'shiitake mushroom', '느타리': 'oyster mushroom', '브로콜리': 'broccoli', '토마토': 'tomato', '상추': 'lettuce', '깻잎': 'perilla leaf',
    '아욱': 'mallow', '근대': 'chard', '시래기': 'dried radish greens', '우거지': 'cabbage leaves', '열무': 'young radish greens', '연근': 'lotus root', '우엉': 'burdock root',
    '콩': 'bean', '팥': 'red bean', '땅콩': 'peanut', '견과': 'nuts', '떡': 'rice cake', '만두': 'dumpling', '당면': 'glass noodle', '치즈': 'cheese', '카레': 'curry',
    '김치': 'kimchi', '된장': 'soybean paste', '고추장': 'red chili paste', '간장': 'soy sauce', '짜장': 'black bean sauce', '매운': 'spicy', '얼큰': 'spicy', '맑은': 'clear',
    '잡곡': 'multigrain', '현미': 'brown rice', '흑미': 'black rice', '보리': 'barley', '야채': 'vegetable', '채소': 'vegetable', '해물': 'seafood', '과일': 'fruit',
    '밥': 'rice', '죽': 'porridge', '국': 'soup', '탕': 'soup', '찌개': 'stew', '전골': 'hot pot', '구이': 'grilled', '볶음': 'stir-fried', '조림': 'braised', '찜': 'steamed',
    '튀김': 'deep-fried', '까스': 'cutlet', '전': 'pancake', '부침': 'pan-fried', '무침': 'seasoned', '나물': 'seasoned vegetable', '생채': 'fresh spicy salad', '샐러드': 'salad',
    '장아찌': 'pickle', '절임': 'pickle', '국수': 'noodles', '면': 'noodles', '덮밥': 'over rice', '비빔': 'mixed', '말이': 'roll', '스프': 'cream soup', '수프': 'cream soup',
    '강정': 'glazed fried', '탕수': 'sweet and sour', '불고기': 'bulgogi', '갈비': 'short ribs', '스테이크': 'steak', '주스': 'juice', '우유': 'milk', '차': 'tea',
}
DETECT_FOOD = ['bowl', 'plate', 'dish', 'side dish', 'soup bowl', 'rice bowl', 'food', 'tray compartment', 'small bowl of food', 'fruit']
DETECT_CONTAINER = ['food tray', 'lunch box', 'dining table']
DETECT_OTHER = ['spoon', 'chopsticks', 'cup', 'bottle', 'person', 'hand', 'napkin']


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def english_for(name: str):
    """Korean dish name -> list of English descriptions, or None when no piece of it is known."""
    key = name.strip().replace(' ', '')
    if key in LABELS:
        return LABELS[key].split('|')
    key = key.split('(')[0]
    if key in LABELS:
        return LABELS[key].split('|')
    out, i, pieces = [], 0, sorted(WORDS, key=len, reverse=True)
    while i < len(key):
        p = next((p for p in pieces if key.startswith(p, i)), None)
        if p is None:
            i += 1
        else:
            out.append(WORDS[p]); i += len(p)
    return ['Korean ' + ' '.join(out)] if out else None


def phrases_for(name: str, lang: str):
    """What the model is shown for one label, or [] when this model cannot read it."""
    out = []
    if lang in ('ko', 'both'):
        out += [name, f'{name} 사진']
    if lang in ('en', 'both'):
        out += [t.format(e.strip()) for e in (english_for(name) or []) for t in (('a photo of {}.',) if lang == 'both' else ('a photo of {}.', 'a photo of {}, a Korean dish.'))]
    return out


def iou(a, b):
    x0, y0, x1, y1 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    i = max(0.0, x1 - x0) * max(0.0, y1 - y0)
    return i / max(1e-6, (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - i)


def inside(a, b):
    x0, y0, x1, y1 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    return max(0.0, x1 - x0) * max(0.0, y1 - y0) / max(1e-6, (a[2] - a[0]) * (a[3] - a[1]))


class TextCache:
    """Unit text vectors of one model, kept on disk phrase by phrase: only phrases never seen before cost time (SigLIP2: ~0.1 s each on this CPU)."""
    def __init__(self, tag: str):
        self.f_names, self.f_vecs = CACHE_DIR / f'{tag}.json', CACHE_DIR / f'{tag}.npy'
        self.names, self.vecs = [], None
        try:
            import numpy as np
            names = json.loads(self.f_names.read_text(encoding='utf-8')); vecs = np.load(self.f_vecs)
            if len(names) == len(vecs):
                self.names, self.vecs = names, vecs.astype('float32')
        except Exception:
            pass
        self.row = {n: i for i, n in enumerate(self.names)}

    def get(self, phrases, encode):
        import numpy as np
        new = [p for p in dict.fromkeys(phrases) if p not in self.row]
        if new:
            t = time.time(); v = encode(new).astype('float32')
            self.vecs = v if self.vecs is None else np.concatenate([self.vecs, v])
            for p in new:
                self.row[p] = len(self.names); self.names.append(p)
            log(f'[time] {len(new)} new phrases read in {time.time() - t:.1f}s')
            try:
                CACHE_DIR.mkdir(parents=True, exist_ok=True)
                a, b = self.f_names.with_suffix('.json.tmp'), self.f_vecs.with_suffix('.tmp.npy')
                a.write_text(json.dumps(self.names, ensure_ascii=False), encoding='utf-8'); np.save(b, self.vecs.astype('float16'))
                os.replace(b, self.f_vecs); os.replace(a, self.f_names)
            except Exception as e:
                log('[cache] text vectors not saved:', e)
        return self.vecs[[self.row[p] for p in phrases]]


class Namer:
    """An image-text model from the Hugging Face cache (never downloaded here).
    Importing transformers and loading the full model costs most of a run's time, so after the first run only what a run needs is kept in
    CACHE_DIR: the image side as a traced TorchScript file and the text vectors.  transformers is then imported only for phrases never seen before."""
    def __init__(self, key: str):
        self.key, self.cfg, self.cache = key, MODELS[key], TextCache(key)
        self.model = self.tok = self.vision = None
        self.f_vision, self.f_meta = CACHE_DIR / f'{key}_vision.pt', CACHE_DIR / f'{key}.meta.json'

    def load(self):
        if self.model is None:
            import torch
            from transformers import AutoModel, AutoTokenizer
            t = time.time(); repo = self.cfg['repo']
            try:
                self.model = AutoModel.from_pretrained(repo, local_files_only=True).eval(); self.tok = AutoTokenizer.from_pretrained(repo, local_files_only=True)
            except Exception as e:
                raise RuntimeError(f"model '{repo}' is not in the Hugging Face cache; get it once with:  python -c \"from huggingface_hub import snapshot_download; "
                                   f"snapshot_download('{repo}', allow_patterns=['*.json', 'merges.txt', 'model.safetensors'])\"   ({type(e).__name__})") from e
            log(f'[time] {self.key} full model loaded in {time.time() - t:.1f}s')
        return self

    @staticmethod
    def _unit(o):
        o = o if hasattr(o, 'norm') else o.pooler_output            # transformers 5 returns an output object, 4 a tensor
        return o / o.norm(dim=-1, keepdim=True)

    def _encode(self, phrases):
        import torch
        self.load(); out = []
        with torch.no_grad():
            for i in range(0, len(phrases), 64):
                b = phrases[i:i + 64]
                x = self.tok([p.lower() for p in b], return_tensors='pt', padding='max_length', max_length=64, truncation=True) if self.cfg['siglip']                     else self.tok(b, return_tensors='pt', padding=True, truncation=True)
                out.append(self._unit(self.model.get_text_features(**x)))
        return torch.cat(out).numpy()

    def text(self, phrases):
        return self.cache.get(phrases, self._encode)

    def _pixels(self, pils):
        """The model's own preprocessing (224 x 224; SigLIP: bilinear, mean = std = 0.5; CLIP: bicubic, CLIP's mean and std), done here so that
        the processor classes of transformers need not be imported."""
        import numpy as np, torch
        from PIL import Image
        sig = self.cfg['siglip']
        x = np.stack([np.asarray(p.convert('RGB').resize((224, 224), Image.BILINEAR if sig else Image.BICUBIC), dtype=np.float32) / 255.0 for p in pils])
        mean, std = ((0.5, 0.5, 0.5), (0.5, 0.5, 0.5)) if sig else ((0.48145466, 0.4578275, 0.40821073), (0.26862954, 0.26130258, 0.27577711))
        return torch.from_numpy((x - np.array(mean, np.float32)) / np.array(std, np.float32)).permute(0, 3, 1, 2).contiguous()

    def _trace(self):
        """Full model -> image side as TorchScript + the logit scale, saved for the next runs."""
        import torch
        self.load(); outer = self

        class Vision(torch.nn.Module):                               # only the image tower (and CLIP's projection): the text tower is not saved
            def __init__(self):
                super().__init__(); self.v = outer.model.vision_model; self.p = getattr(outer.model, 'visual_projection', None)

            def forward(self, x):
                o = self.v(pixel_values=x)[1]                        # pooled output
                return outer._unit(o if self.p is None else self.p(o))
        self.vision = Vision().eval(); self._scale = float(self.model.logit_scale.exp())
        with torch.no_grad():
            x = torch.rand(3, 3, 224, 224) * 2 - 1
            if float((self.vision(x) - self._unit(self.model.get_image_features(pixel_values=x))).abs().max()) > 1e-4:
                raise RuntimeError(f'{self.key}: image tower does not reproduce get_image_features')
        try:
            import warnings
            t = time.time(); CACHE_DIR.mkdir(parents=True, exist_ok=True)
            with warnings.catch_warnings(), torch.no_grad():
                warnings.simplefilter('ignore')
                ts = torch.jit.trace(self.vision, torch.rand(2, 3, 224, 224) * 2 - 1, strict=False, check_trace=False)
            tmp = self.f_vision.with_suffix('.tmp'); ts.save(str(tmp)); os.replace(tmp, self.f_vision)
            self.f_meta.write_text(json.dumps(dict(scale=self._scale, repo=self.cfg['repo'])), encoding='utf-8')
            log(f'[time] image side saved for fast starts in {time.time() - t:.1f}s -> {self.f_vision}')
        except Exception as e:
            log('[cache] image side not saved (the next start is slow again):', e)

    def ready(self):
        """Image side + scale, from the saved file when there is one."""
        if self.vision is None:
            import torch
            try:
                import warnings
                t = time.time(); self._scale = float(json.loads(self.f_meta.read_text(encoding='utf-8'))['scale'])
                with warnings.catch_warnings():
                    warnings.simplefilter('ignore'); self.vision = torch.jit.load(str(self.f_vision), map_location='cpu').eval()
                log(f'[time] {self.key} image side loaded in {time.time() - t:.1f}s')
            except Exception:
                self._trace()
        return self

    def images(self, pils):
        import torch
        self.ready()
        with torch.no_grad():
            return self.vision(self._pixels(pils))

    def scale(self):
        return self.ready()._scale


def square(pil):
    """Pad to a square with the picture's mean colour: the model's own resize would squash or cut a long dish."""
    from PIL import Image, ImageStat
    w, h = pil.size
    if abs(w - h) <= 0.1 * max(w, h):
        return pil
    s = max(w, h); bg = Image.new('RGB', (s, s), tuple(int(v) for v in ImageStat.Stat(pil).mean[:3]))
    bg.paste(pil, ((s - w) // 2, (s - h) // 2))
    return bg


class Regions:
    """Dish regions by YOLO-World, asked for generic things on a table."""
    def __init__(self, app_dir: Path, namers: dict):
        self.det = None; self.words = DETECT_FOOD + DETECT_CONTAINER + DETECT_OTHER
        weights = app_dir / 'models' / 'yolov8s-worldv2.pt'
        if not weights.exists():
            log(f'[regions] {weights} not found: grid only'); return
        import torch
        os.environ.setdefault('YOLO_OFFLINE', '1')
        from ultralytics import YOLOWorld
        t = time.time()
        feats = torch.from_numpy(namers[YOLO_TEXT].text(self.words))      # given directly: ultralytics would load (or download) its own CLIP for this
        self.det = YOLOWorld(str(weights))
        self.det.model.txt_feats = feats.reshape(1, len(self.words), -1)
        self.det.model.model[-1].nc = len(self.words); self.det.model.names = dict(enumerate(self.words)); self.det.predictor = None
        log(f'[time] detector loaded in {time.time() - t:.1f}s')

    def find(self, pil, imgsz: int):
        if self.det is None:
            return []
        import numpy as np
        W, H = pil.size
        r = self.det.predict(np.ascontiguousarray(np.asarray(pil)[:, :, ::-1]), conf=0.05, imgsz=imgsz, verbose=False, max_det=100)[0]
        raw = sorted(((tuple(float(v) for v in b.xyxy[0].tolist()), float(b.conf[0]), self.words[int(b.cls[0])]) for b in r.boxes), key=lambda d: -d[1])
        keep = []
        for d in raw:                                                # one box per thing, whatever it was called
            if all(iou(d[0], k[0]) < 0.6 for k in keep):
                keep.append(d)
        food = []
        for d in keep:
            area = (d[0][2] - d[0][0]) * (d[0][3] - d[0][1]) / (W * H)
            if d[2] not in DETECT_FOOD or not 0.004 <= area <= 0.6:
                continue
            if sum(1 for k in keep if k is not d and k[2] in DETECT_FOOD and inside(k[0], d[0]) > 0.8) >= 2:      # a tray called 'plate': its dishes are the regions
                continue
            food.append(d)
        log(f'[regions] {len(raw)} boxes, {len(keep)} after overlap, {len(food)} dish regions')
        return [d[0] for d in food[:24]]


def grid(pil):
    W, H = pil.size; out = [(0, 0, W, H)]
    for n in (2, 3):
        tw, th = W / n, H / n
        out += [(x * tw, y * th, (x + 1) * tw, (y + 1) * th) for y in range(n) for x in range(n)]
    return out


class Meal:
    def __init__(self, a):
        os.environ.setdefault('HF_HUB_OFFLINE', '1'); os.environ.setdefault('TRANSFORMERS_OFFLINE', '1')
        self.a = a; self.namers = {a.model: Namer(a.model)}
        self.namers.setdefault(YOLO_TEXT, Namer(YOLO_TEXT))
        self.namer = self.namers[a.model].ready()
        self.regions = Regions(Path(a.app_dir), self.namers) if not a.grid else None
        self.model_name = ('grid' if a.grid or self.regions.det is None else 'yolov8s-worldv2 regions') + f" + {MODELS[a.model]['repo']} zero-shot"

    def labels(self, custom, add_builtin=False):
        lang = MODELS[self.a.model]['lang']; names, groups = [], []
        builtin = [k for k in LABELS if k not in ONLY_IF_ASKED]
        for n in (builtin if custom is None else list(custom) + builtin if add_builtin else custom):
            ps = phrases_for(n, lang)
            if not ps:
                log(f'[labels] {n!r} cannot be read by {self.a.model} (no English reading): left out')
            elif n not in names:
                names.append(n); groups.append(ps)
        if not names:
            raise ValueError('no usable labels')
        return names, groups

    def run(self, image: str, custom=None, top: int = 8, min_score=None, add_builtin=False, bonus=0.0):
        import torch
        from PIL import Image, ImageOps
        if not isinstance(image, Image.Image) and not Path(image).is_file():
            raise FileNotFoundError(f'no such image: {image}')
        pil = (image if isinstance(image, Image.Image) else ImageOps.exif_transpose(Image.open(image))).convert('RGB'); W, H = pil.size
        names, groups = self.labels(custom, add_builtin); lang = MODELS[self.a.model]['lang']
        if min_score is None:
            min_score = self.a.min_score if self.a.min_score is not None else (0.35 if custom is not None and not add_builtin else 0.20)
        phrases, owner = [], []
        for i, g in enumerate(groups):
            phrases += g; owner += [i] * len(g)
        nots = ([f'{p} 사진' for p in NOT_FOOD_KO] if lang in ('ko', 'both') else []) + ([f'a photo of {p}.' for p in NOT_FOOD_EN] if lang in ('en', 'both') else [])
        phrases += nots; owner += [len(names)] * len(nots)
        T = torch.from_numpy(self.namer.text(phrases)); owner_t = torch.tensor(owner)

        t = time.time(); found_boxes = self.regions.find(pil, self.a.imgsz) if self.regions else []; t_reg = time.time() - t
        use_grid = len(found_boxes) < 2
        boxes = grid(pil) if use_grid else found_boxes
        crops = []
        for x0, y0, x1, y1 in boxes:
            px, py = (0, 0) if use_grid else (0.04 * (x1 - x0), 0.04 * (y1 - y0))
            crops.append(square(pil.crop((max(0, int(x0 - px)), max(0, int(y0 - py)), min(W, int(x1 + px)), min(H, int(y1 + py))))))
        t = time.time(); E = self.namer.images(crops)
        per = torch.full((len(crops), len(names) + 1), -1.0).scatter_reduce(1, owner_t.expand(len(crops), -1), E @ T.T, reduce='amax')   # best phrase of each label; last column: not food
        logit = self.namer.scale() * per
        if add_builtin and custom and bonus:                         # a dish on the menu is likelier than one that is not
            on_menu = set(custom); logit[:, [i for i, n in enumerate(names) if n in on_menu]] += bonus
        prob = logit.softmax(1)
        log(f'[time] regions {t_reg:.1f}s, naming {len(crops)} crops {time.time() - t:.1f}s' + (' (grid: no dish regions found)' if use_grid else ''))
        found, kept = {}, []
        for i in sorted(range(len(boxes)), key=lambda i: -float(prob[i].max())):
            k = int(prob[i].argmax()); p = float(prob[i, k]); box = boxes[i]
            top3 = [(names[j] if j < len(names) else '(음식 아님)', round(float(prob[i, j]), 2)) for j in prob[i].topk(min(3, prob.shape[1])).indices.tolist()]
            log(f'  crop {i:2d} {[int(v) for v in box]} -> {top3}')
            if not use_grid:
                if any(iou(box, b) > 0.4 for b in kept):             # the same dish boxed twice: the surer naming stands
                    continue
                kept.append(box)
            if k == len(names) or p < min_score:
                continue
            if names[k] not in found:
                found[names[k]] = dict(name=names[k], score=round(p, 3), box=None if use_grid else [int(round(v)) for v in box])
        return sorted(found.values(), key=lambda d: -d['score'])[:max(1, top)]


def read_labels(x):
    if x is None:
        return None
    if isinstance(x, str):
        x = json.loads(Path(x).read_text(encoding='utf-8-sig'))
    if isinstance(x, dict):
        x = x.get('labels') or x.get('foods') or list(x)
    return [str(v.get('name') if isinstance(v, dict) else v).strip() for v in x if v]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--image')
    ap.add_argument('--labels', help='json file: a list of Korean dish names (default: the built-in list)')
    ap.add_argument('--add-builtin', action='store_true', help='--labels are added to the built-in list instead of replacing it')
    ap.add_argument('--menu-bonus', type=float, default=0.0, help='with --add-builtin: added to the logit of the --labels names')
    ap.add_argument('--top', type=int, default=8)
    ap.add_argument('--model', choices=list(MODELS), default='siglip2')
    ap.add_argument('--app-dir', default=APP_DIR, help='measurement app folder (only its models/ is read)')
    ap.add_argument('--min-score', type=float, default=None, help='default 0.20 with the built-in list, 0.35 with --labels')
    ap.add_argument('--imgsz', type=int, default=640)
    ap.add_argument('--grid', action='store_true', help='skip the detector, use tiles')
    ap.add_argument('--serve', action='store_true', help='keep the models loaded; one request per stdin line')
    a = ap.parse_args()
    if not a.serve and not a.image:
        ap.error('--image or --serve')

    out_fd = os.dup(1); os.dup2(2, 1)                               # anything a library prints goes to stderr; the JSON goes to the real stdout

    def emit(res):
        os.write(out_fd, (json.dumps(res, ensure_ascii=False) + '\n').encode('utf-8'))

    def answer(meal, t0, image, labels, top, add=None, bonus=None):
        res = dict(foods=[], model=meal.model_name if meal else a.model, seconds=0.0)
        try:
            res['foods'] = meal.run(image, read_labels(labels), top, add_builtin=a.add_builtin if add is None else bool(add), bonus=a.menu_bonus if bonus is None else float(bonus))
        except Exception as e:
            import traceback
            traceback.print_exc(file=sys.stderr); res['error'] = f'{type(e).__name__}: {e}'
        res['seconds'] = round(time.time() - t0, 2); emit(res)
        return res

    try:
        meal = Meal(a)
    except Exception as e:
        import traceback
        traceback.print_exc(file=sys.stderr); emit(dict(foods=[], model=a.model, seconds=round(time.time() - T0, 2), error=f'{type(e).__name__}: {e}'))
        return 1
    log(f'[time] ready in {time.time() - T0:.1f}s')
    if not a.serve:
        return 1 if 'error' in answer(meal, T0, a.image, a.labels, a.top) else 0
    for line in sys.stdin.buffer:
        line = line.decode('utf-8-sig').strip()
        if not line:
            continue
        t0 = time.time()
        try:
            req = json.loads(line) if line.startswith('{') else dict(image=line)
        except Exception:
            req = dict(image=line)
        answer(meal, t0, req.get('image', ''), req.get('labels', a.labels), int(req.get('top', a.top)), req.get('add'), req.get('bonus'))
    return 0


if __name__ == '__main__':
    sys.exit(main())
