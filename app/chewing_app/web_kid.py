"""대상자 화면을 브라우저의 얼굴 키트(facekit/, JS·SVG)로 띄운다.   --kid-style web4 | web2 | web5

측정 앱이 대상자 화면에 보내던 것(state, cue, count, target, chew_seq, intake_seq, swallow_seq, call)을 그대로 받아
키트의 상황 이름으로 바꾸고, 이 PC 안에서만 열리는 작은 서버(127.0.0.1)로 내준다. 페이지(facekit/live.html)가 0.07초마다 읽어 간다.

상황 대응(first setting, 2026-11-21):
  바탕 상황 = 보호자가 부른 상황 > 안내 문구(cue) > 저작 상태(state)
  순간 상황 = 투입 → '숟가락 입 안으로', 충분히 씹고 삼킴 → '칭찬'   (끝나면 바탕 상황으로 돌아간다)
쓰지 않는 것: '삼켜도 돼요'(삼킴 권유는 --kid-swallow-prompt 일 때만), 씹기 왼쪽·오른쪽 / 입 안 확인 / 한 입이 커요(측정이 없다).
"""
from __future__ import annotations

import json
import threading
import time
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
KIT = HERE / 'facekit'
CUE = {'더 씹어요': '3단계 말 단서'}                      # 안내 문구 중 키트에 같은 이름이 없는 것
STATE = {'idle': '대기', 'noface': '얼굴 놓침', 'more': '씹기 양쪽', 'ok': '잘 씹는 중', 'great': '잘 씹는 중', 'slow': '천천히', 'early': '덜 씹고 삼켰을 때'}
NAMES = None                                            # 키트에 있는 상황 이름들(docs/states.md 에서 읽는다)


def kit_names() -> set:
    global NAMES
    if NAMES is None:
        NAMES = set()
        for line in (KIT / 'kit' / 'docs' / 'states.md').read_text(encoding='utf-8').splitlines():
            c = [x.strip() for x in line.split('|')]
            if len(c) >= 4 and c[2] in ('반복', '한 번'):
                NAMES.add(c[1])
    return NAMES


def base_state(st: dict, call_until: float, call_name, now: float, swallow_prompt: bool) -> str:
    """지금 계속 보여 줄 상황."""
    names = kit_names()
    if call_name and now < call_until and call_name in names:
        return call_name
    if not st.get('face', False) or st.get('state') == 'noface':
        return '얼굴 놓침'
    cue = st.get('cue')
    if cue:
        cue = CUE.get(cue, cue)
        if cue == '삼켜도 돼요' and not swallow_prompt:
            cue = None
        if cue in names:
            return cue
    if swallow_prompt and st.get('state') in ('ok', 'great'):
        return '삼켜도 돼요'
    return STATE.get(st.get('state'), '대기')


def web_kid_proc(q, quit_evt, style: str = 'web4', swallow_prompt: bool = False, port: int = 8770, open_browser: bool = True):
    from workers import _drain_latest
    status = dict(style={'web2': 's2', 'web5': 's5'}.get(style, 's4'), base='대기', ev=None, evSeq=0, n=0, tot=0, chewSeq=0)
    lock = threading.Lock()

    class H(SimpleHTTPRequestHandler):
        def do_GET(self):
            if self.path.split('?')[0] == '/s':
                with lock:
                    body = json.dumps(status, ensure_ascii=False).encode('utf-8')
                self.send_response(200); self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.send_header('Cache-Control', 'no-store'); self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)
                return
            super().do_GET()

        def log_message(self, *a):                       # 조용히
            pass

    try:
        srv = ThreadingHTTPServer(('127.0.0.1', port), partial(H, directory=str(KIT)))
    except OSError as e:
        print(f'[kid web] 포트 {port} 를 열 수 없다: {e}'); return
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{port}/live.html'
    print(f'[kid web] 대상자 화면: {url}   (전체 화면: 브라우저에서 f)')
    if open_browser:
        try:
            webbrowser.open(url)
        except Exception:
            pass
    st = dict(state='idle', face=False, count=0, target=0, chew_seq=0, intake_seq=0, swallow_seq=0, call_seq=0)
    last_intake = last_swallow = last_call = 0; call_name = None; call_until = -1e9; first = True
    while not quit_evt.is_set():
        new = _drain_latest(q)
        if isinstance(new, str) and new == 'quit':
            break
        if new is not None:
            st.update(new); now = time.time(); ev = None
            if first:                                      # 켜진 순간의 값은 사건으로 치지 않는다
                first = False; last_intake, last_swallow, last_call = st.get('intake_seq', 0), st.get('swallow_seq', 0), st.get('call_seq', 0)
            if st.get('call_seq', 0) != last_call:           # 보호자 버튼: (상황, 초) 또는 None(지움)
                last_call = st['call_seq']; c = st.get('call')
                call_name, call_until = (c[0], now + float(c[1] or 0)) if c and c[0] else (None, -1e9)
            if st.get('intake_seq', 0) != last_intake:
                last_intake = st['intake_seq']; ev = '숟가락 입 안으로'
            if st.get('swallow_seq', 0) != last_swallow:
                last_swallow = st['swallow_seq']; ev = '칭찬'
            with lock:
                status['base'] = base_state(st, call_until, call_name, now, swallow_prompt)
                status['n'], status['tot'], status['chewSeq'] = int(st.get('count', 0)), int(st.get('target', 0) or 0), int(st.get('chew_seq', 0))
                if ev:
                    status['ev'] = ev; status['evSeq'] += 1
        time.sleep(0.02)
    srv.shutdown()
