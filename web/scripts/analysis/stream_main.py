"""Runs the real measurement app (chewing_app/main.py) headless and streams its researcher screen to the browser.

The app itself is not modified: this wrapper imports it from --app-dir, replaces the OpenCV window calls so the
'Chewing Analyzer' picture goes to an MJPEG stream instead of a desktop window, and then calls main.main().

    python stream_main.py --app-dir <.../chewing_app> --port 8790 --source camera
    python stream_main.py --app-dir <.../chewing_app> --port 8790 --source "C:/path/video.mp4"

  http://127.0.0.1:8790/screen.mjpg   the live researcher screen
  http://127.0.0.1:8790/face          the situation, count and events for the subject's screen (from the app's web_kid.py on port + 1)
  http://127.0.0.1:8790/begin?q=json  with --wait: start measuring now (who eats, today's menu, the source)
  http://127.0.0.1:8790/status        {"phase": "warming" | "ready" | "loading" | "running" | "ended", "frames": n, "fps": x, "log": "last line"}
  http://127.0.0.1:8790/stop          ends the session (the app closes its logs and exits)
  http://127.0.0.1:8790/pause         while people change seats: the app gets no pictures (its clock runs on), the arm goes back to its start pose
  http://127.0.0.1:8790/resume        measuring again, same session (the app's meal is started again if it ended during the pause)
  ws://127.0.0.1:8792/                 the phone's camera pictures (JPEG messages), used when the source is "phone"

Listens on 127.0.0.1 only. Session files go to a temp folder, not to the app's sessions/.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import tempfile
import threading
import time
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PAUSE = threading.Event()


def pause_gate(cv2):
    """While PAUSE is set the app reads no pictures; whatever wraps the camera below this (the recording) still gets every one,
    so the video keeps the real time axis the app's clock runs on."""
    inner = cv2.VideoCapture

    class Capture:
        def __init__(self, *x, **k):
            self._cap = inner(*x, **k)

        def read(self):
            ok, f = self._cap.read()
            if PAUSE.is_set():
                if not ok:
                    time.sleep(0.05)
                return False, None
            return ok, f

        def __getattr__(self, name):
            return getattr(self._cap, name)

    cv2.VideoCapture = Capture


def record_to(cv2, path, fps: float = 30.0):
    """Keeps the pictures the app reads from the camera (as they come: not mirrored, nothing drawn on them) in an mp4 file.

    The app is not changed: cv2.VideoCapture is wrapped so that every frame it reads is also handed to a writer thread. The file runs
    in real time whatever the camera's rate (a late frame is written as many times as the clock asks). Returns the function that closes the file.
    """
    import queue
    real = cv2.VideoCapture
    frames = queue.Queue(maxsize=90)
    closing = threading.Event()

    def write():
        out, t0, n = None, 0.0, 0
        while True:
            item = frames.get()
            if item is None:
                break
            t, f = item
            if out is None:
                h, w = f.shape[:2]
                out, t0 = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*'mp4v'), fps, (w, h)), t
            # once the meal is over the pictures still waiting are written once each: the file must close quickly
            for _ in range(1 if closing.is_set() else min(90, int((t - t0) * fps) + 1 - n)):
                out.write(f); n += 1
        if out is not None:
            out.release()

    th = threading.Thread(target=write)
    th.start()

    class Capture:
        def __init__(self, *x, **k):
            self._cap = real(*x, **k)

        def read(self):
            ok, f = self._cap.read()
            if ok:
                try:
                    frames.put_nowait((time.time(), f.copy()))
                except queue.Full:                      # the disk is slower than the camera: drop this picture, not the measurement
                    pass
            return ok, f

        def __getattr__(self, name):
            return getattr(self._cap, name)

    cv2.VideoCapture = Capture

    def close():
        cv2.VideoCapture = real
        closing.set()
        frames.put(None)
        th.join(timeout=20)

    return close


def keep_motion(out_dir, view_fps: float = 10.0):
    """Keeps what the researcher screen draws over the picture, not the picture: the face mesh (478 points), the face's blendshapes
    and head pose, the upper-body joints (33) and the hands (2 x 21), for every frame the app showed.

    The app is not changed: ResearchScreen.render already receives all of these, so it is wrapped. Two files are written when the
    meal ends (the returned function):
      live_motion.npz       every frame, for analysis.  t (N) seconds; face (N,478,3) int16 = pixels x 16 (x, y) and relative z x 16,
                            stored as differences along time (np.cumsum(face, axis=0) / 16 gives them back); blend (N,B) float16 with
                            blend_names; matrix (N,4,4) float32; pose (N,33,3) float32 x, y pixels, visibility (NaN = not seen);
                            hands (N,2,21,2) float32 pixels (NaN = no hand); size (2) frame width, height
      live_motion_view.bin  about 10 frames a second, for the web's replay: one line of JSON, then gzip of int16 pixels x 8,
                            a frame = 478 face (x, y), 33 joints (x, y), 2 x 21 hand points (x, y); -32768 = not seen
    """
    import gzip
    import numpy as np
    import research_screen

    real = research_screen.ResearchScreen.render
    rows = dict(t=[], face=[], blend=[], matrix=[], pose=[], hands=[])
    names, size = [], [0, 0]

    def render(self, frame, face, tracker, hands, pose_tracker, t, *a, **k):
        try:
            pts = getattr(tracker, 'last_pts', None)
            if face is not None and pts is not None:
                if not names:
                    names.extend(sorted(getattr(tracker, 'last_blend', None) or {}))
                    size[:] = [int(frame.shape[1]), int(frame.shape[0])]
                blend = getattr(tracker, 'last_blend', None) or {}
                m = getattr(tracker, 'last_matrix', None)
                pose = getattr(pose_tracker, 'pts', None) if pose_tracker is not None else None
                hand = np.full((2, 21, 2), np.nan, np.float32)
                for i, h in enumerate((hands or [])[:2]):
                    hand[i] = np.asarray(h, np.float32)[:21, :2]
                rows['t'].append(float(t))
                rows['face'].append(np.clip(np.round(np.asarray(pts, np.float32) * 16), -32767, 32767).astype(np.int16))
                rows['blend'].append(np.array([blend.get(n, 0.0) for n in names], np.float16))
                rows['matrix'].append(np.asarray(m, np.float32).reshape(4, 4) if m is not None else np.full((4, 4), np.nan, np.float32))
                rows['pose'].append(np.asarray(pose, np.float32)[:33, :3] if pose is not None else np.full((33, 3), np.nan, np.float32))
                rows['hands'].append(hand)
        except Exception:                                   # keeping the motion must never stop the measurement
            pass
        return real(self, frame, face, tracker, hands, pose_tracker, t, *a, **k)

    research_screen.ResearchScreen.render = render

    def save():
        research_screen.ResearchScreen.render = real
        n = len(rows['t'])
        if n < 2:
            return
        t = np.array(rows['t'], np.float32); face = np.stack(rows['face']); pose = np.stack(rows['pose']); hands = np.stack(rows['hands'])
        np.savez_compressed(out_dir / 'live_motion.npz', t=t, face=np.diff(face, axis=0, prepend=np.zeros_like(face[:1])), face_scale=np.float32(16),
                            blend=np.stack(rows['blend']), blend_names=np.array(names), matrix=np.stack(rows['matrix']), pose=pose, hands=hands,
                            size=np.array(size, np.int32))
        keep, nxt = [], 0.0
        for i, ti in enumerate(t):                           # the replay does not need every frame
            if ti >= nxt:
                keep.append(i); nxt = ti + 1.0 / view_fps
        q = lambda a: np.where(np.isnan(a), -32768, np.clip(np.round(np.nan_to_num(a) * 8), -32767, 32767)).astype('<i2')
        frames = np.concatenate([(face[keep, :, :2].astype(np.float32) / 16 * 8).round().astype('<i2').reshape(len(keep), -1),
                                 q(pose[keep, :, :2]).reshape(len(keep), -1), q(hands[keep]).reshape(len(keep), -1)], axis=1)
        head = dict(version=1, frames=len(keep), width=size[0], height=size[1], scale=8, face=478, pose=33, hands=2, hand=21,
                    t=[round(float(t[i]), 3) for i in keep])
        with open(out_dir / 'live_motion_view.bin', 'wb') as f:
            f.write(json.dumps(head).encode('utf-8') + b'\n' + gzip.compress(frames.tobytes(), 6))

    return save


def arm_relay():
    """Hands each phone picture to the SO-101 face tracker (lerobot_tools/track_face_real.py --cam web --http --port 8444), so the
    arm that holds the phone keeps the face in view while the meal is measured. Newest picture only, on its own thread: the
    measurement never waits for the arm. Nothing listening = nothing sent (retried every 2 s). MEALO_ARM_URL=off disables it.
    """
    url = os.environ.get('MEALO_ARM_URL', 'http://127.0.0.1:8444/frame')
    if url.lower() in ('', 'off', '0', 'none'):
        return lambda jpg: None
    slot = dict(jpg=None)
    ready = threading.Condition()

    def push():
        up, retry_at = False, 0.0
        while True:
            with ready:
                ready.wait_for(lambda: slot['jpg'] is not None)
                jpg, slot['jpg'] = slot['jpg'], None
            if time.time() < retry_at:
                continue
            req = urllib.request.Request(url, data=jpg, method='POST', headers={
                'Content-Type': 'image/jpeg', 'X-T': str(int(time.time() * 1000)), 'X-O': '', 'X-G': '',
                'X-Pause': '1' if PAUSE.is_set() else '0'})            # paused: the tracker goes back to its start pose instead of following
            try:
                with urllib.request.urlopen(req, timeout=0.5) as r:
                    r.read()
                if not up:
                    print(f'[arm] sending phone pictures to {url}', file=sys.stderr, flush=True); up = True
            except OSError:
                if up:
                    print('[arm] tracker stopped answering', file=sys.stderr, flush=True); up = False
                retry_at = time.time() + 2.0

    threading.Thread(target=push, daemon=True).start()

    def send(jpg):
        with ready:
            slot['jpg'] = jpg
            ready.notify()
    return send


def phone_camera(cv2, port: int):
    """The phone's camera as the app's camera: JPEG pictures arrive over a WebSocket (the web app's PhoneCamera, through the app
    server's /live/cam) and cv2.VideoCapture is replaced by a reader that waits for the next one. The app is not changed: its
    camera thread only calls read(). Returns what /status reports about the phone: {"frames": n, "fps": x, "age": seconds}.
    """
    import asyncio
    import numpy as np
    from websockets.asyncio.server import serve

    box = dict(jpg=None, seq=0, at=0.0, t0=time.time(), n0=0, fps=0.0)
    got = threading.Condition()
    to_arm = arm_relay()

    async def take(ws):
        async for msg in ws:
            if isinstance(msg, (bytes, bytearray)):
                with got:
                    box['jpg'] = bytes(msg); box['seq'] += 1; box['at'] = time.time()
                    got.notify_all()
                to_arm(box['jpg'])

    def listen():
        async def main():
            async with serve(take, '127.0.0.1', port, max_size=4_000_000):
                await asyncio.Future()
        asyncio.run(main())

    threading.Thread(target=listen, daemon=True).start()

    class Capture:
        def __init__(self, *x, **k):
            self.seen = 0

        def isOpened(self):
            return True

        def set(self, *x):
            return True

        def get(self, prop):
            return 30.0 if prop == cv2.CAP_PROP_FPS else 0.0

        def read(self):
            with got:
                if not got.wait_for(lambda: box['seq'] != self.seen, timeout=1.0):
                    return False, None
                jpg, self.seen = box['jpg'], box['seq']
            f = cv2.imdecode(np.frombuffer(jpg, np.uint8), cv2.IMREAD_COLOR)
            return f is not None, f

        def release(self):
            pass

    def use():
        cv2.VideoCapture = Capture

    def report():
        now = time.time()
        if now - box['t0'] >= 1.0:
            box['fps'] = round((box['seq'] - box['n0']) / (now - box['t0']), 1); box['t0'], box['n0'] = now, box['seq']
        return dict(frames=box['seq'], fps=box['fps'], age=round(now - box['at'], 1) if box['at'] else None)

    return use, report


def run():
    global state, latest, cond, stop_file, _t
    ap = argparse.ArgumentParser()
    ap.add_argument('--app-dir', required=True)
    ap.add_argument('--port', type=int, default=8790)
    ap.add_argument('--source', default='camera')
    ap.add_argument('--camera', type=int, default=0)
    ap.add_argument('--wait', action='store_true', help='load the app code first, then wait for /begin (who eats, the menu, the source) before measuring')
    ap.add_argument('--out-dir', default=None, help='folder for the session files (live_bites.csv ...); a temp folder if not given')
    a = ap.parse_args()

    APP = Path(a.app_dir).resolve()
    os.chdir(APP)
    sys.path.insert(0, str(APP))

    import cv2  # noqa: E402
    import numpy as np  # noqa: E402

    state = dict(phase='warming' if a.wait else 'loading', frames=0, fps=0.0, log='모델을 불러오는 중', started=time.time())
    latest = dict(jpg=None, seq=0)
    cond = threading.Condition()
    out_dir = Path(a.out_dir) if a.out_dir else Path(tempfile.mkdtemp(prefix='mealo_live_'))
    out_dir.mkdir(parents=True, exist_ok=True)
    stop_file = out_dir / 'stop'
    begin = threading.Event()
    plan = {}
    _t = [time.time(), 0]


    def _imshow(name, img):
        if name != 'Chewing Analyzer':
            return
        ok, buf = cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 80])
        if not ok:
            return
        with cond:
            latest['jpg'] = buf.tobytes(); latest['seq'] += 1
            cond.notify_all()
        state['phase'] = 'running'; state['frames'] += 1
        now = time.time()
        if now - _t[0] >= 1.0:
            state['fps'] = round((state['frames'] - _t[1]) / (now - _t[0]), 1); _t[0], _t[1] = now, state['frames']


    cv2.imshow = _imshow
    cv2.namedWindow = lambda *x, **k: None
    cv2.resizeWindow = lambda *x, **k: None
    cv2.moveWindow = lambda *x, **k: None
    cv2.destroyAllWindows = lambda *x, **k: None
    keys = []                                                # key presses for the app, e.g. 'b' (meal start) on resume
    cv2.waitKey = lambda *x, **k: keys.pop(0) if keys else (time.sleep(0.001), 255)[1]


    def _mark_paused():
        """the researcher screen stops with the app: put a banner on its last picture so it does not look frozen"""
        with cond:
            jpg = latest['jpg']
        img = cv2.imdecode(np.frombuffer(jpg, np.uint8), cv2.IMREAD_COLOR) if jpg else None
        if img is None:
            return
        h, w = img.shape[:2]
        img[:, :] = (img * 0.45).astype(np.uint8)
        cv2.putText(img, 'PAUSED', (w // 2 - 150, h // 2), cv2.FONT_HERSHEY_SIMPLEX, 2.2, (255, 255, 255), 5, cv2.LINE_AA)
        cv2.putText(img, 'next person: press resume', (w // 2 - 220, h // 2 + 60), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (220, 220, 220), 2, cv2.LINE_AA)
        ok, buf = cv2.imencode('.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 80])
        if ok:
            with cond:
                latest['jpg'] = buf.tobytes(); latest['seq'] += 1
                cond.notify_all()


    class Tee:
        """Keeps the app's last printed line for the status endpoint."""

        def __init__(self, base):
            self.base = base

        def write(self, s):
            line = s.strip().splitlines()[-1] if s.strip() else ''
            if line:
                state['log'] = line[:160]
            return self.base.write(s)

        def flush(self):
            self.base.flush()


    sys.stdout = Tee(sys.stdout)


    class H(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def _json(self, obj):
            body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers(); self.wfile.write(body)

        def do_GET(self):
            if self.path.startswith('/status'):
                return self._json(dict(state, elapsed=round(time.time() - state['started'], 1), phone=phone_report(), paused=PAUSE.is_set()))
            if self.path.startswith('/pause'):
                if state['phase'] != 'running':
                    return self._json(dict(ok=False))
                if not PAUSE.is_set():
                    PAUSE.set(); print('[pause] measuring paused (people changing seats)', file=sys.stderr, flush=True)
                    time.sleep(0.2); _mark_paused()
                return self._json(dict(ok=True, paused=True))
            if self.path.startswith('/resume'):
                if PAUSE.is_set():
                    PAUSE.clear(); keys.append(ord('b'))     # a pause over the app's meal-end gap (120 s) has ended its meal: start it again
                    print('[pause] measuring again', file=sys.stderr, flush=True)
                return self._json(dict(ok=True, paused=False))
            if self.path.startswith('/face'):            # what the subject's screen should show now (the app's own web_kid.py), for the site's character
                try:
                    with urllib.request.urlopen(f'http://127.0.0.1:{a.port + 1}/s', timeout=0.5) as r:
                        return self._json(json.loads(r.read().decode('utf-8')))
                except Exception:
                    return self._json(dict(offline=True))
            if self.path.startswith('/begin'):           # --wait: ?q=<json {source, age, sex, menu: [...], date}>
                q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get('q', ['{}'])[0]
                plan.update(json.loads(q)); begin.set()
                return self._json(dict(ok=True))
            if self.path.startswith('/stop'):
                PAUSE.clear()                                # the app only looks for the stop file between pictures
                stop_file.write_text('stop', encoding='utf-8')
                return self._json(dict(ok=True))
            if not self.path.startswith('/screen.mjpg'):
                self.send_error(404); return
            self.send_response(200)
            self.send_header('Content-Type', 'multipart/x-mixed-replace; boundary=frame')
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            seen = -1
            try:
                while state['phase'] != 'ended':
                    with cond:
                        cond.wait_for(lambda: latest['seq'] != seen, timeout=1.0)
                        jpg, seen = latest['jpg'], latest['seq']
                    if jpg is None:
                        continue
                    self.wfile.write(b'--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ' + str(len(jpg)).encode() + b'\r\n\r\n' + jpg + b'\r\n')
            except (BrokenPipeError, ConnectionError, OSError):
                pass


    try:
        use_phone, phone_report = phone_camera(cv2, a.port + 2)
    except Exception as e:                                  # no websockets package: every other source still works
        print(f'[phone camera] not available: {e}', file=sys.stderr)
        use_phone, phone_report = None, lambda: None

    srv = ThreadingHTTPServer(('127.0.0.1', a.port), H)
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    end_recording = lambda: None
    save_motion = lambda: None
    argv = ['main.py', '--kid-style', 'web5', '--kid-no-browser', '--kid-web-port', str(a.port + 1), '--no-caregiver', '--no-sound', '--display-width', '0', '--out', str(out_dir / 'live'), '--stop-file', str(stop_file)]
    try:
        import main as app  # noqa: E402    (the slow part of starting: mediapipe, torch and the app's own modules)
        source = a.source
        if a.wait:
            state.update(phase='ready', log='준비됨')
            while not begin.wait(0.3):
                if stop_file.exists():
                    return
            state.update(phase='loading', log='측정을 시작하는 중', started=time.time())
            source = plan.get('source') or 'camera'
            if plan.get('menu'):
                date = plan.get('date') or time.strftime('%Y-%m-%d')
                menu_file = out_dir / 'menu.txt'
                menu_file.write_text(f"{date}: {', '.join(plan['menu'])}", encoding='utf-8')
                argv += ['--menu', str(menu_file), '--date', date]
            if plan.get('age'):
                argv += ['--age', str(plan['age'])]
            if plan.get('sex') in ('M', 'F'):
                argv += ['--sex', plan['sex']]
        if source == 'phone' and use_phone:
            use_phone(); argv += ['--camera', '0']
        else:
            argv += ['--camera', str(a.camera)] if source == 'camera' else ['--video', source, '--loop-video']
        sys.argv = argv
        if plan.get('record'):
            end_recording = record_to(cv2, out_dir / 'live_video.mp4')
        pause_gate(cv2)                                     # outermost: a pause hides pictures from the app, not from the recording
        if a.wait:                                          # a meal measured for the web: its motion is kept with the other files
            try:
                save_motion = keep_motion(out_dir)
            except Exception as e:
                print(f'[motion] not kept: {e}', file=sys.stderr)
        app.main()
    finally:
        end_recording()
        try:
            save_motion()
        except Exception as e:
            print(f'[motion] not saved: {e}', file=sys.stderr)
        state['phase'] = 'ended'
        time.sleep(1.5)


if __name__ == '__main__':          # worker processes re-import this file: they must not start a second app
    run()
