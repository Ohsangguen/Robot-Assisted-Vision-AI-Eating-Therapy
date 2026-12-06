# ============================================================
# hand_food.py — 손으로 먹는 음식(아몬드·포도·치킨 등) 전용 경로: 손 랜드마크 → 집는 지점 → 작은 크롭 → CLIP + GrabCut
#   왜: 25 px 짜리 아몬드는 CLIP(넓은 ROI 22%)·CLIPSeg(최대 0.15)·YOLO-World·OWLv2 전부 못 잡지만,
#       엄지·검지 끝 사이를 1.5×(엄지-검지 거리)로 잘라 주면 CLIP 이 아몬드 99% 로 맞추고
#       OpenCV GrabCut(집는 지점 중심 원형 초기화)이 24×11 mm 마스크를 내서 부피 ≈ 1.0~1.6 mL (실제 1.2 mL) 가 나온다 (2026-10-03 실험).
#   모델: MediaPipe hand_landmarker.task (IMAGE 모드, ~30~80 ms), CLIP 은 food_planner.FoodClassifier 재사용
# ============================================================
import numpy as np, os

THUMB_TIP, INDEX_TIP = 4, 8
CLIP_CROP_MULT = 1.5        # CLIP 분류용 크롭 = 이 배수 × 엄지-검지 거리
SEG_CROP_MULT = 2.5         # GrabCut 크롭
MIN_CROP_PX = 50
PINCH_R_MULT = 0.45         # GrabCut 전경 초기 원 반지름 = 이 배수 × 엄지-검지 거리
HAND_TASK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "hand_landmarker.task")


class HandFoodFinder:
    def __init__(self, task_path=HAND_TASK, num_hands=2):
        self.available = False
        try:
            import mediapipe as mp
            from mediapipe.tasks import python as mpp
            from mediapipe.tasks.python import vision as mpv
            self.mp = mp
            with open(task_path, "rb") as f: buf = f.read()                 # 경로에 한글이 있으면 MediaPipe 가 파일을 못 열어 바이트로 전달
            self.hl = mpv.HandLandmarker.create_from_options(mpv.HandLandmarkerOptions(
                base_options=mpp.BaseOptions(model_asset_buffer=buf), running_mode=mpv.RunningMode.IMAGE,
                num_hands=num_hands, min_hand_detection_confidence=0.3))
            self.available = True
        except Exception as e:
            print("[hand] 손 랜드마커 사용 불가 (hand_landmarker.task 확인):", str(e)[:80])

    def pinches(self, rgb):
        """→ [{pinch:(x,y), d:px, thumb, index}] 엄지·검지 끝이 가까운(집는) 손만"""
        if not self.available: return []
        H, W = rgb.shape[:2]
        res = self.hl.detect(self.mp.Image(image_format=self.mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb)))
        out = []
        for hand in res.hand_landmarks:
            P = lambda k: np.array([hand[k].x * W, hand[k].y * H])
            th, ix = P(THUMB_TIP), P(INDEX_TIP); d = float(np.linalg.norm(th - ix))
            palm = float(np.linalg.norm(P(0) - P(9)))                           # 손목~중지 뿌리 = 손 크기
            if d < 1.2 * palm:                                                   # 손을 펴고 있으면(d 큼) 집는 게 아님
                out.append({"pinch": (th + ix) / 2, "d": max(d, 8.0), "thumb": th, "index": ix, "palm": palm})
        return out

    @staticmethod
    def crop(rgb, center, size):
        H, W = rgb.shape[:2]; s = int(max(MIN_CROP_PX, size))
        x0, y0 = int(max(0, center[0] - s / 2)), int(max(0, center[1] - s / 2))
        x1, y1 = min(W, x0 + s), min(H, y0 + s)
        return rgb[y0:y1, x0:x1], x0, y0

    @staticmethod
    def grabcut_mask(rgb, pinch, d, seg_mult=SEG_CROP_MULT, iters=5):
        """집는 지점 주변 GrabCut → (mask bool in ROI 좌표, crop 원점) / 실패 시 (None, None)"""
        import cv2
        crop, x0, y0 = HandFoodFinder.crop(rgb, pinch, seg_mult * d)
        h, w = crop.shape[:2]
        if h < 20 or w < 20: return None, None
        pc = (int(np.clip(pinch[0] - x0, 0, w - 1)), int(np.clip(pinch[1] - y0, 0, h - 1))); r = max(4, int(PINCH_R_MULT * d))
        m = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
        cv2.circle(m, pc, int(0.9 * r), cv2.GC_PR_FGD, -1); cv2.circle(m, pc, max(2, int(0.3 * r)), cv2.GC_FGD, -1)
        bgd = np.zeros((1, 65)); fgd = np.zeros((1, 65))
        try: cv2.grabCut(cv2.cvtColor(crop, cv2.COLOR_RGB2BGR), m, None, bgd, fgd, iters, cv2.GC_INIT_WITH_MASK)
        except Exception: return None, None
        fg = ((m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)).astype(np.uint8)
        n, lab, st, _ = cv2.connectedComponentsWithStats(fg)
        if n <= 1: return None, None
        k = lab[pc[1], pc[0]]
        if k == 0: k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        full = np.zeros(rgb.shape[:2], bool); full[y0:y0 + h, x0:x0 + w] = (lab == k)
        return full, (x0, y0)
