"""Mealo 실시간 연결: 브라우저의 '시작하기' → 측정 앱(main.py) 실행 → 얼굴 화면이 실시간으로 움직인다.

    python mealo_server.py                 # 이 PC 에서만:  http://127.0.0.1:8770
    python mealo_server.py --lan           # 같은 와이파이의 휴대폰에서도 (로봇에 거치한 휴대폰 화면용)

  /                 시작 화면 (facekit/index.html): 얼굴 종류 · 화면(얼굴만 / 3D 로봇) · 입력(카메라 / 시험 영상) · 메뉴 → 시작하기
  /live.html        얼굴 화면(실시간).   /live3d.html  3D 로봇 목업의 휴대폰 화면에 같은 얼굴(three.js 를 인터넷에서 받는다)
  /s                지금 상황(JSON).  측정이 돌고 있으면 main.py 의 대상자 화면 서버(web_kid.py, 안쪽 포트)에서 받아 온다
  /info             고를 수 있는 것들.   POST /start, POST /stop

측정은 이 PC 에서 돈다(카메라도 이 PC 의 것). 휴대폰은 화면만 보여 준다. 나가는 것은 상황 이름과 횟수뿐이고 영상은 나가지 않는다.
--lan 을 주면 같은 네트워크의 누구나 시작·끝을 누를 수 있다: 믿을 수 있는 네트워크에서만 쓴다.
"""
from __future__ import annotations

import argparse
import json
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
KIT = HERE / 'facekit'
SESS = HERE / 'sessions'
STYLES = {'s4': 'web4', 's2': 'web2', 's5': 'web5'}
IDLE = dict(running=False, style='s4', base='대기', ev=None, evSeq=0, n=0, tot=0, chewSeq=0)


class Runner:
    """측정 앱 한 개를 켜고 끈다."""

    def __init__(self, inner_port: int, camera: int, videos: dict):
        self.inner, self.camera, self.videos = inner_port, camera, videos
        self.p = None; self.style = 's4'; self.started = 0.0; self.out = None; self.stop_file = None; self.lock = threading.Lock()

    def running(self) -> bool:
        return self.p is not None and self.p.poll() is None

    def start(self, style: str, source: str, menu: str) -> dict:
        with self.lock:
            if self.running():
                return dict(ok=True, already=True)
            style = style if style in STYLES else 's4'
            SESS.mkdir(exist_ok=True); stamp = time.strftime('%Y%m%d_%H%M%S')
            self.out = SESS / f'live_{stamp}'; self.stop_file = SESS / f'live_{stamp}.stop'
            cmd = [sys.executable, '-u', '-X', 'utf8', str(HERE / 'main.py'), '--kid-style', STYLES[style], '--kid-no-browser', '--kid-web-port', str(self.inner),
                   '--out', str(self.out), '--stop-file', str(self.stop_file)]
            if source in self.videos:
                cmd += ['--video', self.videos[source], '--loop-video']
            else:
                cmd += ['--camera', str(self.camera)]
            if menu and menu.strip():
                mf = SESS / f'live_{stamp}_menu.txt'; mf.write_text(menu.strip() + '\n', encoding='utf-8'); cmd += ['--menu', str(mf)]
            log = open(str(self.out) + '.log', 'w', encoding='utf-8', errors='replace')
            self.p = subprocess.Popen(cmd, cwd=str(HERE), stdout=log, stderr=subprocess.STDOUT)
            self.style, self.started = style, time.time()
            return dict(ok=True, out=self.out.name)

    def stop(self) -> dict:
        with self.lock:
            if not self.running():
                return dict(ok=True, already=True)
            self.stop_file.write_text('stop', encoding='utf-8')          # main.py 가 보고 스스로 끝낸다(기록 파일을 닫고 나감)
            try:
                self.p.wait(timeout=12)
            except subprocess.TimeoutExpired:
                self.p.terminate()
            try:
                self.stop_file.unlink()
            except OSError:
                pass
            return dict(ok=True)

    def status(self) -> dict:
        if not self.running():
            return dict(IDLE, style=self.style)
        try:
            with urllib.request.urlopen(f'http://127.0.0.1:{self.inner}/s', timeout=0.4) as r:
                s = json.loads(r.read().decode('utf-8'))
            return dict(s, running=True, ready=True)
        except Exception:                                    # 켜지는 중(모델을 읽는 몇 초)
            return dict(IDLE, running=True, ready=False, style=self.style, wait=round(time.time() - self.started, 1))


def lan_ip() -> str:
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.connect(('10.255.255.255', 1)); ip = s.getsockname()[0]; s.close(); return ip
    except Exception:
        return '127.0.0.1'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=8770)
    ap.add_argument('--inner-port', type=int, default=8771, help='main.py 의 대상자 화면 서버가 쓰는 포트(이 PC 안에서만)')
    ap.add_argument('--camera', type=int, default=0)
    ap.add_argument('--lan', action='store_true', help='같은 네트워크의 다른 기기(휴대폰)에서도 열 수 있게 한다')
    ap.add_argument('--no-browser', action='store_true')
    a = ap.parse_args()
    videos = {}
    cfg = HERE / 'live_sources.json'                          # {"시험 영상 이름": "경로"} — 없는 파일은 목록에서 빠진다
    if cfg.exists():
        videos = {k: v for k, v in json.loads(cfg.read_text(encoding='utf-8')).items() if Path(v).exists()}
    run = Runner(a.inner_port, a.camera, videos)
    menu_default = ''
    mf = HERE.parent / 'tests' / 'menu_daechang_plain.txt'
    if mf.exists():
        menu_default = mf.read_text(encoding='utf-8-sig').strip()

    class H(SimpleHTTPRequestHandler):
        def _json(self, obj, code=200):
            body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
            self.send_response(code); self.send_header('Content-Type', 'application/json; charset=utf-8'); self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body))); self.end_headers(); self.wfile.write(body)

        def do_GET(self):
            path = self.path.split('?')[0]
            if path == '/s':
                return self._json(run.status())
            if path == '/info':
                return self._json(dict(running=run.running(), styles=[['s4', '머리형 캐릭터'], ['s2', '밥알 눈'], ['s5', '검정 화면']], sources=[['camera', f'카메라 {a.camera}']] + [[k, '시험 영상 · ' + k] for k in videos],
                                       menu=menu_default))
            super().do_GET()

        def do_POST(self):
            path = self.path.split('?')[0]
            try:
                d = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
            except Exception:
                d = {}
            if path == '/start':
                return self._json(run.start(str(d.get('style', 's4')), str(d.get('source', 'camera')), str(d.get('menu', ''))[:2000]))
            if path == '/stop':
                return self._json(run.stop())
            self._json(dict(ok=False), 404)

        def end_headers(self):
            if self.path.split('?')[0].endswith(('.html', '.js')):
                self.send_header('Cache-Control', 'no-cache')
            super().end_headers()

        def log_message(self, *args):
            pass

    srv = ThreadingHTTPServer(('0.0.0.0' if a.lan else '127.0.0.1', a.port), partial(H, directory=str(KIT)))
    url = f'http://127.0.0.1:{a.port}/'
    print(f'[mealo] 시작 화면: {url}')
    if a.lan:
        print(f'[mealo] 휴대폰에서: http://{lan_ip()}:{a.port}/   (같은 와이파이)')
    print('[mealo] 끝내기: Ctrl+C')
    if not a.no_browser:
        try:
            webbrowser.open(url)
        except Exception:
            pass
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        run.stop(); srv.server_close()


if __name__ == '__main__':
    main()
