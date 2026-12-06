"""Camera diagnostic: what the webcam really delivers per format/resolution (fps, sharpness, fine detail, exposure)."""
import cv2, numpy as np, time, sys


def test(fourcc, w, h, api=cv2.CAP_DSHOW):
    cap = cv2.VideoCapture(0, api)
    if fourcc:
        cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*fourcc))
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, w); cap.set(cv2.CAP_PROP_FRAME_HEIGHT, h); cap.set(cv2.CAP_PROP_FPS, 30)
    for _ in range(10):
        cap.read()
    t0 = time.time(); n = 0; ok, f = cap.read()
    while time.time() - t0 < 1.5:
        ok, f = cap.read(); n += 1
    fcc = int(cap.get(cv2.CAP_PROP_FOURCC)); fcc = ''.join(chr((fcc >> (8 * i)) & 255) for i in range(4))
    aw, ah = int(cap.get(3)), int(cap.get(4))
    g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
    sharp = cv2.Laplacian(g, cv2.CV_64F).var()
    gf = g.astype(float); small = cv2.resize(cv2.resize(gf, (aw // 2, ah // 2)), (aw, ah)); detail = np.abs(gf - small).mean()
    print(f'{str(fourcc):5s} req {w}x{h} -> got {fcc} {aw}x{ah}  fps {n / 1.5:4.1f}  sharpness {sharp:6.1f}  '
          f'fine-detail {detail:4.2f}  exposure {cap.get(cv2.CAP_PROP_EXPOSURE)}  gain {cap.get(cv2.CAP_PROP_GAIN)}  brightness {f.mean():.0f}', flush=True)
    cv2.imwrite(f'sessions/cam_{fourcc or "auto"}_{aw}x{ah}.png', f)
    cap.release()


for fcc, w, h in [(None, 1280, 720), ('MJPG', 1280, 720), ('YUY2', 1280, 720), ('MJPG', 1920, 1080), ('MJPG', 640, 480), ('YUY2', 640, 480)]:
    try:
        test(fcc, w, h)
    except Exception as e:
        print(fcc, w, h, 'ERR', e)
