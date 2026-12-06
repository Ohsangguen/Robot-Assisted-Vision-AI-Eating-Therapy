"""
Preparation stage: runs once before the meal.

    who (age, sex, this person's own chewing-force baseline)  +  today's menu
        -> (a) the foods the camera has to tell apart today (tracking candidates)
        -> (b) for each of them, the reference number of chews as a function of the mouthful's weight:
               chews at 6 / 8 / 10 / 12 / 14 g and how many more chews each extra gram costs, for THIS person
        -> written to <out>_plan.json and printed, so it can be checked before anybody eats.

During the meal the planner uses exactly the same function (norm_model.reference_for_food) with the measured amount.

Person file  people/<id>.json :  age, sex, force_baseline (this person's usual chewing force as the app measures it, F-hat),
and one line per past session.  The baseline is the median of the last sessions' per-mouthful medians; a new session starts
from it instead of from nothing, so the force correction works from the first mouthful.
What it is NOT: a comparison with the average person.  F-hat has not been checked against a real force yet, so only
"this person today vs this person usually" is meaningful (plan 09, validation by EMG first).
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path
from typing import Optional

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE / 'pinn'))
try:
    import norm_model as nm                                # noqa: E402  비공개 PINN 모듈
except ImportError:
    nm = None

PEOPLE_DIR = HERE / 'people'
GRAMS = (6, 8, 10, 12, 14)


def load_person(pid: Optional[str], age=None, sex=None) -> dict:
    """Existing file wins for the stored history; age / sex given on the command line update it."""
    p = dict(id=pid, age=age, sex=sex, force_baseline=None, sessions=[])
    if pid:
        f = PEOPLE_DIR / f'{pid}.json'
        if f.exists():
            p.update(json.loads(f.read_text(encoding='utf-8')))
            if age is not None:
                p['age'] = age
            if sex is not None:
                p['sex'] = sex
    return p


def save_session(person: dict, bite_force_medians, bites: int, chews: int, foods: list):
    """Append this meal and refresh the baseline. Nothing is written for an anonymous run (no id)."""
    if not person.get('id'):
        return None
    import numpy as np
    fm = float(np.median(bite_force_medians)) if len(bite_force_medians) >= 3 else None
    person.setdefault('sessions', []).append(dict(date=time.strftime('%Y-%m-%d %H:%M'), bites=int(bites), chews=int(chews), force_median=fm, foods=foods, model=person.get('force_model'), face_mm=person.get('face_mm')))
    same = [s for s in person['sessions'] if s.get('model') == person.get('force_model')]      # forces of different models are not on one scale
    recent = [s['force_median'] for s in same[-5:] if s.get('force_median')]
    if recent:
        person['force_baseline'] = float(np.median(recent))
    PEOPLE_DIR.mkdir(exist_ok=True)
    f = PEOPLE_DIR / f"{person['id']}.json"
    f.write_text(json.dumps(person, ensure_ascii=False, indent=1), encoding='utf-8')
    return f


def build_plan(person: dict, classes: Optional[list], foods: dict, menu: Optional[dict] = None, spoon_g: float = 12.0) -> dict:
    prof = nm.Profile(person.get('age'), person.get('sex'))
    names = [n for n in (classes or list(foods)) if n in foods and foods[n].get('tier', 0) > 0]
    over = (menu or {}).get('class_refs') or {}
    foods = {n: ({**v, 'ref': over[n]['ref']} if n in over else v) for n, v in foods.items()}      # today's menu decides which literature food stands for each class
    rows = []
    for n in names:
        refs = {g: nm.reference_for_food(foods[n], g, prof, foods[n].get('base', 15)) for g in GRAMS}
        r = refs[12] if 12 in refs else next(iter(refs.values()))
        rows.append(dict(food=n, tier=foods[n].get('tier'), chews_by_gram={str(g): refs[g].chews for g in GRAMS}, per_gram=r.per_gram_at,
                         level=(over[n]['level'] if n in over else ('measured' if foods[n].get('ref') else 'none')), menus=(over[n]['menus'] if n in over else None),
                         basis=r.basis, source=r.source, age_factor=r.age_factor, sex_factor=r.sex_factor, notes=r.notes, target_d50_mm=r.target_d50))
    items = []
    for d in (menu or {}).get('details') or []:
        if d['ref'] is None:
            items.append(dict(menu=d['menu'], level=d['level'], camera_class=None, chews_at_12g=None, source='씹지 않는 것')); continue
        r = nm.reference_for_food({'ref': d['ref']}, spoon_g, prof, 15)
        items.append(dict(menu=d['menu'], level=d['level'], camera_class=d['cls'], chews_at_12g=r.chews, source=d['ref']['src'], spread=d['ref'].get('spread'), note=d.get('note')))
    return dict(made=time.strftime('%Y-%m-%d %H:%M:%S'), menu_items=items, class_overrides={k: v['ref'] for k, v in over.items()}, person=dict(id=person.get('id'), age=person.get('age'), sex=person.get('sex'),
                                                                      force_baseline=person.get('force_baseline'), past_sessions=len(person.get('sessions', []))),
                menu=(menu or {}).get('menu'), unmatched_menu=(menu or {}).get('unmatched'), tracking_candidates=list(classes) if classes else 'all',
                assumed_mouthful_g=spoon_g, foods=rows,
                limits=['양(g)은 아직 재지 못한다: 한 입을 %.0f g 으로 가정한다.' % spoon_g,
                        '음식별 값은 건강한 성인이 삼키기까지 씹은 평균 횟수이며 안전 기준으로 검증된 값이 아니다.',
                        '개인 저작력 기준은 같은 사람의 이전 식사와의 비교다. 평균적인 사람과의 비교는 F̂ 를 실제 힘으로 검증한 뒤에 가능하다.'])


def text(plan: dict) -> str:
    p = plan['person']
    out = [f"[준비] 대상자 {p['id'] or '(이름 없음)'}  나이 {p['age']}  성별 {p['sex']}  저작력 기준 "
           f"{('%.0f N (지난 %d회 식사)' % (p['force_baseline'], p['past_sessions'])) if p['force_baseline'] else '없음(이번 식사 안에서 잡음)'}",
           f"[준비] 급식 {plan['menu']}  → 추적 후보 {plan['tracking_candidates']}" + (f"  대응 못 한 메뉴 {plan['unmatched_menu']}" if plan['unmatched_menu'] else ''),
           '[준비] 음식별 기준 저작 수 (한 입 g 별)   ' + '  '.join(f'{g:>3d}g' for g in GRAMS) + '   g당   근거']
    LV = {'measured': '측정값', 'similar': '비슷한 음식', 'grade': '등급 추정', 'drink': '음료', 'none': '문헌값 없음'}
    if plan.get('menu_items'):
        out.append('[준비] 메뉴별 근거 (한 입 %.0f g 기준 횟수)' % plan['assumed_mouthful_g'])
        for it in plan['menu_items']:
            out.append(f"       {it['menu']}  →  {LV[it['level']]}  {'' if it['chews_at_12g'] is None else str(it['chews_at_12g']) + '회'}  "
                       f"[카메라 분류: {it['camera_class'] or '없음'}]  {it['source']}" + (f"  ※ {it['note']}" if it.get('note') else ''))
        n = [it for it in plan['menu_items'] if it['level'] != 'drink']
        out.append('[준비] 수준별: ' + ', '.join(f"{LV[k]} {sum(1 for it in n if it['level'] == k)}개" for k in ('measured', 'similar', 'grade')) + f" (메뉴 {len(n)}개)")
    for r in plan['foods']:
        kind = {'line': '음식 자체의 양별 자료', 'point': '한 점 + 밥의 증가 비율(가정)', 'power': '한 점 + 땅콩 분쇄 법칙 g^0.74', 'piece': '조각당 값', 'base': '문헌값 없음'}[r['basis']]
        out.append(f"       {r['food']:<6s}                              " + '  '.join(f"{r['chews_by_gram'][str(g)]:>4d}" for g in GRAMS)
                   + f"   {r['per_gram'] if r['per_gram'] is not None else '-':>4}   {kind}" + (' · 근거 약함' if '근거 약함' in r['notes'] else '') + (f" · 삼키기 직전 입자 {r['target_d50_mm']} mm" if r.get('target_d50_mm') else ''))
    out += ['[준비] ' + s for s in plan['limits']]
    return '\n'.join(out)


if __name__ == '__main__':                                  # python prep.py 16 F [급식표 파일] [날짜]
    foods = json.loads((HERE / 'food_db.json').read_text(encoding='utf-8'))['foods']
    age = float(sys.argv[1]) if len(sys.argv) > 1 else None; sex = sys.argv[2] if len(sys.argv) > 2 else None
    classes = menu = None
    if len(sys.argv) > 3:
        import menu as menu_mod
        menu = menu_mod.candidates(sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else None, foods); classes = menu['classes']
    print(text(build_plan(load_person(None, age, sex), classes, foods, menu)))
