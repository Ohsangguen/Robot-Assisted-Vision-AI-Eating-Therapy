# ============================================================
# test_food.py — 사진 한 장 또는 웹캠 한 컷으로 음식 인식·부피 추정 확인 (실시간 모니터와 같은 food_worker.analyze 사용)
#   python test_food.py photo.jpg            # 사진 (얼굴이 함께 찍혀 있어야 입 위치·스케일이 나옴)
#   python test_food.py --cam                # 웹캠: 음식을 입 근처에 들고 스페이스 = 분석, q = 종료
#   결과 그림: rt_debug/test_NN.png (초록 = 분할 마스크, 빨강 = 타원, + = 입)
# ============================================================
import sys, os, time
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
sys.path.insert(0, os.path.join(HERE, "..", "simulation"))
try: sys.stdout.reconfigure(encoding="utf-8")
except Exception: pass
import torch
torch.set_num_threads(min(16, os.cpu_count() or 4))          # CLIP·CLIPSeg 는 다중 스레드가 빠름
from food_planner import FoodClassifier, FOOD_TABLE, SEG_PROMPT, TIER_NAME
from volume_est import VolumeEstimator, draw_debug
from hand_food import HandFoodFinder
from food_worker import analyze
import rt_chew

clf, vol, hands = FoodClassifier(), VolumeEstimator(), HandFoodFinder()
if not clf.available: sys.exit("CLIP 로드 실패 — pip install transformers pillow 후 인터넷 연결 확인")
lmk = rt_chew.Landmarker() if os.path.exists("face_landmarker.task") else None
os.makedirs("rt_debug", exist_ok=True); n_shot = 0


def run(frame_bgr, t_ms):
    import cv2
    global n_shot
    pts, mmpp = None, None
    if lmk is not None: _, pts, mmpp = lmk.ratio(frame_bgr, t_ms)
    if pts is not None:
        roi, mouth, fn, x0, y0 = rt_chew.food_roi(frame_bgr, pts)
    else:
        roi, mouth, fn, x0, y0 = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2RGB), None, None, 0, 0
        print("  (얼굴 없음 → 전체 프레임, 스케일 0.4 mm/px 가정)")
    job = {"t": t_ms / 1000, "roi": roi, "mm_per_px": mmpp or 0.4, "mouth_xy": mouth,
           "max_size_px": 2.5 * fn if fn else None, "fn_px": fn, "x0": x0, "y0": y0}
    r = analyze(job, clf, vol, FOOD_TABLE, SEG_PROMPT, draw_debug, hands)
    info = r["info"]
    if r["food"]:
        tier = FOOD_TABLE[r["food"]][0]
        print(f"  음식 {r['food']} ({TIER_NAME[tier]}) {r['prob']*100:.0f}%  경로 {info.get('clip_src')}/{info.get('seg_src')}")
        print(f"  부피 {r['V']:.2f} mL" if r["V"] is not None else f"  부피 측정 실패 ({info.get('reason')}) → 기본값 사용")
    else:
        print(f"  음식 없음 ({info.get('clip_food') or ''})")
    if mmpp: print(f"  스케일 {mmpp:.3f} mm/px (홍채 11.7 mm 기준)")
    print(f"  분석 {r['ms']:.0f} ms")
    n_shot += 1; path = f"rt_debug/test_{n_shot:02d}.png"
    ok, buf = cv2.imencode(".png", r["debug"]); open(path, "wb").write(buf.tobytes()); print("  저장:", path)
    return r["debug"]


if __name__ == "__main__":
    import cv2
    if "--cam" in sys.argv:
        cap = cv2.VideoCapture(0); cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280); cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)
        print("스페이스 = 분석(음식을 입 근처에 들고), q = 종료"); t0 = time.time()
        while True:
            ok, fr = cap.read()
            if not ok: break
            cv2.imshow("food test", fr); k = cv2.waitKey(1) & 0xFF
            if k == ord(" "): cv2.imshow("result", run(fr, (time.time() - t0) * 1000))
            if k == ord("q"): break
    else:
        fr = cv2.imdecode(np.fromfile(sys.argv[1], np.uint8), cv2.IMREAD_COLOR) if os.path.exists(sys.argv[1]) else None   # 한글 경로 대응
        if fr is None: sys.exit("사진을 못 읽음: " + sys.argv[1])
        dbg = run(fr, 0)
        if "--nogui" not in sys.argv: cv2.imshow("result", dbg); cv2.waitKey(0)
