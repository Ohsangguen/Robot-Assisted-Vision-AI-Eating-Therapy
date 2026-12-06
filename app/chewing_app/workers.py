"""
Background workers so the main loop only does capture->landmarks->detection->analysis screen.

  CameraThread      : grabs frames continuously, keeps only the latest (no blocking read in the loop)
  kid_screen_proc   : separate PROCESS rendering the subject screen at its own 30 fps from the latest state
  audio_proc        : separate PROCESS for TTS (COM/SAPI) + short sounds, so speech never stalls the loop
  food_proc         : separate PROCESS running YOLOv8n on a downscaled frame about once a second
All processes receive data through multiprocessing queues; only the newest item is used.
"""
from __future__ import annotations

import multiprocessing as mp
import queue
import threading
import time
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
KID_FPS = 30          # subject screen frame-rate target. 60 was tried (2026-11-15): smoother, but the measuring loop fell from 19-24 to 15-16 fps on this PC


# ------------------------------------------------------------------ camera
class CameraThread:
    def __init__(self, cap, pace_fps: float = 0.0, loop: bool = False):
        """pace_fps: for a video file, hand frames out at this rate like a camera would (0 = as fast as they decode).
        loop: start the file again when it ends."""
        self.cap, self.pace_fps, self.loop = cap, pace_fps, loop
        self.loops = 0
        self.frame = None
        self.seq = 0
        self.fails = 0
        self._lock = threading.Lock()
        self._stop = False
        self._th = threading.Thread(target=self._run, daemon=True)
        self._th.start()

    def _run(self):
        nxt = time.perf_counter()
        while not self._stop:
            if self.pace_fps:
                nxt += 1.0 / self.pace_fps
                d = nxt - time.perf_counter()
                if d > 0:
                    time.sleep(d)
                elif d < -0.5:
                    nxt = time.perf_counter()
            ok, f = self.cap.read()
            if not ok and self.loop and self.seq > 0:
                self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0); self.loops += 1
                continue
            if not ok:
                self.fails += 1                      # a video file that has ended fails forever; main.py uses this to stop
                time.sleep(0.005)
                continue
            self.fails = 0
            with self._lock:
                self.frame = f
                self.seq += 1

    def latest(self):
        with self._lock:
            return self.frame, self.seq

    def close(self):
        self._stop = True
        self._th.join(timeout=1.0)


# ------------------------------------------------------------------ measuring (face -> θ -> PINN) on every camera frame
class MeasureThread:
    """Face landmarks, jaw-opening ratio, lip gap, hand check, face length and the PINN feed for EVERY new camera frame, on its own thread.

    Why (2026-12-01): in the main loop this ran once per screen redraw, about 7.6 times a second on a 30 fps video (face 42 ms + render 42 ms +
    the rest).  A chew lasts about 0.5 s, so it had 4 samples: chews were missed or appeared depending on which frames were caught
    (daechang 60 s: 21-25 of 38 clear chews counted).  MediaPipe releases the GIL (two trackers on two threads ran in 1.8 s instead of 3.2 s),
    so this thread keeps up with the camera while the main loop draws the screens at its own pace from the latest result.

    The main loop reads `latest()`: one packet per measured frame with copies of the landmarks it needs (never the tracker itself, which this
    thread keeps writing to).  Hand measurements are queued for the main loop (`pop_hand`) so none is lost when it runs slower."""

    def __init__(self, cam, tracker, pinn, t0: float, mirror: bool, ratio_fn, aux=None, face_scale=None, on_face_mm=None, on_scale_done=None):
        self.cam, self.tracker, self.pinn, self.t0, self.mirror, self.ratio_fn = cam, tracker, pinn, t0, mirror, ratio_fn
        self.aux, self.face_scale, self.on_face_mm, self.on_scale_done = aux, face_scale, on_face_mm, on_scale_done
        self._lock = threading.Lock()
        self._pkt = None
        self._hands = []
        self.n = 0                    # frames measured
        self.face_s = 0.0             # time spent in the face tracker (for the perf log)
        self.skipped = 0              # camera frames that came while this thread was busy (not measured)
        self._stop = False
        self._th = threading.Thread(target=self._run, daemon=True)
        self._th.start()

    def _run(self):
        last_seq = -1
        while not self._stop:
            frame, seq = self.cam.latest()
            if frame is None or seq == last_seq:
                time.sleep(0.001)
                continue
            if last_seq >= 0 and seq > last_seq + 1:
                self.skipped += seq - last_seq - 1
            last_seq = seq
            try:
                self._measure(frame, seq)
            except Exception as e:                  # one bad frame must not stop the measuring
                print('[measure] frame failed:', e)

    def _measure(self, frame, seq):
        if self.mirror:
            frame = cv2.flip(frame, 1)
        t = time.perf_counter() - self.t0
        ta = time.perf_counter()
        face = self.tracker.predict(frame, t)
        self.face_s += time.perf_counter() - ta
        tr = self.tracker
        pkt = dict(frame=frame, seq=seq, t=t, face=face, pts=None, all2d=None, blend={}, matrix=None, ratio=float('nan'), lip=None)
        if face is not None and tr.last_pts is not None:
            lp = tr.last_pts.copy()
            ratio, pts3 = self.ratio_fn(lp)
            lip = float(np.linalg.norm(lp[13, :2] - lp[14, :2]) / max(np.linalg.norm(lp[10, :2] - lp[1, :2]), 1e-6))
            hd = None
            if self.aux is not None:
                self.aux.submit(frame, t, (lp[13, :2] + lp[14, :2]) / 2, float(np.linalg.norm(lp[10, :2] - lp[1, :2])))
                got = self.aux.take_hand()                  # a new measurement, at most every HAND_EVERY_S (99 = no hand in view)
                if got is not None:
                    hd = got[0]
                    with self._lock:
                        self._hands.append(got)
            fs = self.face_scale
            if fs is not None and not fs.done:
                fmm = fs.feed(t, lp, frame.shape[0])
                if fmm is not None and self.on_face_mm:
                    self.on_face_mm(fmm)
                if fs.done and self.on_scale_done:
                    self.on_scale_done(t)
            blend = dict(tr.last_blend)
            self.pinn.push(t, ratio, frame, pts3, jaw=blend.get('jawOpen'), lip=lip, hand=hd)
            pkt.update(pts=lp, all2d=lp[:, :2].copy(), blend=blend, matrix=None if tr.last_matrix is None else tr.last_matrix.copy(), ratio=ratio, lip=lip)
        else:
            self.pinn.push(t, float('nan'))
            if self.aux is not None:
                self.aux.submit(frame, t)
                got = self.aux.take_hand()
                if got is not None:
                    with self._lock:
                        self._hands.append(got)
        self.n += 1
        with self._lock:
            self._pkt = pkt

    def latest(self):
        with self._lock:
            return self._pkt

    def pop_hand(self):
        """(hand-mouth distance, side) measurements since the last call; the main loop uses the newest one."""
        with self._lock:
            h, self._hands = self._hands, []
        return h

    def close(self):
        self._stop = True
        self._th.join(timeout=2.0)


def _drain_latest(q):
    item = None
    while True:
        try:
            item = q.get_nowait()
        except queue.Empty:
            break
    return item


# ------------------------------------------------------------------ kid screen process
def kid_screen_proc(q: mp.Queue, quit_evt, size, fullscreen: bool, show_number: bool, style: str = 'legacy', swallow_prompt: bool = False, perf=None):
    """perf: optional mp.Array('d', 2) -> [frames drawn so far, seconds spent drawing them] for the performance log."""
    import sys
    sys.path.insert(0, str(HERE))
    cv2.setNumThreads(2)                                # the trackers in the main process need the cores more
    try:                                                # the subject's animation must not stutter when the trackers are busy
        import psutil
        psutil.Process().nice(psutil.ABOVE_NORMAL_PRIORITY_CLASS)
    except Exception:
        pass
    kid = None
    slow = 0.0
    if style == 'live':                               # drawn in code: parameters eased every frame, reacts to the live signals
        from kid_screen_live import LiveKidScreen
        kid = LiveKidScreen(size[0], size[1], show_number=show_number, swallow_prompt=swallow_prompt)
    if style in ('vec4', 'vec2'):                     # the designer's Figma shapes themselves, moved by code (kid_screen_vec)
        import kid_vec
        from kid_screen_vec import VecKidScreen
        d = 'draft4' if style == 'vec4' else 'draft2'
        if kid_vec.available(d):
            kid = VecKidScreen(size[0], size[1], draft=d, show_number=True, swallow_prompt=swallow_prompt)
        else:
            print(f'[kid] no shape data under assets/figma_vec/{d} -> legacy face sheet')
    if style in ('draft2', 'draft4'):                 # Figma animation frames; falls back to the old face sheet if they are not exported yet
        import kid_screen_figma as kf
        if kf.available(style):
            kid = kf.FigmaKidScreen(size[0], size[1], draft=style, show_number=show_number, swallow_prompt=swallow_prompt)
            if kid.missing:
                print('[kid] Figma clips missing (using 대기 instead):', kid.missing)
        else:
            print(f'[kid] no Figma frames under assets/figma/{style} -> legacy face sheet')
    if kid is None:
        from kid_screen import KidScreen
        kid = KidScreen(size[0], size[1], show_number=show_number)
    cv2.namedWindow('Kid Screen', cv2.WINDOW_NORMAL)
    cv2.resizeWindow('Kid Screen', size[0] // 2, size[1] // 2)
    if fullscreen:
        cv2.setWindowProperty('Kid Screen', cv2.WND_PROP_FULLSCREEN, cv2.WINDOW_FULLSCREEN)
    st = dict(state='idle', progress=0.0, count=0, target=15, mouth=0.0, face=False, chew_seq=0, intake_seq=0, swallow_seq=0)
    last_chew_seq = last_intake = last_swallow = last_call = 0
    t0 = time.time()
    while not quit_evt.is_set():
        new = _drain_latest(q)
        if new is not None:
            st.update(new)
            if st['chew_seq'] != last_chew_seq:
                kid.on_chew()
                last_chew_seq = st['chew_seq']
            if st.get('intake_seq', 0) != last_intake and hasattr(kid, 'on_intake'):
                kid.on_intake(); last_intake = st['intake_seq']
            if st.get('swallow_seq', 0) != last_swallow and hasattr(kid, 'on_swallow'):
                kid.on_swallow(); last_swallow = st['swallow_seq']
            if st.get('call_seq', 0) != last_call and hasattr(kid, 'call'):          # caregiver button: (situation or None, seconds)
                last_call = st['call_seq']; name, sec = st.get('call') or (None, 0.0)
                kid.call(name, sec if name else 0.0)
        if new == 'quit':
            break
        if style in ('live', 'vec4', 'vec2') and hasattr(kid, 'call') or (style in ('draft2', 'draft4') and hasattr(kid, 'clips')):
            tr = time.perf_counter()
            img = kid.render(st['state'], st['progress'], st['count'], st['target'], st['mouth'], st['face'], time.time() - t0, cue=st.get('cue'))
            dr = time.perf_counter() - tr
            if perf is not None:
                perf[0] += 1; perf[1] += dr
            slow = 0.9 * slow + 0.1 * dr
            if slow > 0.030 and getattr(kid, 'ss', 1) > 2:             # cannot hold 30 fps: smooth the edges at 2x instead of 3x
                kid.ss = 2; print('[kid] drawing at 2x edge smoothing to keep the frame rate')
        else:
            img = kid.render(st['state'], st['progress'], st['count'], st['target'], st['mouth'], st['face'], time.time() - t0)
        cv2.imshow('Kid Screen', img)
        k = cv2.waitKey(max(1, int(1000 / KID_FPS - slow * 1000 - 5))) & 0xFF      # KID_FPS frames a second in all
        if k == ord('q'):
            quit_evt.set()
        elif k == ord('f'):
            fullscreen = not fullscreen
            cv2.setWindowProperty('Kid Screen', cv2.WND_PROP_FULLSCREEN, cv2.WINDOW_FULLSCREEN if fullscreen else cv2.WINDOW_NORMAL)
        elif k == ord('n'):
            kid.show_number = not kid.show_number
        elif k in (ord('['), ord(']')) and hasattr(kid, 'speed'):      # live animation speed: [ slower, ] faster
            kid.speed = round(min(3.0, max(0.3, kid.speed * (0.87 if k == ord('[') else 1.15))), 2)
            print('[kid] animation speed x', kid.speed, '(write it to assets/figma/timing.json "speed" to keep it)')
    cv2.destroyWindow('Kid Screen')


# ------------------------------------------------------------------ audio process
def audio_proc(q: mp.Queue, enabled: bool):
    import sys
    sys.path.insert(0, str(HERE))
    from audio import Audio
    au = Audio(enabled=enabled)
    while True:
        try:
            cmd = q.get(timeout=0.5)
        except queue.Empty:
            continue
        if cmd is None or cmd[0] == 'quit':
            break
        if cmd[0] == 'say':
            _, text, key, interval, flush = cmd
            au.say(text, key, interval, flush)
        elif cmd[0] == 'play':
            au.play(cmd[1])
    au.close()


# ------------------------------------------------------------------ food process
def food_box_proc(q_in: mp.Queue, q_out: mp.Queue, labels: dict, q_bite: mp.Queue = None, q_ut: mp.Queue = None):
    """Own process: finds the menu's foods in the newest picture (food_boxes.FoodBoxDetector, about 0.4 s each) and sends the boxes back."""
    import sys
    sys.path.insert(0, str(HERE))
    try:
        _below_normal()
    except Exception:
        pass
    try:
        from food_boxes import FoodBoxDetector, SETUP_N
        det = FoodBoxDetector(labels, threads=1); setup_frames = []          # one thread: the camera loop comes first
        q_out.put(dict(available=True))
    except Exception as e:
        q_out.put(dict(available=False, error=str(e)))
        return
    while True:
        if q_bite is not None:                                   # a mouthful went in: name what was on its way to the mouth (asked first, it is short)
            try:
                m = q_bite.get_nowait()
            except Exception:
                m = None
            if m is not None:
                try:
                    if m[0] == 'refs':                           # reference pictures of today's foods (boxes a person pointed at)
                        q_out.put(dict(refs=det.build_refs(m[1], m[2], m[3])))
                    else:                                        # reference pictures -> food on the spoon (colour) -> words: food_boxes.FoodBoxDetector.look
                        lk = det.look(m[1], frames=m[2] if len(m) > 2 else None)
                        q_out.put(dict(bite=lk['p'] if lk else None, kind=lk['kind'] if lk else 'text', k=m[0]))
                except Exception as e:
                    q_out.put(dict(note='look failed: ' + repr(e)))
        if q_ut is not None:                                     # spoon / chopsticks: the newest picture only
            u = _drain_latest(q_ut)
            if u is not None:
                try:
                    q_out.put(dict(utensils=[(k, s, tuple(v / u[1] for v in b)) for k, s, b in det.detect_utensils(u[0])], t=u[2]))
                except Exception as e:
                    q_out.put(dict(note='utensils failed: ' + repr(e)))
        item = _drain_latest(q_in)
        if item is None:
            time.sleep(0.05)
            continue
        if isinstance(item, str) and item == 'quit':
            break
        if isinstance(item, str) and item == 'setup':            # asked to check the table again
            setup_frames = []
            continue
        frame, scale = item
        try:
            if len(setup_frames) < SETUP_N:                       # start of the meal: several looks first, then the check, then normal detection
                setup_frames.append(frame)
                if len(setup_frames) == SETUP_N:
                    res = det.setup(setup_frames)
                    for i in res['items']:
                        i['box'] = tuple(v / scale for v in i['box'])
                    q_out.put(dict(setup=res))
                continue
            dets = [(l, k, s, tuple(v / scale for v in b)) for l, k, s, b in det.detect(frame)]
            q_out.put(dict(boxes=dets))
        except Exception as e:
            q_out.put(dict(available=False, error=str(e)))
            time.sleep(1.0)


def _below_normal():
    import psutil
    psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)       # the detector must not take the camera loop's time


def food_proc(q_in: mp.Queue, q_out: mp.Queue, conf: float, every: float):
    import sys
    sys.path.insert(0, str(HERE))
    from food_detector import FOOD_TABLE, UTENSILS, DEFAULT_FOOD
    try:
        import torch
        torch.set_num_threads(2)
        from ultralytics import YOLO
        model = YOLO(str(HERE / 'models' / 'yolov8n.pt'))
        names = model.names
        q_out.put(dict(available=True))
    except Exception as e:
        q_out.put(dict(available=False, error=str(e)))
        return
    last_food = 0.0
    label, texture, base = DEFAULT_FOOD
    confv = 0.0
    while True:
        item = _drain_latest(q_in)
        if item is None:
            time.sleep(0.05)
            continue
        if isinstance(item, str) and item == 'quit':
            break
        frame, scale = item
        t0 = time.time()
        try:
            res = model.predict(frame, conf=conf, imgsz=320, verbose=False)[0]
        except Exception as e:
            q_out.put(dict(available=False, error=str(e)))
            time.sleep(1.0)
            continue
        dets = []
        for b in res.boxes:
            name = names[int(b.cls[0])]
            if name in FOOD_TABLE or name in UTENSILS:
                x0, y0, x1, y1 = [int(v / scale) for v in b.xyxy[0].tolist()]
                dets.append((name, float(b.conf[0]), (x0, y0, x1, y1)))
        foods = [d for d in dets if d[0] in FOOD_TABLE]
        if foods:
            best = max(foods, key=lambda d: d[1])
            label, texture, base = FOOD_TABLE[best[0]]
            confv = best[1]
            last_food = t0
        elif t0 - last_food > 20.0:
            label, texture, base = DEFAULT_FOOD
            confv = 0.0
        spoons = [d for d in dets if d[0] in ('spoon', 'fork')]
        q_out.put(dict(available=True, label=label, texture=texture, base_target=base, conf=confv, detections=dets,
                       spoon_box=max(spoons, key=lambda d: d[1])[2] if spoons else None, updated_at=t0))
        time.sleep(max(0.0, every - (time.time() - t0)))
