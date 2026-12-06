"""
급식표 → 그날의 후보 음식과, 메뉴마다의 기준 저작 수 근거 (계획서 09, 묶음 E).

급식표 파일 형식 (UTF-8 텍스트, 한 줄에 하루):
    2026-11-16: 잡곡밥, 미역국, 제육볶음, 시금치나물, 배추김치, 요구르트
    2026-11-17, 카레라이스, 계란국, 돈까스, 깍두기
날짜가 없으면(메뉴만 한 줄) 어느 날짜에나 쓴다. csv 처럼 쉼표로만 나눠도 된다.

메뉴 이름 하나에서 두 가지를 정한다 (RULES, 위에서부터 먼저 맞는 낱말):
  1) 카메라가 구분할 음식 분류 (food_db.json 의 28개 중 하나)
  2) 기준 저작 수의 근거 — 세 수준 (food_lit.py):
       measured  그 음식 자체를 잰 문헌값
       similar   가장 가까운 측정 음식의 값을 빌림
       grade     단단함 등급(1~5)만 알 때: 그 등급의 측정 음식들의 가운데값. 거친 값이다.
  어디에도 안 맞는 메뉴는 이름의 조리법 낱말로 등급을 짐작해(grade) 값을 주고, 카메라 분류는 없다고 표시한다(보호자가 1~5 키로 지정).
모든 음식을 잴 수는 없다. 그래서 값마다 어느 수준인지 같이 내보낸다. 이 대응표는 첫 판이며 센터의 실제 급식표로 고쳐야 한다.
"""
from __future__ import annotations

import re
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import food_lit as fl

M, S, G = 'measured', 'similar', 'grade'
# (메뉴 이름에 들어 있는 낱말들, 카메라 분류, 문헌 음식 이름 또는 None, 수준, 등급(문헌 음식이 없을 때))
RULES: List[Tuple[Tuple[str, ...], Optional[str], Optional[str], str, Optional[int]]] = [
    # --- 아주 무른 것
    (('미음', '스프', '수프', '죽'), '죽', '죽', M, 1),
    (('요구르트', '요거트', '푸딩', '젤리', '무스'), '요거트', '젤리', S, 1),
    (('아이스크림', '샤베트'), '요거트', '아이스크림', M, 1),
    (('계란찜', '달걀찜'), '계란찜', '연두부', S, 1),
    (('순두부', '연두부'), '두부', '연두부', M, 1),
    (('유부',), '두부', '유부', M, 4),
    (('두부',), '두부', None, G, 2),                       # 부침·조림 두부: 연두부(7회)와 유부(47회) 사이, 직접 잰 값 없음
    # --- 밥·면·떡
    (('찰밥', '약밥', '약식'), '밥', '찰밥', M, 3),
    (('함박', '떡갈비', '미트볼', '완자', '동그랑땡', '너비아니', '다짐'), '고기', '다진 소고기', S, 3),
    (('떡볶이', '떡국', '떡꼬치', '가래떡', '인절미', '송편', '떡'), '떡', '떡', M, 4),
    (('우동', '칼국수', '수제비', '쫄면'), '면', '우동', S, 3),
    (('잡채', '당면'), '면', '당면', M, 3),
    (('스파게티', '파스타', '국수', '라면', '짜장', '짬뽕', '냉면', '소면', '면'), '면', '스파게티', S, 3),
    # --- 단백질 반찬
    (('오징어', '낙지', '쭈꾸미', '주꾸미', '문어'), '오징어', '삶은 오징어', S, 4),
    (('대창', '곱창', '막창'), '대창', None, G, 4),
    (('멸치', '쥐포', '진미채', '육포', '북어채', '황태채'), None, None, G, 4),
    (('땅콩', '견과', '아몬드', '호두', '잣'), '견과', '땅콩', S, 5),
    (('어묵', '오뎅', '맛살', '게맛살'), '어묵', '어묵볼', S, 3),
    (('생선', '고등어', '갈치', '삼치', '조기', '가자미', '동태', '코다리', '연어', '참치', '임연수', '꽁치', '대구', '명태'), '생선', '생선 살', S, 2),
    (('새우', '조개', '홍합', '바지락', '굴', '전복'), None, None, G, 3),
    (('닭', '치킨', '너겟', '오리'), '고기', '닭가슴살', S, 3),
    (('스테이크', '갈비', '장조림', '육전'), '고기', '스테이크', S, 4),
    (('소시지', '소세지', '햄', '베이컨', '스팸'), '고기', '햄', S, 3),
    (('돈까스', '돈가스', '탕수육', '제육', '삼겹', '보쌈', '수육', '불고기', '돼지', '소고기', '쇠고기', '고기'), '고기', '구운 삼겹살', S, 4),
    (('계란말이', '달걀말이', '계란후라이', '달걀후라이', '삶은계란', '삶은 계란', '삶은달걀', '메추리알', '계란장', '계란', '달걀'), '계란', '삶은 달걀', S, 2),
    (('스크램블', '오믈렛', '에그'), '계란', '으깬 달걀', S, 1),
    (('치즈',), None, '치즈', M, 3),
    # --- 채소
    (('깍두기', '총각김치', '석박지', '단무지', '무말랭이'), '김치', '깍두기', S, 4),
    (('김치', '동치미', '장아찌'), '김치', None, G, 3),             # 배추김치: 직접 잰 값 없음
    (('피클', '오이지'), '김치', '오이 피클', M, 3),
    (('무생채', '채무침', '생채', '도라지', '우엉', '연근', '더덕'), '나물', '채 썬 파파야', S, 4),
    (('고사리', '취나물', '미나리', '열무', '부추', '깻잎', '쌈', '상추', '겉절이', '샐러드', '양배추'), '나물', '카이란', S, 3),
    (('시금치', '숙주', '콩나물', '청경채', '배추', '애호박', '가지', '나물', '무침'), '나물', '청경채', S, 3),
    (('버섯',), '나물', '생버섯', S, 3),
    (('당근스틱', '오이스틱', '생당근'), '당근', '생당근', M, 5),
    (('당근',), '당근', '익힌 당근', M, 3),
    (('으깬감자', '으깬 감자', '매쉬', '감자샐러드', '고구마무스', '단호박샐러드'), '감자', '으깬 감자', S, 1),
    (('감자', '고구마', '단호박', '호박', '옥수수', '밤'), '감자', '통감자', S, 2),
    # --- 빵·과자·과일
    (('빵', '토스트', '샌드위치', '케이크', '머핀', '핫케이크', '와플', '핫도그', '버거', '피자'), '빵', '식빵', S, 2),
    (('과자', '쿠키', '크래커', '칩', '시리얼', '강정', '뻥튀기'), '과자', '감자칩', S, 3),
    (('사과', '배', '단감', '참외'), '사과', '생사과', S, 4),
    (('바나나',), '바나나', '무른 과일', S, 2),
    (('딸기',), '딸기', '무른 과일', S, 2),
    (('귤', '오렌지', '한라봉'), '귤', '무른 과일', S, 2),
    (('샤인머스켓', '청포도'), '샤인머스켓', '무른 과일', S, 2),
    (('포도',), '포도', '무른 과일', S, 2),
    (('멜론', '수박', '망고', '복숭아', '키위', '파인애플', '토마토', '과일'), None, '무른 과일', S, 2),
    # --- 국물, 한 그릇 음식 (맨 끝: 앞의 재료 낱말이 먼저 잡히게)
    (('국', '찌개', '탕', '전골'), '두부', None, G, 2),             # 국 건더기: 무른 쪽으로 봄
    (('카레', '하이라이스', '덮밥', '볶음밥', '비빔밥', '주먹밥', '김밥', '라이스', '밥'), '밥', '흰쌀밥', S, 2),
    (('만두', '교자', '딤섬', '춘권'), None, None, G, 3),
    (('김구이', '김자반', '구이김', '조미김'), None, None, G, 2),
    (('전', '부침', '튀김', '까스', '커틀릿', '고로케'), None, None, G, 3),
    (('조림', '볶음', '구이', '찜'), None, None, G, 3),
]
RICE_DIRECT = ('쌀밥', '흰밥', '백미밥', '잡곡밥', '현미밥', '보리밥', '흑미밥', '기장밥', '공기밥', '밥')     # 이 이름 자체면 밥을 직접 잰 것으로 본다
SOUP_END = ('국', '찌개', '탕', '전골')                    # 이름이 이렇게 끝나면 국물 음식: 재료 낱말(계란국의 '계란')보다 먼저 본다
DRINKS = ('우유', '두유', '주스', '쥬스', '식혜', '수정과', '음료', '차', '물', '요구르트음료')   # 씹지 않는 것: 저작 목표 없음
ALWAYS = ['빈 숟가락', '빈 입']            # 분류 후보에 항상 넣는다


def parse(path) -> Dict[Optional[str], List[str]]:
    """-> {날짜 문자열 또는 None: [메뉴 이름, ...]}"""
    out: Dict[Optional[str], List[str]] = {}
    for line in Path(path).read_text(encoding='utf-8-sig').splitlines():
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        m = re.match(r'^(\d{4}[-./]\d{1,2}[-./]\d{1,2})\s*[:,]\s*(.*)$', line)
        date, rest = (None, line) if not m else (re.sub(r'[./]', '-', m.group(1)), m.group(2))
        if date:
            y, mo, d = date.split('-'); date = f'{int(y):04d}-{int(mo):02d}-{int(d):02d}'
        items = [x.strip() for x in re.split(r'[,/·\t]+', rest) if x.strip()]
        out.setdefault(date, []).extend(items)
    return out


def match_detail(name: str, foods) -> dict:
    """메뉴 이름 하나 → dict(menu, cls 카메라 분류 또는 None, ref 문헌 근거, level, matched 규칙에 걸렸는지)."""
    if name in RICE_DIRECT and '밥' in foods:
        return dict(menu=name, cls='밥', ref=fl.ref_for('흰쌀밥', 2, M, name), level=M, matched=True)
    if name in DRINKS or any(name.endswith(w) for w in ('우유', '주스', '쥬스', '음료')):
        return dict(menu=name, cls=None, ref=None, level='drink', matched=True)
    if name.endswith(SOUP_END) and not name.startswith('떡'):
        c = '두부' if '두부' in foods else None
        return dict(menu=name, cls=c, ref=fl.ref_for(None, 2, G, name), level=G, matched=True, note='국 건더기는 무른 쪽(2등급)으로 봄. 고기·떡이 든 국은 따로 지정 필요')
    for words, cls, lit, level, grade in RULES:
        if any(w in name for w in words):
            c = cls if (cls in foods) else None
            ref = fl.ref_for(lit, grade if grade else (foods[c]['tier'] if c else 3), level, name)
            return dict(menu=name, cls=c, ref=ref, level=ref['level'], matched=True)
    return dict(menu=name, cls=None, ref=fl.ref_for(None, 3, G, name), level=G, matched=False)


def match_one(name: str, foods) -> Optional[str]:
    """메뉴 이름 → 카메라 분류(없으면 None). 예전 호출과 같은 모양."""
    if name in foods:
        return name
    d = match_detail(name, foods)
    return d['cls'] if d['matched'] else None


def _at12(ref: dict) -> float:
    if ref.get('line'):
        return ref['line']['a'] + ref['line']['b'] * 12.0
    if not ref.get('g'):
        return float(ref['chews'])
    if ref.get('amount') == 'power':
        return ref['chews'] * (12.0 / ref['g']) ** 0.74
    return ref['chews'] * (15.0 + 1.74 * 12.0) / (15.0 + 1.74 * ref['g'])


UTENSIL = re.compile(r'\s*[\(\[](손|젓가락|포크)[\)\]]\s*$')


def natural_bite_g(ref: dict) -> Optional[float]:
    """숟가락으로 뜨지 않는 음식(손·젓가락·포크로 집어 베어 무는 것)의 한 입 크기.
    측정/비슷한 음식이 있으면 그 논문에서 사람들이 스스로 정한 한 입(g), 등급 추정이면 그 등급 측정 음식들의 한 입 크기 가운데값."""
    from statistics import median
    if ref.get('lit') in fl.LIT and fl.LIT[ref['lit']][0]:
        return float(fl.LIT[ref['lit']][0])
    m = re.search(r'단단함 (\d)등급', ref.get('src', ''))
    v = [x[0] for x in fl.LIT.values() if m and x[2] == int(m.group(1)) and x[0]]
    return round(float(median(v)), 1) if v else None


def candidates(path, date: Optional[str], foods) -> dict:
    """그날 메뉴 → 후보 음식과 근거.  foods = food_db.json 의 'foods'.  date 가 없거나 그 날짜가 없으면 날짜 없는 줄을 쓴다.
    class_refs: 카메라 분류마다 오늘 쓸 근거. 한 분류에 메뉴가 둘 이상이면(제육볶음과 닭갈비) 횟수가 더 큰 쪽을 쓴다(덜 씹는 쪽으로 틀리지 않게)."""
    table = parse(path)
    menu = table.get(date) or table.get(None) or []
    details = []
    for m in menu:                                           # '대창구이(손)' : 숟가락이 아닌 도구 → 한 입 크기를 숟가락 양 대신 그 음식의 자연스러운 한 입으로
        u = UTENSIL.search(m); d = match_detail(UTENSIL.sub('', m), foods)
        if u and d.get('ref'):
            g = natural_bite_g(d['ref'])
            d['ref'] = {**d['ref'], 'utensil': u.group(1), **({'portion_g': g} if g else {})}; d['utensil'] = u.group(1)
        details.append(d)
    menu = [d['menu'] for d in details]
    cand, class_refs = [], {}
    for d in details:
        c = d['cls']
        if not c or not d['ref']:
            continue
        if c not in cand:
            cand.append(c)
        if c not in class_refs or _at12(d['ref']) > _at12(class_refs[c]['ref']):
            class_refs[c] = dict(ref=d['ref'], menu=d['menu'], level=d['level'])
    for c, v in class_refs.items():
        v['menus'] = [d['menu'] for d in details if d['cls'] == c]
    return dict(date=date if date in table else None, menu=menu, pairs=[(d['menu'], d['cls'] if d['matched'] else None) for d in details], candidates=cand,
                unmatched=[d['menu'] for d in details if not d['matched']], no_camera_class=[d['menu'] for d in details if d['matched'] and not d['cls'] and d['level'] != 'drink'],
                details=details, class_refs=class_refs, classes=cand + [a for a in ALWAYS if a in foods])
