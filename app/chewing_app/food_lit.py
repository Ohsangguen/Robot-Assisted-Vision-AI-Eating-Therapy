"""
Literature table of "one mouthful (g) -> chews until swallowing" in healthy adults, and how a menu item that is NOT in the
table gets a value anyway.

Three levels, always reported with the value (plan 09 / user decision 2026-11-15: we cannot measure every food, so say which
level a number comes from and derive the rest as far as the evidence goes):

    'measured'   the food itself was measured                                   (rice, tofu, boiled egg, peanuts ...)
    'similar'    borrowed from the closest measured food                        (제육볶음 <- roasted pork belly)
    'grade'      only the hardness grade (1-5) is known: the middle of the measured foods of that grade, at 8 g.
                 The measured foods of one grade differ by a factor of two or more, so this is a rough value.

Sources (numbers read from the papers, see 10_문헌조사 and 12_입자크기 documents):
    F  Forde et al. 2017, Food Funct 8:595, table 2 — Singapore, 12 adults, bite size and chews per bite of 47 foods
    K  Kitte et al. 2017 — Japan, 20 women, rice ball 5/10/20 g -> 22.3/34.5/49.1 chews (line 15.0 + 1.74 g)
    J  Jalabert-Malbos et al. 2007, Food Qual Prefer 18:803, tables 1-2, fig. 3 — France, 10 adults, 3.5-4 g
    G  Kang et al. 2016, Ann Rehabil Med 40:447 — Korea, 15 young adults, 8 g (its rice value is higher than other studies)
    P  Park et al. 2022, BMC Geriatr 22:384 — Korea, 24 women aged 65-85, one 1.5 cm cube of radish kimchi
"""
from __future__ import annotations

from statistics import median
from typing import Optional

# name: (grams or None for 'per piece', chews, hardness grade 1-5, source)
LIT = {
    '흰쌀밥':      (9.5, 20.3, 2, 'Y'),      # eaten as usual (365 adults); lab values for rice alone are higher (Kitte 10 g 34.5, Choy 6.2 g 30.3)
    '찰밥':        (9.0, 31.6, 3, 'F'),
    '죽':          (8.0, 17.6, 1, 'G'),
    '연두부':      (8.1, 7.1, 1, 'F'),
    '유부':        (5.3, 47.3, 4, 'F'),
    '삶은 달걀':   (8.9, 24.0, 2, 'F'),
    '으깬 달걀':   (6.7, 12.9, 1, 'F'),
    '달걀 흰자':   (4.0, 14.3, 2, 'J'),
    '식빵':        (5.0, 30.3, 2, 'F'),
    '통감자':      (8.5, 26.6, 2, 'F'),
    '으깬 감자':   (7.0, 11.1, 1, 'F'),
    '생선 살':     (8.1, 12.7, 2, 'F'),
    '어묵볼':      (11.9, 30.2, 3, 'F'),
    '청경채':      (8.6, 20.9, 3, 'F'),
    '카이란':      (7.0, 25.9, 3, 'F'),
    '채 썬 파파야': (3.9, 35.2, 3, 'F'),
    '생버섯':      (3.5, 19.9, 3, 'J'),
    '오이 피클':   (3.5, 17.3, 3, 'J'),
    '깍두기':      (None, 34.7, 4, 'P'),
    '우동':        (8.2, 24.2, 3, 'F'),
    '스파게티':    (8.3, 27.4, 3, 'F'),
    '당면':        (7.8, 21.2, 3, 'F'),
    '스테이크':    (6.3, 39.0, 4, 'F'),
    '구운 삼겹살': (6.9, 33.2, 4, 'F'),
    '닭가슴살':    (7.4, 24.5, 3, 'F'),
    '다진 소고기': (3.7, 18.5, 3, 'F'),
    '햄':          (3.5, 23.9, 3, 'J'),
    '치즈':        (3.5, 24.3, 3, 'J'),
    '삶은 오징어': (6.1, 44.3, 4, 'F'),
    '떡':          (8.2, 45.0, 4, 'F'),
    '생사과':      (8.6, 26.6, 4, 'F'),
    '무른 과일':   (11.2, 12.8, 2, 'F'),     # papaya chunks
    '생당근':      (4.0, 33.6, 5, 'J'),
    '익힌 당근':   (9.5, 30.5, 3, 'F'),
    '땅콩':        (3.5, 27.2, 5, 'J'),
    '감자칩':      (1.0, 12.4, 3, 'F'),
    '젤리':        (7.3, 2.9, 1, 'F'),
    '아이스크림':  (3.9, 5.6, 1, 'F'),
}
SRC = {'Y': 'Yoshimura 2022 (일본 365명, 평소대로 먹은 주먹밥, 계산값)', 'F': 'Forde 2017 (싱가포르 12명)', 'K': 'Kitte 2017 (일본 여성 20명)', 'J': 'Jalabert-Malbos 2007 (프랑스 10명)',
       'G': 'Kang 2016 (한국 15명)', 'P': 'Park 2022 (한국 65~85세 여성 24명, 조각당)'}
D50 = {'땅콩': 0.82, '생당근': 1.90, '햄': 1.28, '닭가슴살': 1.60, '달걀 흰자': 2.29, '치즈': 2.40, '생버섯': 1.88, '오이 피클': 3.04}   # mm before swallowing (J)
RICE_LINE = dict(a=15.0, b=1.74)
GRADE_G = 8.0


def _at(name: str, grams: float) -> float:
    """Chews for that literature food at another amount: hard foods (grade >= 4) by g^0.74, the others by the rice proportion."""
    g0, n0, grade, _ = LIT[name]
    if g0 is None:
        return n0
    if grade >= 4:
        return n0 * (grams / g0) ** 0.74
    return n0 * (15.0 + 1.74 * grams) / (15.0 + 1.74 * g0)


def grade_table() -> dict:
    """grade -> (middle value of the measured foods of that grade at 8 g, lowest, highest, how many foods)."""
    out = {}
    for gr in range(1, 6):
        v = sorted(_at(n, GRADE_G) for n, x in LIT.items() if x[2] == gr and x[0] is not None)
        if v:
            out[gr] = (round(median(v), 1), round(v[0], 1), round(v[-1], 1), len(v))
    return out


GRADE = grade_table()


def ref_for(lit_name: Optional[str], grade: Optional[int], level: str, menu_name: str = '') -> dict:
    """-> a 'ref' entry in the form norm_model.reference_for_food understands, plus level / basis text for the plan."""
    if lit_name in LIT:
        g0, n0, gr, s = LIT[lit_name]
        r = dict(g=g0, chews=n0, src=f'{SRC[s]} {lit_name} {("%.1f g" % g0) if g0 else "한 조각"}에 {n0}회', level=level, lit=lit_name,
                 conf='중' if (level == 'measured' and s in 'FKJY') else '낮음')
        if gr >= 4 and g0:
            r['amount'] = 'power'
        if lit_name in D50:
            r['d50_mm'] = D50[lit_name]
        return r
    gr = grade if grade in GRADE else 3
    mid, lo, hi, n = GRADE[gr]
    r = dict(g=GRADE_G, chews=mid, src=f'단단함 {gr}등급의 측정 음식 {n}종의 가운데값({GRADE_G:.0f} g 기준, 범위 {lo}~{hi}회)', level='grade', lit=None, conf='낮음',
             spread=(lo, hi))
    if gr >= 4:
        r['amount'] = 'power'
    return r
