# ============================================================
# volume_est.py — 투입 직전 프레임에서 음식 부피를 실시간 추정 (센서 없음, 웹캠 한 대)
#   1) 스케일: MediaPipe 홍채 가로 지름 ≈ 11.7 mm (성인 편차 ±0.5 mm) → mm/px
#   2) 분할: CLIPSeg 제로샷 (텍스트 프롬프트 = CLIP 이 고른 음식 이름) vs 얼굴·손·숟가락·배경
#   3) 형상: 마스크의 최소외접 타원 (장축 a, 단축 b) + 두께 c = k·b (둥근 것 1.0 / 납작한 것 0.5 / 숟가락 위 반타원체)
#      V = π/6 · a·b·c  (반타원체는 ×0.5)
#   한계: 음식이 얼굴보다 카메라에 가까우면 과대 추정(손 거리 15 cm, 카메라 60 cm 면 약 +30%),
#         가려진 부분·투명 용기는 못 잡음 → 실패 시 (마스크 없음·범위 밖) None 반환하고 호출측이 기본값 사용
# ============================================================
import numpy as np, time, os

IRIS_MM = 11.7
SEG_SIZE = 352
V_MIN_ML, V_MAX_ML = 0.5, 80.0
BITE_MAX_LEN_MM = 45.0         # 이보다 긴 조각은 한 번에 다 못 넣고 베어 먹는다 → 장축을 이 길이로 잘라 한 입 부피로 환산 (가정)
SHAPE_K = {"round": 1.0, "flat": 0.5, "spoon": 0.6}     # 두께/단축 비


class VolumeEstimator:
    def __init__(self, model_id="CIDAS/clipseg-rd64-refined"):
        self.available = False
        try:
            import torch
            from transformers import CLIPSegProcessor, CLIPSegForImageSegmentation
            self.torch = torch
            self.proc = CLIPSegProcessor.from_pretrained(model_id)
            self.model = CLIPSegForImageSegmentation.from_pretrained(model_id).eval()
            self.available = True
        except Exception as e:
            print("[volume] CLIPSeg 사용 불가 → 부피 기본값 사용:", str(e)[:80])

    # ---------- 분할 ----------
    def segment(self, roi_rgb, food_prompt, mouth_xy=None, max_dist_px=None, max_size_px=None):
        """roi_rgb (H,W,3) → (bool mask HxW, food 확률 평균).
        음식 확률이 다른 클래스보다 크고 0.35 이상인 픽셀 중, mouth_xy 가 있으면 입에 가장 가까운 덩어리(거리 ≤ max_dist_px),
        없으면 가장 큰 덩어리. (배경 접시 위의 같은 음식을 고르지 않기 위함)"""
        import cv2
        from PIL import Image
        fp = [food_prompt] if isinstance(food_prompt, str) else list(food_prompt)       # 동의어 여러 개 가능 (예: almond, nut)
        prompts = fp + ["face", "hand", "skin", "spoon", "background"]                 # 짧은 명사만 (긴 문장은 확률 붕괴)
        img = Image.fromarray(roi_rgb)
        with self.torch.no_grad():
            ii = self.proc(text=prompts, images=[img] * len(prompts), padding=True, return_tensors="pt")
            prob = self.torch.sigmoid(self.model(**ii).logits).numpy()               # (n, 352, 352)
        food = prob[:len(fp)].max(0); other = prob[len(fp):].max(0)
        thr = min(0.35, max(0.2, 0.5 * float(food.max())))                           # 작은 음식(최대 0.3대)도 잡히게 상대 임계값
        if food.max() < 0.2: return np.zeros(roi_rgb.shape[:2], bool), float(food.max())
        m = (food > thr) & (food > other)
        m = cv2.resize(m.astype(np.uint8), (roi_rgb.shape[1], roi_rgb.shape[0]), interpolation=cv2.INTER_NEAREST)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        n, lab, stats, _ = cv2.connectedComponentsWithStats(m)
        if n <= 1: return np.zeros_like(m, bool), 0.0
        cand = [k for k in range(1, n) if stats[k, cv2.CC_STAT_AREA] >= 30]
        if max_size_px is not None:                                                     # 얼굴보다 큰 덩어리 = 배경 접시
            cand = [k for k in cand if max(stats[k, cv2.CC_STAT_WIDTH], stats[k, cv2.CC_STAT_HEIGHT]) <= max_size_px]
        if not cand: return np.zeros_like(m, bool), 0.0
        if mouth_xy is None:
            k = max(cand, key=lambda k: stats[k, cv2.CC_STAT_AREA])                     # 가장 큰 덩어리
        else:
            def dist(k):                                                                # 덩어리 윤곽 ↔ 입 거리 (안쪽이면 0)
                cs, _ = cv2.findContours((lab == k).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                return max(0.0, -max(cv2.pointPolygonTest(c, (float(mouth_xy[0]), float(mouth_xy[1])), True) for c in cs))
            k = min(cand, key=dist)
            if max_dist_px is not None and dist(k) > max_dist_px: return np.zeros_like(m, bool), 0.0
        mask = lab == k
        return mask, float(food[cv2.resize(mask.astype(np.uint8), (SEG_SIZE, SEG_SIZE)) > 0].mean()) if mask.any() else 0.0

    # ---------- 부피 ----------
    @staticmethod
    def volume_from_mask(mask, mm_per_px, shape="flat"):
        """타원 근사 부피 [mL]. 반환 (V, dict 세부) / 실패 시 (None, 세부)"""
        import cv2
        info = {"area_cm2": float(mask.sum()) * mm_per_px ** 2 / 100.0, "shape": shape}
        cs, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if not cs or len(max(cs, key=len)) < 5: return None, info
        (cx, cy), (w, h), ang = cv2.fitEllipse(max(cs, key=len))
        a, b = max(w, h) * mm_per_px, min(w, h) * mm_per_px
        c = SHAPE_K.get(shape, 0.5) * b
        V = np.pi / 6 * a * b * c / 1000.0                                             # mm³ → mL
        if shape == "spoon": V *= 0.5                                                  # 숟가락 위 반타원체
        info.update(a_mm=a, b_mm=b, c_mm=c, ellipse=((cx, cy), (w, h), ang))
        if a > BITE_MAX_LEN_MM: V *= BITE_MAX_LEN_MM / a; info["bitten"] = True        # 긴 조각: 베어 무는 길이만큼만
        info["V_raw"] = float(V)
        if not (V_MIN_ML <= V <= V_MAX_ML): info["reason"] = "out_of_range"; return None, info
        return float(V), info

    def estimate(self, roi_rgb, food_prompt, mm_per_px, shape="flat", mouth_xy=None, max_dist_px=None, max_size_px=None):
        """→ (V_ml or None, mask, info). mouth_xy: ROI 좌표계의 입 위치, max_dist_px: 그보다 먼 덩어리 무시, max_size_px: 그보다 큰 덩어리 무시"""
        if not self.available or mm_per_px is None: return None, None, {"reason": "no_seg_or_scale"}
        t0 = time.time()
        mask, conf = self.segment(roi_rgb, food_prompt, mouth_xy, max_dist_px, max_size_px)
        if mask.sum() < 30: return None, mask, {"reason": "no_mask_near_mouth", "conf": conf}
        V, info = self.volume_from_mask(mask, mm_per_px, shape)
        info.update(conf=conf, ms=(time.time() - t0) * 1000, mm_per_px=mm_per_px)
        if mouth_xy is not None:                                                        # 덩어리 ↔ 입 거리 [px] (안쪽이면 0)
            import cv2
            cs, _ = cv2.findContours(mask.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            info["mouth_dist_px"] = max(0.0, -max(cv2.pointPolygonTest(c, (float(mouth_xy[0]), float(mouth_xy[1])), True) for c in cs))
        return V, mask, info


def iris_mm_per_px(lm, w, h):
    """FaceLandmarker 478점: 홍채 가장자리 469/471 (오른쪽), 474/476 (왼쪽). 두 눈 평균. 점이 없으면 None."""
    if len(lm) < 478: return None
    P = lambda k: np.array([lm[k].x * w, lm[k].y * h])
    d = [np.linalg.norm(P(469) - P(471)), np.linalg.norm(P(474) - P(476))]
    d = [x for x in d if x > 2]
    return IRIS_MM / float(np.mean(d)) if d else None


def draw_debug(roi_rgb, mask, info, text):
    """분할 결과 확인용 그림 (BGR). rt_debug/ 에 저장하거나 화면에 표시."""
    import cv2
    out = cv2.cvtColor(roi_rgb, cv2.COLOR_RGB2BGR).copy()
    if mask is not None and mask.any():
        out[mask] = (0.45 * out[mask] + 0.55 * np.array([0, 200, 0])).astype(np.uint8)
        if "ellipse" in info:
            (cx, cy), (w, h), ang = info["ellipse"]; cv2.ellipse(out, ((cx, cy), (w, h), ang), (0, 0, 255), 2)
    if info.get("mouth_xy") is not None:
        cv2.drawMarker(out, tuple(int(v) for v in info["mouth_xy"]), (255, 0, 255), cv2.MARKER_CROSS, 20, 2)
    for i, ln in enumerate(text.split("\n")):
        cv2.putText(out, ln, (5, 20 + 22 * i), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
    return out
