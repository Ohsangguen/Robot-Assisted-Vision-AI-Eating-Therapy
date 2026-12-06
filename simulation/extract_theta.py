# ============================================================
# extract_theta.py — 먹는 영상 → MediaPipe 얼굴 랜드마크 → 턱 벌림 θ(t) [rad, 60 fps] 저장
#   python extract_theta.py meal.mp4 --out ../data/meal_theta60.npy [--rot cw]
#   θ = (코끝–턱끝)/(이마–코끝) 비율 − 하위 2% 기준선, × 55 mm / 100 mm (×100 = 앞니 벌림 mm)
#   face_landmarker.task 가 필요하다 (../realtime/download_models.py)
# ============================================================
import argparse, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import real_video as rv

ap = argparse.ArgumentParser()
ap.add_argument("video"); ap.add_argument("--out", default=None)
ap.add_argument("--task", default=os.path.join(HERE, "..", "realtime", "face_landmarker.task"))
ap.add_argument("--rot", choices=["cw", "ccw", "180"], default=None)
a = ap.parse_args()
import cv2
rot = {"cw": cv2.ROTATE_90_CLOCKWISE, "ccw": cv2.ROTATE_90_COUNTERCLOCKWISE, "180": cv2.ROTATE_180}.get(a.rot)
LM, good, fps = rv.extract_landmarks(a.video, model_path=a.task, rot=rot)
theta, s, z_rel, face_px = rv.signals_from_landmarks(LM)
th60 = rv.resample_to_60fps(theta, fps)
out = a.out or os.path.splitext(a.video)[0] + "_theta60.npy"
np.save(out, th60); print(f"저장: {out}  ({len(th60)/60:.0f} s, 검출 성공 {good.mean()*100:.0f}%)")
