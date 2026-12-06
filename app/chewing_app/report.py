"""
식사 1회 보고서 (보호자·담당자용 HTML).

    python report.py --example out.html                 # 예시 데이터로 보고서
    python report.py sessions/live_195948 out.html      # 세션 로그(_bites.csv, _pinn_chews.csv, _summary.txt)로 보고서

보고서는 수치만 담고(영상 없음), 안내 문구는 보호자가 바로 읽을 수 있는 말로 씁니다.
"""
from __future__ import annotations

import argparse
import csv
import html
import math
from datetime import datetime
from pathlib import Path

TIER_NAME = {0: '없음', 1: '매우 부드러움', 2: '부드러움', 3: '보통', 4: '질김', 5: '단단함'}


# ------------------------------------------------------------------ data
def example_meal():
    """22분 점심 식사 예시 (실제 로그가 아님)."""
    bites = []
    plan = [('밥', 2, 15), ('밥', 2, 15), ('김치', 3, 20), ('밥', 2, 15), ('국 건더기', 1, 12), ('국 건더기', 1, 12),
            ('밥', 2, 15), ('계란말이', 2, 12), ('밥', 2, 15), ('나물', 3, 20), ('밥', 2, 15), ('국 건더기', 1, 12),
            ('고기', 4, 30), ('밥', 2, 15), ('고기', 4, 30), ('밥', 2, 15), ('김치', 3, 20), ('밥', 2, 15),
            ('나물', 3, 20), ('밥', 2, 16), ('국 건더기', 1, 12), ('밥', 2, 16), ('계란말이', 2, 12), ('밥', 2, 16)]
    chews_actual = [17, 16, 22, 15, 7, 13, 16, 14, 15, 21, 16, 8, 31, 17, 27, 15, 21, 14, 22, 17, 12, 16, 13, 18]
    forces = [38, 37, 41, 36, 29, 31, 36, 34, 35, 40, 35, 30, 44, 34, 42, 33, 38, 32, 37, 33, 29, 32, 31, 31]
    slow_flags = [False, False, False, False, True, False, False, False, False, False, False, True, False, False, False,
                  False, False, False, False, False, True, False, False, False]
    t = 0.0
    for i, ((food, tier, target), chews, f, slow) in enumerate(zip(plan, chews_actual, forces, slow_flags), start=1):
        dur = 1.2 + chews * 0.62 + 2.5
        bites.append(dict(idx=i, t_start=t, t_end=t + dur, food=food, tier=tier, target=target, chews=chews,
                          force=f, reached=chews >= target, slow=slow, ended_by='swallow'))
        t += dur + (6 if i % 4 else 18)
    return dict(
        subject='A01', date='2026-10-30', start='12:10', end='12:32', companion='보호자 1명 (어머니), 영양사 1명',
        place='주간보호센터 식당', phase='2구간 (화면·음성 안내 켬)', bites=bites, incidents='없음',
        swallow_after_ok_within_10s=0.86, slow_down_after_warning=0.67, face_tracking=0.98, interruptions=0,
        example=True,
    )


def from_session(prefix: str):
    p = Path(prefix)
    bites = []
    bf = p.with_name(p.name + '_bites.csv')
    with open(bf, encoding='utf-8-sig') as f:
        for r in csv.DictReader(f):
            bites.append(dict(idx=int(r['idx']), t_start=float(r['t_start']), t_end=float(r['t_end']), food=r['food'],
                              tier=int(r['tier']), target=int(r['target']), chews=int(r['chews']),
                              force=float(r['force_median_N']) if r['force_median_N'] else None,
                              reached=r['reached'] == '1', slow=False, ended_by=r['ended_by']))
    st = datetime.fromtimestamp(bf.stat().st_mtime)
    dur = bites[-1]['t_end'] if bites else 0
    return dict(subject=p.name, date=st.strftime('%Y-%m-%d'), start='', end='', companion='', place='', phase='',
                bites=bites, incidents='기록 없음', swallow_after_ok_within_10s=None, slow_down_after_warning=None,
                face_tracking=None, interruptions=0, example=False, duration_min=dur / 60)


# ------------------------------------------------------------------ html
def esc(s):
    return html.escape(str(s))


def bar_chart(bites):
    """한 입마다 씹은 횟수 막대 + 목표 눈금. 초록 = 목표 도달, 주황 = 목표 전 삼킴."""
    n = len(bites)
    W, H = max(640, 28 * n + 80), 260
    left, right, top, bot = 48, 16, 20, 44
    ymax = max(max(b['chews'], b['target']) for b in bites) * 1.15
    sx = (W - left - right) / n
    y = lambda v: top + (H - top - bot) * (1 - v / ymax)
    parts = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="한 입마다 씹은 횟수와 목표 횟수">']
    for g in range(0, int(ymax) + 1, 10):
        parts.append(f'<line x1="{left}" y1="{y(g):.1f}" x2="{W - right}" y2="{y(g):.1f}" stroke="var(--grid)"/>'
                     f'<text x="{left - 8}" y="{y(g) + 4:.1f}" text-anchor="end" font-size="11" fill="var(--muted)">{g}</text>')
    for i, b in enumerate(bites):
        x0 = left + i * sx + sx * 0.2
        bw = sx * 0.6
        col = 'var(--good)' if b['reached'] else 'var(--warn)'
        parts.append(f'<rect class="bar" x="{x0:.1f}" y="{y(b["chews"]):.1f}" width="{bw:.1f}" height="{y(0) - y(b["chews"]):.1f}" rx="3" fill="{col}">'
                     f'<title>{b["idx"]}번째 한 입 · {esc(b["food"])} · {b["chews"]}회 / 목표 {b["target"]}회</title></rect>')
        parts.append(f'<line x1="{x0 - 2:.1f}" y1="{y(b["target"]):.1f}" x2="{x0 + bw + 2:.1f}" y2="{y(b["target"]):.1f}" stroke="var(--fg)" stroke-width="2"/>')
        if n <= 30:
            parts.append(f'<text x="{x0 + bw / 2:.1f}" y="{H - bot + 16}" text-anchor="middle" font-size="11" fill="var(--muted)">{b["idx"]}</text>')
    parts.append(f'<text x="{left}" y="{H - 6}" font-size="11" fill="var(--muted)">한 입 순서 →</text>')
    parts.append(f'<text x="{W - right}" y="{H - 6}" text-anchor="end" font-size="11" fill="var(--muted)">검은 선 = 그 한 입의 목표 횟수</text>')
    parts.append('</svg>')
    return ''.join(parts)


def force_chart(bites):
    pts = [(b['idx'], b['force']) for b in bites if b['force']]
    if len(pts) < 2:
        return '<p class="muted">저작력 기록이 없습니다.</p>'
    W, H = max(640, 28 * len(bites) + 80), 170
    left, right, top, bot = 48, 16, 16, 30
    vals = [v for _, v in pts]
    ref = sorted(vals)[len(vals) // 2]
    ymin, ymax = min(vals) * 0.8, max(vals) * 1.15
    n = len(bites)
    sx = (W - left - right) / n
    x = lambda i: left + (i - 0.5) * sx
    y = lambda v: top + (H - top - bot) * (1 - (v - ymin) / (ymax - ymin))
    path = ' '.join(f'{"M" if k == 0 else "L"}{x(i):.1f},{y(v):.1f}' for k, (i, v) in enumerate(pts))
    parts = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="한 입마다 씹는 힘의 추세">',
             f'<line x1="{left}" y1="{y(ref):.1f}" x2="{W - right}" y2="{y(ref):.1f}" stroke="var(--grid)" stroke-dasharray="4 3"/>',
             f'<text x="{W - right}" y="{y(ref) - 4:.1f}" text-anchor="end" font-size="11" fill="var(--muted)">본인 평소 수준</text>',
             f'<path d="{path}" fill="none" stroke="var(--accent)" stroke-width="2"/>']
    for i, v in pts:
        parts.append(f'<circle cx="{x(i):.1f}" cy="{y(v):.1f}" r="4" fill="var(--accent)" stroke="var(--panel)" stroke-width="2"><title>{i}번째 한 입 · {v:.0f}</title></circle>')
    parts.append(f'<text x="{left}" y="{H - 6}" font-size="11" fill="var(--muted)">한 입 순서 →</text></svg>')
    return ''.join(parts)


def build(d: dict) -> str:
    bites = d['bites']
    n = len(bites)
    total = sum(b['chews'] for b in bites)
    reached = sum(1 for b in bites if b['reached'])
    early = n - reached
    pct = round(100 * reached / n) if n else 0
    forces = [b['force'] for b in bites if b['force']]
    f_med = sorted(forces)[len(forces) // 2] if forces else None
    first_half = [b['force'] for b in bites[:n // 2] if b['force']]
    second_half = [b['force'] for b in bites[n // 2:] if b['force']]
    fatigue = None
    if first_half and second_half:
        fatigue = (sum(second_half) / len(second_half)) / (sum(first_half) / len(first_half)) - 1
    # per-food summary
    foods = {}
    for b in bites:
        s = foods.setdefault(b['food'], dict(n=0, chews=0, target=0, reached=0, tier=b['tier']))
        s['n'] += 1; s['chews'] += b['chews']; s['target'] += b['target']; s['reached'] += b['reached']
    worst = min(foods.items(), key=lambda kv: kv[1]['reached'] / kv[1]['n']) if foods else None
    early_list = [b for b in bites if not b['reached']]
    dur_min = d.get('duration_min') or (bites[-1]['t_end'] / 60 if bites else 0)

    # one-line verdict in plain words
    if pct >= 85:
        verdict, vcls = '대부분 충분히 씹고 삼켰어요.', 'good'
    elif pct >= 60:
        verdict, vcls = '보통은 잘 씹었지만, 몇 번은 일찍 삼켰어요.', 'warn'
    else:
        verdict, vcls = '일찍 삼키는 일이 많았어요. 다음 식사에서 함께 지켜봐 주세요.', 'bad'
    detail = ''
    if worst and worst[1]['reached'] < worst[1]['n']:
        detail = f"특히 <b>{esc(worst[0])}</b>을(를) 먹을 때 목표보다 일찍 삼킨 적이 {worst[1]['n'] - worst[1]['reached']}번 있었어요."
    fat_txt = ''
    if fatigue is not None:
        if fatigue < -0.15:
            fat_txt = f'식사 후반에 씹는 힘이 앞부분보다 {abs(fatigue) * 100:.0f}% 줄었어요. 뒤로 갈수록 더 천천히 드시게 해 주세요.'
        elif fatigue > 0.1:
            fat_txt = '식사 후반에도 씹는 힘이 잘 유지됐어요.'
        else:
            fat_txt = '식사 내내 씹는 힘이 고르게 유지됐어요.'

    tips = []
    if early:
        tips.append(f'일찍 삼킨 한 입 {early}번은 모두 "{", ".join(sorted(set(b["food"] for b in early_list)))}"이었어요. 이 음식은 한 숟가락을 조금 작게 떠 주세요.')
    if any(b['slow'] for b in bites):
        tips.append('"천천히 씹어요" 안내가 나온 한 입이 있었어요. 숟가락을 입에 넣은 뒤 잠시 내려놓게 해 주세요.')
    if fatigue is not None and fatigue < -0.15:
        tips.append('식사 후반이 더 위험한 시간이에요. 마지막 1/3은 옆에서 한 번 더 봐 주세요.')
    if not tips:
        tips.append('오늘처럼 드시면 좋아요. 다음 식사도 같은 숟가락 크기로 해 주세요.')

    def row_food(k, s):
        rate = s['reached'] / s['n']
        pill = '<span class="pill good">잘 씹음</span>' if rate >= 0.85 else ('<span class="pill warn">가끔 일찍 삼킴</span>' if rate >= 0.5 else '<span class="pill bad">자주 일찍 삼킴</span>')
        return (f'<tr><td>{esc(k)}</td><td class="muted">{TIER_NAME.get(s["tier"], "")}</td><td class="num">{s["n"]}</td>'
                f'<td class="num">{s["chews"] / s["n"]:.0f} / {s["target"] / s["n"]:.0f}</td><td class="num">{s["reached"]} / {s["n"]}</td><td>{pill}</td></tr>')

    def row_bite(b):
        st = '<span class="pill good">도달</span>' if b['reached'] else '<span class="pill warn">일찍 삼킴</span>'
        mm, ss = divmod(int(b['t_start']), 60)
        return (f'<tr><td class="num">{b["idx"]}</td><td class="num">{mm:02d}:{ss:02d}</td><td>{esc(b["food"])}</td>'
                f'<td class="num">{b["chews"]}</td><td class="num">{b["target"]}</td><td class="num">{b["force"]:.0f}</td><td>{st}</td></tr>' if b['force'] else
                f'<tr><td class="num">{b["idx"]}</td><td class="num">{mm:02d}:{ss:02d}</td><td>{esc(b["food"])}</td>'
                f'<td class="num">{b["chews"]}</td><td class="num">{b["target"]}</td><td class="num">–</td><td>{st}</td></tr>')

    resp_rows = ''
    if d.get('swallow_after_ok_within_10s') is not None:
        resp_rows += f'<tr><td>"꿀꺽 해도 돼요" 뒤 10초 안에 삼킨 비율</td><td class="num">{d["swallow_after_ok_within_10s"] * 100:.0f}%</td><td class="muted">안내를 알아듣고 따르는 정도</td></tr>'
    if d.get('slow_down_after_warning') is not None:
        resp_rows += f'<tr><td>"천천히 씹어요" 뒤 속도가 줄어든 비율</td><td class="num">{d["slow_down_after_warning"] * 100:.0f}%</td><td class="muted"></td></tr>'
    if d.get('face_tracking') is not None:
        resp_rows += f'<tr><td>카메라가 얼굴을 놓치지 않은 시간</td><td class="num">{d["face_tracking"] * 100:.0f}%</td><td class="muted">낮으면 자리·조명 조정</td></tr>'
    resp_rows += f'<tr><td>안내를 끄거나 중단한 횟수</td><td class="num">{d.get("interruptions", 0)}</td><td class="muted">동석자가 끈 경우 포함</td></tr>'

    example_banner = '<div class="banner">예시 보고서입니다. 숫자는 실제 측정값이 아니라 형식을 보여주기 위한 가상 데이터입니다.</div>' if d.get('example') else ''

    return f'''<title>식사 보고서 {esc(d['subject'])} {esc(d['date'])}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap">
<style>
  /* layout: one column; big answers first, details after, raw table last */
  :root {{
    --bg: #f6f5f1; --fg: #1f2126; --muted: #626875; --line: #dcd9d1; --panel: #ffffff; --grid: #e6e3db;
    --accent: #2b6cb0; --good: #2f7d4f; --warn: #c27c1a; --bad: #b4433a; --good-bg: #e4f3ea; --warn-bg: #fbeedc; --bad-bg: #f8e3e0;
    --font: "IBM Plex Sans KR", "Malgun Gothic", system-ui, sans-serif;
  }}
  @media (prefers-color-scheme: dark) {{ :root:not([data-theme="light"]) {{
    --bg: #16181d; --fg: #e9e7e1; --muted: #a4a9b4; --line: #343946; --panel: #1f2229; --grid: #2d313b;
    --accent: #6aa6ea; --good: #5fbf84; --warn: #e0a84a; --bad: #e07068; --good-bg: #1f3328; --warn-bg: #3a2e18; --bad-bg: #3b2321; color-scheme: dark }} }}
  :root[data-theme="dark"] {{
    --bg: #16181d; --fg: #e9e7e1; --muted: #a4a9b4; --line: #343946; --panel: #1f2229; --grid: #2d313b;
    --accent: #6aa6ea; --good: #5fbf84; --warn: #e0a84a; --bad: #e07068; --good-bg: #1f3328; --warn-bg: #3a2e18; --bad-bg: #3b2321; color-scheme: dark }}
  body {{ background: var(--bg); color: var(--fg); font-family: var(--font); line-height: 1.6; font-size: 16px; }}
  .wrap {{ max-width: 900px; margin: 0 auto; padding-block: 28px 60px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }}
  h1 {{ font-size: 1.6rem; font-weight: 700; margin: 0; text-wrap: balance; }}
  h2 {{ font-size: 1.15rem; font-weight: 600; margin: 36px 0 10px; }}
  .meta {{ color: var(--muted); display: flex; flex-wrap: wrap; gap: 6px 18px; margin: 8px 0 18px; font-size: .95rem; }}
  .banner {{ background: var(--warn-bg); color: var(--fg); border-left: 4px solid var(--warn); padding: 8px 12px; border-radius: 6px; margin-bottom: 16px; font-size: .95rem; }}
  .verdict {{ border-radius: 12px; padding: 18px 20px; font-size: 1.25rem; font-weight: 600; }}
  .verdict.good {{ background: var(--good-bg); border-left: 6px solid var(--good); }}
  .verdict.warn {{ background: var(--warn-bg); border-left: 6px solid var(--warn); }}
  .verdict.bad {{ background: var(--bad-bg); border-left: 6px solid var(--bad); }}
  .verdict small {{ display: block; font-size: 1rem; font-weight: 400; margin-top: 6px; }}
  .tiles {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-top: 14px; }}
  .tile {{ background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 12px 14px; }}
  .tile .k {{ color: var(--muted); font-size: .85rem; }}
  .tile .v {{ font-size: 1.9rem; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.2; }}
  .tile .s {{ color: var(--muted); font-size: .85rem; }}
  figure {{ margin: 0; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; padding: 12px; overflow-x: auto; }}
  figure svg {{ max-width: 100%; height: auto; display: block; font-family: var(--font); }}
  .bar:hover {{ opacity: .8; }}
  figcaption {{ color: var(--muted); font-size: .9rem; margin-top: 8px; }}
  .legend {{ display: flex; gap: 18px; flex-wrap: wrap; font-size: .85rem; color: var(--muted); margin-top: 6px; }}
  .sw {{ display: inline-block; width: 12px; height: 12px; border-radius: 3px; vertical-align: -1px; margin-right: 6px; }}
  table {{ border-collapse: collapse; width: 100%; font-size: .95rem; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; overflow: hidden; }}
  th, td {{ text-align: left; padding: 9px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }}
  th {{ color: var(--muted); font-weight: 500; font-size: .8rem; letter-spacing: .04em; }}
  td.num {{ font-variant-numeric: tabular-nums; text-align: right; }} th.num {{ text-align: right; }}
  .muted {{ color: var(--muted); }}
  .pill {{ display: inline-block; padding: 1px 9px; border-radius: 999px; font-size: .8rem; font-weight: 600; white-space: nowrap; }}
  .pill.good {{ background: var(--good-bg); color: var(--good); }} .pill.warn {{ background: var(--warn-bg); color: var(--warn); }} .pill.bad {{ background: var(--bad-bg); color: var(--bad); }}
  ul.tips {{ padding-left: 20px; }} ul.tips li {{ margin: 6px 0; }}
  .tw {{ overflow-x: auto; }}
  details {{ margin-top: 10px; }} summary {{ cursor: pointer; color: var(--accent); font-weight: 500; }}
  .sign {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; margin-top: 14px; }}
  .sign div {{ border-top: 1px solid var(--fg); padding-top: 6px; color: var(--muted); font-size: .9rem; }}
  .foot {{ color: var(--muted); font-size: .85rem; margin-top: 28px; max-width: 65ch; }}
</style>
<div class="wrap">
  {example_banner}
  <h1>식사 보고서 · {esc(d['subject'])}</h1>
  <div class="meta">
    <span>{esc(d['date'])} {esc(d['start'])}{'~' if d['start'] else ''}{esc(d['end'])}</span>
    <span>식사 시간 {dur_min:.0f}분</span>
    {f"<span>장소 {esc(d['place'])}</span>" if d['place'] else ''}
    {f"<span>함께한 사람 {esc(d['companion'])}</span>" if d['companion'] else ''}
    {f"<span>{esc(d['phase'])}</span>" if d['phase'] else ''}
  </div>

  <div class="verdict {vcls}">{verdict}<small>{detail} {fat_txt}</small></div>

  <div class="tiles">
    <div class="tile"><div class="k">먹은 한 입</div><div class="v">{n}</div><div class="s">총 {total}번 씹음</div></div>
    <div class="tile"><div class="k">충분히 씹고 삼킨 한 입</div><div class="v">{pct}%</div><div class="s">{reached}번 / {n}번</div></div>
    <div class="tile"><div class="k">일찍 삼킨 한 입</div><div class="v" style="color: {'var(--warn)' if early else 'var(--good)'}">{early}</div><div class="s">{'목표 전에 삼킴' if early else '없음'}</div></div>
    <div class="tile"><div class="k">씹는 힘 (본인 기준)</div><div class="v">{f'{f_med:.0f}' if f_med else '–'}</div><div class="s">{'식사 내내 비슷' if fatigue is None or abs(fatigue) <= 0.15 else ('후반에 약해짐' if fatigue < 0 else '후반에 더 세짐')}</div></div>
    <div class="tile"><div class="k">사레·기침·중단</div><div class="v" style="font-size:1.3rem">{esc(d.get('incidents', '기록 없음'))}</div><div class="s">동석자 관찰</div></div>
  </div>

  <h2>한 입마다 얼마나 씹었나</h2>
  <figure>{bar_chart(bites)}
    <div class="legend"><span><span class="sw" style="background: var(--good)"></span>목표만큼 씹고 삼킴</span><span><span class="sw" style="background: var(--warn)"></span>목표 전에 삼킴</span><span>— 검은 선: 그 음식에 맞춘 목표 횟수</span></div>
    <figcaption>막대가 검은 선에 닿으면 충분히 씹은 것입니다. 목표는 음식의 질감과 양, 본인의 씹는 힘에 맞춰 한 입마다 달라집니다.</figcaption>
  </figure>

  <h2>음식별로 보면</h2>
  <div class="tw"><table>
    <tr><th>음식</th><th>질감</th><th class="num">한 입</th><th class="num">평균 씹음 / 목표</th><th class="num">목표 도달</th><th>평가</th></tr>
    {''.join(row_food(k, s) for k, s in sorted(foods.items(), key=lambda kv: -kv[1]['n']))}
  </table></div>

  <h2>씹는 힘은 어땠나</h2>
  <figure>{force_chart(bites)}
    <figcaption>카메라 영상에서 추정한 씹는 힘(본인 평소 수준 기준, 절대값이 아님). 뒤로 갈수록 내려가면 지쳐서 덜 씹게 되는 신호입니다. {esc(fat_txt)}</figcaption>
  </figure>

  <h2>안내에 어떻게 반응했나</h2>
  <div class="tw"><table>
    <tr><th>항목</th><th class="num">값</th><th>뜻</th></tr>
    {resp_rows}
  </table></div>

  <h2>다음 식사 때 이렇게 해 주세요</h2>
  <ul class="tips">{''.join(f'<li>{t}</li>' for t in tips)}</ul>

  <h2>담당자 확인</h2>
  <details><summary>한 입별 상세 기록 보기 ({n}개)</summary>
    <div class="tw"><table>
      <tr><th class="num">#</th><th class="num">시작</th><th>음식</th><th class="num">씹음</th><th class="num">목표</th><th class="num">힘</th><th>결과</th></tr>
      {''.join(row_bite(b) for b in bites)}
    </table></div>
  </details>
  <div class="sign"><div>보호자 확인</div><div>동석 전문가 확인</div><div>연구 담당자</div></div>

  <p class="foot">이 보고서는 스마트폰 카메라 영상에서 계산한 수치만 담고 있으며 영상은 저장되지 않았습니다. 대상자는 익명 코드로만 표시됩니다. 씹는 힘은 센서 없이 영상으로 추정한 값이라 본인의 다른 식사와 비교하는 용도로만 쓰고, 다른 사람과 비교하지 마세요. 안내는 권고일 뿐이며 삼키는 시점은 본인과 동석자가 정합니다.</p>
</div>
'''


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('src', nargs='?', help='session prefix (e.g. sessions/live_195948) or --example')
    ap.add_argument('out', nargs='?', default='report.html')
    ap.add_argument('--example', action='store_true')
    a = ap.parse_args()
    data = example_meal() if a.example or not a.src else from_session(a.src)
    Path(a.out).write_text(build(data), encoding='utf-8')
    print('wrote', a.out)
