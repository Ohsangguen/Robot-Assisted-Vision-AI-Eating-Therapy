# ============================================================
# food_worker.py — 음식 종류(CLIP)·부피(CLIPSeg) 분석을 별도 프로세스에서 상시 수행 (음식 추적)
#   이유: GRU 창 추론은 torch 1스레드가 가장 빠르고(103 ms) 카메라 루프를 굶기지 않지만,
#         CLIPSeg 는 1스레드에서 18 s / 16스레드에서 ~1.5 s. torch 스레드 수는 프로세스 전역이라 프로세스를 분리한다.
#   프로토콜: in_q ← job {t, roi(RGB), mm_per_px, mouth_xy, max_size_px, fn_px, x0, y0}
#             out_q → {job(roi 제외 원본 키), food, prob, tier, V, info, bbox(ROI 좌표 x,y,w,h | None), debug(BGR), ms}
#   판정 순서 (아몬드 실험 2026-10-03 로 정함):
#     1) CLIP 을 넓은 ROI 와 입 주변 좁은 크롭(±1.5 fn) 두 장에 돌려 음식 확률이 높은 쪽 채택
#        (아몬드: 넓은 ROI 22% → 입 주변 크롭 56~87%). 음식 확률 ≥ CLIP_MIN 이고 부정 클래스(없음·얼굴·옷·빈손·말하기)보다 높아야 음식
#     2) CLIPSeg 는 좁은 크롭 → 넓은 ROI 순으로 시도 (작은 음식은 352² 축소에서 사라짐). 동의어 프롬프트, 상대 임계값
#     3) 마스크가 없으면: CLIP ≥ NO_MASK_ACCEPT 면 음식 유지(부피 기본값), 아니면 "없음" (입만 벌린 얼굴을 두부 25~44% 로 보는 오검출 차단)
#   주의: 낮은 우선순위(BELOW_NORMAL)나 OMP_WAIT_POLICY=PASSIVE 를 주면 CLIPSeg 가 1.5 s → 16 s 로 느려짐
# ============================================================
import time, os, sys
import numpy as np
from hand_food import HandFoodFinder, CLIP_CROP_MULT, MIN_CROP_PX

CLIP_MIN = 0.30            # 음식 확률 하한 (얼굴·셔츠만 있으면 음식 최고 확률 8~27%, 실제 음식 37~94%)
SEG_MIN = 0.45             # 이보다 CLIP 확률이 낮으면 CLIPSeg(1.5~6 s) 를 돌리지 않고 바로 "없음" (마스크 없이는 어차피 NO_MASK_ACCEPT 미만 → 없음)
NO_MASK_ACCEPT = 0.90      # 숟가락 경로에서 마스크 없이 음식으로 인정하는 CLIP 확률. 작은 음식은 손 경로가 맡으므로 높게 (얼굴에 손 댄 장면이 떡 77~88% 로 나옴)
PINCH_MIN = 0.45           # 손 경로(집는 지점 크롭) 음식 인정 하한 (아몬드 50~95%, 손만 있을 때 떡/치킨 33~63%)
PINCH_MAX_ML = 30.0        # 손가락으로 집은 것이 이보다 크면 마스크가 손을 잡은 것
TIGHT_X, TIGHT_UP, TIGHT_DOWN = 1.5, 0.8, 1.2    # 입 주변 좁은 크롭 (fn 배수)


def _clip_pick(clf, img, FOOD_TABLE):
    """→ (name, prob, is_food). 음식 중 최고 vs 부정 클래스 중 최고 비교"""
    pr = clf.probs(img); order = np.argsort(-pr)
    k_food = next((k for k in order if FOOD_TABLE[clf.names[k]][0] > 0), None)
    k_neg = next((k for k in order if FOOD_TABLE[clf.names[k]][0] == 0), None)
    p_food = float(pr[k_food]) if k_food is not None else 0.0
    p_neg = float(pr[k_neg]) if k_neg is not None else 0.0
    if k_food is not None and p_food >= CLIP_MIN and p_food > p_neg: return clf.names[k_food], p_food, True
    return (clf.names[k_neg] if k_neg is not None else "없음"), p_neg, False


def tight_crop(roi, mouth_xy, fn):
    """입 주변 좁은 크롭 → (crop, x0, y0)"""
    if mouth_xy is None or not fn: return roi, 0, 0
    H, W = roi.shape[:2]; mx, my = mouth_xy
    x0, x1 = int(max(0, mx - TIGHT_X * fn)), int(min(W, mx + TIGHT_X * fn))
    y0, y1 = int(max(0, my - TIGHT_UP * fn)), int(min(H, my + TIGHT_DOWN * fn))
    c = roi[y0:y1, x0:x1]
    return (c, x0, y0) if c.size else (roi, 0, 0)


def analyze_hand(job, clf, hands, FOOD_TABLE, draw_debug):
    """손으로 집은 음식 경로. 집는 손이 없거나 음식이 아니면 None"""
    import cv2
    from volume_est import VolumeEstimator
    roi = job["roi"]; mouth = job.get("mouth_xy"); fn = job.get("fn_px") or 100.0
    best = None
    for hp in hands.pinches(roi):
        if mouth is not None and np.linalg.norm(hp["pinch"] - np.array(mouth)) > 3.0 * fn: continue   # 입에서 너무 먼 손은 무시
        crop, _, _ = HandFoodFinder.crop(roi, hp["pinch"], CLIP_CROP_MULT * hp["d"])
        if crop.size == 0: continue
        name, prob, is_food = _clip_pick(clf, crop, FOOD_TABLE) if clf is not None else ("없음", 0.0, False)
        if best is None or prob * is_food > best[1] * best[2]: best = (name, prob, is_food, hp)
    if best is None: return None
    name, prob, is_food, hp = best
    info = {"clip_src": "pinch", "pinch": tuple(float(v) for v in hp["pinch"]), "pinch_d_px": hp["d"], "mouth_xy": mouth}
    if is_food and prob < PINCH_MIN: is_food = False; info["clip_food"] = (name, prob)
    if not is_food: return {"name": "없음", "prob": prob, "is_food": False, "info": info, "mask": None, "bbox": None, "V": None}
    tier, _, _, shape = FOOD_TABLE[name]
    mask, _ = HandFoodFinder.grabcut_mask(roi, hp["pinch"], hp["d"])
    V, bbox = None, None
    if mask is not None and mask.sum() >= 30:
        V, vinfo = VolumeEstimator.volume_from_mask(mask, job.get("mm_per_px") or 0.4, shape); info.update(vinfo); info["seg_src"] = "grabcut"
        x, y, w, h = cv2.boundingRect(mask.astype(np.uint8)); bbox = (int(x), int(y), int(w), int(h))
        if V is not None and V > PINCH_MAX_ML: info["reason"] = "pinch_mask_too_big"; V = None; mask = None; bbox = None
    else:
        info["reason"] = "grabcut_no_mask"
        s = int(max(MIN_CROP_PX, CLIP_CROP_MULT * hp["d"])); bbox = (int(hp["pinch"][0] - s / 2), int(hp["pinch"][1] - s / 2), s, s)
    return {"name": name, "prob": prob, "is_food": True, "info": info, "mask": mask, "bbox": bbox, "V": V, "tier": tier}


def analyze(job, clf, vol, FOOD_TABLE, SEG_PROMPT, draw_debug, hands=None):
    import cv2
    t0 = time.perf_counter()
    roi = job["roi"]; mouth = job.get("mouth_xy"); fn = job.get("fn_px")
    # 0) 손으로 집은 음식 (아몬드·포도·치킨): 손 랜드마크 → 집는 지점 크롭 → CLIP → GrabCut
    if hands is not None and hands.available:
        hr = analyze_hand(job, clf, hands, FOOD_TABLE, draw_debug)
        if hr is not None and hr["is_food"]:
            info = dict(hr["info"]); ms = (time.perf_counter() - t0) * 1000; V = hr["V"]
            txt = f"t={job.get('t', 0):.1f}s {hr['name']} {hr['prob']*100:.0f}% (pinch)\n" + (f"V={V:.2f} mL" if V is not None else f"V fail ({info.get('reason','')})")
            if "a_mm" in info: txt += f"  {info['a_mm']:.0f}x{info['b_mm']:.0f}x{info['c_mm']:.0f} mm"
            txt += f"  {ms:.0f} ms"
            dbg = draw_debug(roi, hr["mask"], info, txt); info.pop("ellipse", None)
            return {"job": {k: v for k, v in job.items() if k != "roi"}, "food": hr["name"], "prob": hr["prob"], "tier": hr["tier"],
                    "V": V, "info": info, "bbox": hr["bbox"], "debug": dbg, "ms": ms, "txt": txt}
    crop, cx0, cy0 = tight_crop(roi, mouth, fn)
    mouth_c = (mouth[0] - cx0, mouth[1] - cy0) if mouth is not None else None
    # 1) CLIP: 넓은 ROI + 좁은 크롭 중 음식 확률 높은 쪽
    name, prob, is_food, src = "없음", 0.0, False, "wide"
    if clf is not None:
        H, W = roi.shape[:2]
        cands = [("wide", roi), ("left", roi[:, :int(W * 0.6)]), ("right", roi[:, int(W * 0.4):])]   # 음식을 든 손이 어느 쪽이든 잡히게
        if crop is not roi: cands.append(("tight", crop))
        res = [(s,) + _clip_pick(clf, im, FOOD_TABLE) for s, im in cands if im.size]
        info_clip = {s: (n, round(p, 2), f) for s, n, p, f in res}
        foods = [r for r in res if r[3]]
        if foods: src, name, prob, is_food = max(foods, key=lambda r: r[2])
        else: src, name, prob, is_food = max(res, key=lambda r: r[2])
    food = name if is_food else "없음"
    tier, _, _, shape = FOOD_TABLE.get(food, (0, 0, "", "flat")); prompt = SEG_PROMPT.get(food, "food")
    V, mask, info, bbox, dbg_img, dbg_mask = None, None, {"reason": "skip"}, None, roi, None
    # 2) CLIPSeg: 좁은 크롭 → 넓은 ROI (CLIP 확률이 SEG_MIN 이상일 때만)
    if is_food and prob < SEG_MIN: name, food, is_food, tier = "없음", "없음", False, 0; info["clip_food"] = (name, prob)
    if vol is not None and is_food:
        for s, im, mxy, ox, oy in [("tight", crop, mouth_c, cx0, cy0), ("wide", roi, mouth, 0, 0)]:
            V_, mask_, info_ = vol.estimate(im, prompt, job.get("mm_per_px"), shape, mxy, None, job.get("max_size_px"))
            if mask_ is not None and mask_.any():
                x, y, w, h = cv2.boundingRect(mask_.astype(np.uint8)); bbox = (int(x) + ox, int(y) + oy, int(w), int(h))
                V, mask, info, dbg_img, dbg_mask = V_, mask_, info_, im, mask_; info["seg_src"] = s
                if mouth is not None: info["mouth_xy"] = mxy
                break
            V, info = V_, info_
        if bbox is None:                                              # 마스크 없음
            info["clip_food"] = (food, prob)
            if prob < NO_MASK_ACCEPT: name, food, is_food, tier = "없음", "없음", False, 0
    info = dict(info); info.setdefault("mouth_xy", mouth_c if dbg_img is crop else mouth); info["clip_src"] = src
    if clf is not None: info["clip_all"] = info_clip
    ms = (time.perf_counter() - t0) * 1000
    txt = f"t={job.get('t', 0):.1f}s {food} {prob*100:.0f}% ({src})\n" + (f"V={V:.1f} mL" if V is not None else f"V fail ({info.get('reason','')})")
    if "a_mm" in info: txt += f"  {info['a_mm']:.0f}x{info['b_mm']:.0f}x{info['c_mm']:.0f} mm" + (" bitten" if info.get("bitten") else "")
    txt += f"  {ms:.0f} ms"
    dbg = draw_debug(dbg_img, dbg_mask, info, txt)
    info.pop("ellipse", None)
    return {"job": {k: v for k, v in job.items() if k != "roi"}, "food": name if is_food else None, "prob": prob, "tier": tier if is_food else 0,
            "V": V, "info": info, "bbox": bbox, "debug": dbg, "ms": ms, "txt": txt}


def worker_main(in_q, out_q, use_clip=True, use_vol=True, n_threads=0):
    try: sys.stdout.reconfigure(encoding="utf-8")
    except Exception: pass
    import torch
    # spawn 된 자식은 __main__(rt_chew) 을 다시 import 하며 torch.set_num_threads(1) 을 물려받는다 → 반드시 여기서 다시 지정 (1스레드면 CLIPSeg 16 s)
    torch.set_num_threads(n_threads or min(16, os.cpu_count() or 4)); print(f"[food] worker torch threads {torch.get_num_threads()}")
    from food_planner import FoodClassifier, FOOD_TABLE, SEG_PROMPT
    from volume_est import VolumeEstimator, draw_debug
    hands = HandFoodFinder(); print(f"[food] hand finder {'on' if hands.available else 'OFF'}")
    clf = FoodClassifier() if use_clip else None
    if clf is not None and not clf.available: clf = None
    vol = VolumeEstimator() if use_vol else None
    if vol is not None and not vol.available: vol = None
    out_q.put({"ready": True, "clip": clf is not None, "vol": vol is not None})
    while True:
        job = in_q.get()
        if job is None: break
        try:
            out_q.put(analyze(job, clf, vol, FOOD_TABLE, SEG_PROMPT, draw_debug, hands))
        except Exception:
            import traceback; out_q.put({"job": {k: v for k, v in job.items() if k != "roi"}, "error": traceback.format_exc()[-300:]})
