# ============================================================
# [셀 13] 실제 영상 연결 v0.3: 랜드마크 전체 저장 → θ(t), s(t) → 추론 → 정답 없는 미세조정
#   s(t) = 교근(masseter) 위 피부점(좌 132·58·172, 우 361·288·397)의 정중선(이마 10 → 코끝 1)으로부터의
#          측방 거리, 좌우 평균, 이마–코 거리로 정규화 → mm 환산 → 하위 5% 분위 기준선 제거
# ============================================================
import numpy as np, torch, torch.nn as nn

FOREHEAD, NOSE, CHIN = 10, 1, 152
MASSETER_L, MASSETER_R = [132, 58, 172], [361, 288, 397]

def extract_landmarks(path, model_path="face_landmarker.task", rot=None, log_every=600):
    """영상 → (N, 478, 3) float16 랜드마크(픽셀 x, y, 상대 z), good(N,), fps. MediaPipe Tasks API(VIDEO)."""
    import cv2, time, mediapipe as mp
    from mediapipe.tasks import python as mp_python
    from mediapipe.tasks.python import vision as mp_vision
    opts = mp_vision.FaceLandmarkerOptions(base_options=mp_python.BaseOptions(model_asset_path=model_path),
                                           running_mode=mp_vision.RunningMode.VIDEO, num_faces=1)
    cap = cv2.VideoCapture(path); fps = cap.get(cv2.CAP_PROP_FPS); n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    LM = np.full((n, 478, 3), np.nan, np.float32); good = np.zeros(n, bool); i = 0; t0 = time.time()
    with mp_vision.FaceLandmarker.create_from_options(opts) as lm_model:
        while True:
            ok, fr = cap.read()
            if not ok or i >= n: break
            if rot is not None: fr = cv2.rotate(fr, rot)
            h, w = fr.shape[:2]
            img = mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(fr, cv2.COLOR_BGR2RGB))
            res = lm_model.detect_for_video(img, int(i / fps * 1000))
            if res.face_landmarks:
                lm = res.face_landmarks[0]
                LM[i, :, 0] = [p.x * w for p in lm]; LM[i, :, 1] = [p.y * h for p in lm]; LM[i, :, 2] = [p.z * w for p in lm]
                good[i] = True
            i += 1
            if i % log_every == 0:
                el = time.time() - t0; print(f"  {i}/{n}  {el:.0f}s, 남은 {el/i*(n-i)/60:.1f}분", end="\r")
    cap.release(); print(f"\n검출 실패 {(~good).sum()}/{n} ({(~good).mean()*100:.0f}%)")
    return LM.astype(np.float16), good, fps

def _interp_nan(v):
    idx = np.arange(len(v)); ok = np.isfinite(v)
    return np.interp(idx, idx[ok], v[ok]) if ok.any() else np.zeros_like(v)

def signals_from_landmarks(LM, forehead_nose_mm=55.0, L_incisor_mm=100.0):
    """랜드마크 → θ[rad], s[mm], face_px. 둘 다 기준선(θ 하위 2%, s 하위 5%) 제거."""
    LM = LM.astype(np.float32)
    P = lambda k: LM[:, k, :2]
    face_px = np.linalg.norm(P(FOREHEAD) - P(NOSE), axis=1)
    # θ: (코–턱끝)/(이마–코)
    ratio = np.linalg.norm(P(CHIN) - P(NOSE), axis=1) / face_px
    ratio = _interp_nan(ratio)
    theta = (ratio - np.percentile(ratio, 2)) * forehead_nose_mm / L_incisor_mm
    # s: 정중선(이마→코) 단위벡터 d, 점 Q 의 측방 거리 = |cross(d, Q − P_forehead)|
    d = P(NOSE) - P(FOREHEAD); d = d / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-6)
    def lateral(k):
        q = P(k) - P(FOREHEAD)
        return np.abs(d[:, 0] * q[:, 1] - d[:, 1] * q[:, 0])
    sl = np.mean([lateral(k) for k in MASSETER_L], 0); sr = np.mean([lateral(k) for k in MASSETER_R], 0)
    s_ratio = _interp_nan((sl + sr) / 2.0 / face_px)
    s = (s_ratio - np.percentile(s_ratio, 5)) * forehead_nose_mm
    # 보조 후보: 교근 점의 z(카메라 쪽 돌출, 코끝 기준) — 랜드마크 z 는 정성적이므로 참고용
    z_rel = _interp_nan(np.mean([LM[:, k, 2] for k in MASSETER_L + MASSETER_R], 0) - LM[:, NOSE, 2]) / face_px * forehead_nose_mm
    return theta.astype(np.float32), s.astype(np.float32), (z_rel - np.percentile(z_rel, 5)).astype(np.float32), face_px

def resample_to_60fps(x, fps):
    t_src = np.arange(len(x)) / fps; t_dst = np.arange(0, t_src[-1], 1/60)
    return np.interp(t_dst, t_src, x).astype(np.float32)

def infer_on_real(model, theta60, s60, device="cpu", food_on=None, use_s=True):
    """θ, s (60 fps, 한 시행) → F̂[N], â_c, â_o, û_c, ẑ"""
    from pinn_train import build_features, F_SCALE
    fo = None if food_on is None else food_on[None, :]
    x, th, dth, ddth, s, n = build_features(theta60[None, :], s60[None, :], fo, use_s=use_s)
    model.eval()
    with torch.no_grad():
        F_hat, ac, ao, uc, z, _ = model(torch.tensor(x, device=device))
    return (F_hat[0].cpu().numpy() * F_SCALE, ac[0].cpu().numpy(), ao[0].cpu().numpy(), uc[0].cpu().numpy(),
            z[0].cpu().numpy(), (th[0], dth[0], ddth[0], s[0], n[0]))

def finetune_on_real(model, trials, steps=300, lr=1e-4, device="cpu", w_obs=1.0, w_act=0.3, w_phase=1.0, w_const=0.3):
    """정답 없는 실제 시행으로 R_dyn + R_obs + R_act + 위상(+ 음식 클래스가 있으면 물성) 손실만으로 미세조정.
       trials: [{"theta60":…, "s60":…, "food_on":…(선택), "H":…(선택, 알 때만), "h":…, "lam":0.08}, …]"""
    from pinn_train import build_features, dyn_residual, obs_residual, act_residual, F_SCALE
    model.train()
    params = list(model.head_F.parameters()) + list(model.head_a.parameters()) + list(model.head_z.parameters())
    opt = torch.optim.Adam(params, lr=lr)
    T = lambda v: torch.tensor(v, device=device, dtype=torch.float32)
    feats = []
    for tr in trials:
        fo = tr.get("food_on"); fo = None if fo is None else fo[None, :]
        x, th, dth, ddth, s, n = build_features(tr["theta60"][None, :], tr["s60"][None, :], fo)
        feats.append((T(x), T(th), T(dth), T(ddth), T(s), T(n), T(np.ones_like(th) if fo is None else fo), tr))
    hub = lambda R: nn.functional.smooth_l1_loss(R, torch.zeros_like(R))
    for st in range(steps):
        tot = 0
        for x, th, dth, ddth, s, n, fo, tr in feats:
            F_hat, ac, ao, uc, z, _ = model(x); F = F_hat * F_SCALE
            L = hub(dyn_residual(th, dth, ddth, ac, ao, F, z)) + w_obs * hub(obs_residual(s, th, ac, z)) + w_act * hub(act_residual(ac, uc))
            free = (fo == 0).float()
            L = L + w_phase * ((F_hat * free) ** 2).sum() / (free.sum() + 1) + 0.1 * (ac * ao).mean()
            if "H" in tr:                                                   # 음식 클래스를 알 때만 물성 손실
                delta = tr["h"] - z[:, 3:4] * th
                contact = ((delta > 0) & (fo > 0)).float()
                F_model = torch.clamp(tr["H"] * torch.exp(-tr.get("lam", 0.08) * n) * delta, min=0)
                L = L + w_const * (nn.functional.smooth_l1_loss(F / F_SCALE, F_model / F_SCALE, reduction="none") * contact).sum() / (contact.sum() + 1)
            opt.zero_grad(); L.backward(); opt.step(); tot += L.item()
        if st % 50 == 0: print(f"step {st}: loss {tot/len(feats):.4f}")
    model.eval(); return model
