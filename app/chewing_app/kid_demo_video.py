"""Render a demo video of the kid screen driven by a scripted meal:
idle -> spoon intake -> chewing -> pause (head shake) -> chewing -> target reached (nod) -> swallow -> praise -> idle.
    python kid_demo_video.py out.mp4"""
import sys, math
from pathlib import Path
import cv2, numpy as np
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import kid_screen


class FakeClock:            # KidScreen uses time.time() for beats/fades -> drive it with simulated time
    t = 0.0
    def time(self):
        return self.t


clock = FakeClock()
kid_screen.time = clock
kid = kid_screen.KidScreen(1280, 800)

FPS = 30
TARGET = 15
out = Path(sys.argv[1] if len(sys.argv) > 1 else HERE / 'sessions' / 'kid_demo.mp4')
out.parent.mkdir(parents=True, exist_ok=True)
try:                                    # high-quality H.264 via imageio-ffmpeg when available, else OpenCV mp4v
    import imageio
    _w = imageio.get_writer(str(out), fps=FPS, codec='libx264', quality=9, macro_block_size=1)
    class _VW:
        def write(self, img): _w.append_data(img[:, :, ::-1])
        def release(self): _w.close()
    vw = _VW(); print('encoder: libx264')
except Exception as e:
    print('imageio unavailable, using mp4v:', e)
    vw = cv2.VideoWriter(str(out), cv2.VideoWriter_fourcc(*'mp4v'), FPS, (1280, 800))

# (start, end, state, chew rate Hz, mouth mode)
phases = [
    (0.0, 3.0, 'idle', 0.0, 'closed'),
    (3.0, 4.6, 'more', 0.0, 'intake'),      # spoon goes in (intake event + big opening)
    (4.6, 11.0, 'more', 1.5, 'chew'),       # ~10 chews
    (11.0, 14.0, 'more', 0.0, 'closed'),    # stops early -> 도리도리
    (14.0, 18.5, 'more', 1.4, 'chew'),      # reaches 15
    (18.5, 21.0, 'ok', 0.0, 'closed'),      # may swallow (nod)
    (21.0, 22.8, 'ok', 0.0, 'swallow'),     # swallow event
    (22.8, 26.0, 'great', 0.0, 'closed'),
    (26.0, 29.0, 'idle', 0.0, 'closed'),
]
count = 0
next_chew = None
intake_done = swallow_done = False
n = int(29.0 * FPS)
for i in range(n):
    t = i / FPS
    clock.t = t
    for (a, b, st, rate, mouth) in phases:
        if a <= t < b:
            state, chew_rate, mouth_mode, ph_t = st, rate, mouth, t - a
            break
    mo = 0.0
    if mouth_mode == 'intake':
        if not intake_done:
            kid.on_intake(); intake_done = True
        mo = 0.9 * math.sin(math.pi * ph_t / 1.6) if ph_t > 0.5 else 0.0
    elif mouth_mode == 'chew':
        mo = 0.0                                              # chewing frames come from chew events, not jawOpen
        if next_chew is None or next_chew < a:
            next_chew = a + 0.3
        if t >= next_chew:
            kid.on_chew(); count += 1
            next_chew += 1.0 / chew_rate
    elif mouth_mode == 'swallow':
        if not swallow_done:
            kid.on_swallow(); swallow_done = True
    if state == 'more' and count >= TARGET:
        state = 'ok'
    progress = min(1.0, count / TARGET) if state in ('more', 'ok') else (1.0 if state == 'great' else 0.0)
    if state == 'idle' and t > 25:
        count = 0
    img = kid.render(state, progress, count, TARGET, mo, True, t)
    cv2.rectangle(img, (0, 0), (420, 26), (30, 30, 30), -1)
    cv2.putText(img, f'demo t={t:4.1f}s {state} chews {count}/{TARGET}', (8, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (230, 230, 230), 1, cv2.LINE_AA)
    vw.write(img)
vw.release()
print('video:', out, f'{n / FPS:.0f} s')
