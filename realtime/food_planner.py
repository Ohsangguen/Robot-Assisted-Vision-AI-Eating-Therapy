# ============================================================
# food_planner.py — 음식 종류·부피 → 목표 저작 일(work) → 저작력·진폭으로 실시간 갱신되는 목표 저작 수
#   - 종류: 투입 직전 프레임의 입 주변 ROI 를 CLIP 제로샷 분류 (실패 시 키 1~5 로 경도 수동)
#   - 부피: volume_est.py 가 같은 프레임에서 CLIPSeg 분할 + 홍채 스케일로 측정 (실패 시에만 아래 기본값)
#   - 목표: 이번 입에 필요한 "정규화 저작 일" W_target = base(경도) × (V / V_REF)^beta
#           저작 i 의 기여 w_i = (F_i / F_nom)^alpha × (δ_i / δ_nom)^alpha   (F: F̂ 피크, δ: 폐구 진폭)
#           남은 횟수 = (W_target − Σw) / mean(최근 5회 w)  → 저작할 때마다 목표 횟수가 움직인다
#     근거: 볼러스 연화 H_eff = H·e^{−λn}. 같은 정도로 부수려면 누적 일 Σ F·δ 가 같아야 하므로
#           약하게·얕게 씹으면 횟수가 늘고, 세게·깊게 씹으면 준다. 지수 alpha 는 보수적으로 0.5.
#   - F_nom / δ_nom: 본인 기준(지금까지 저작 8회 이상이면 그 중앙값) → 모델 절대 스케일(±30%)과 무관해진다.
#           그 전에는 실제 영상(죽·대창) 중앙값 35 N / 5 mm 를 임시로 쓴다.
# ============================================================
import numpy as np, threading, time

V_REF_ML = 12.0     # 기준 부피: 일반 밥숟가락 1술 (base 횟수가 정의된 부피)
F_NOM_N, D_NOM_MM = 35.0, 5.0     # 본인 기준이 생기기 전 임시 정규화 상수 (실제 영상 중앙값)
SPOON_ML = V_REF_ML               # 부피 측정 실패 시 숟가락 음식 기본값

# 음식 → (경도 등급, V_REF 당 기준 저작 수, CLIP 프롬프트, 형상)   형상: round 둥근 알 / flat 납작한 조각 / spoon 숟가락 위
#   등급 1 매우 부드러움 8회 / 2 부드러움 15회 / 3 보통 20회 / 4 질김 30회 / 5 단단함 35회  ← 문헌 15~30회/입 권장 범위를 경도로 펼친 초기값
FOOD_TABLE = {
    "죽":     (1, 8,  "a spoonful of rice porridge (juk)", "spoon"),
    "두부":   (1, 8,  "a white cube of tofu on a spoon", "flat"),
    "요거트": (1, 6,  "a spoonful of yogurt", "spoon"),
    "밥":     (2, 15, "a spoonful of cooked white rice", "spoon"),
    "계란":   (2, 12, "a piece of cooked egg", "flat"),
    "바나나": (2, 10, "a piece of banana", "round"),
    "빵":     (2, 15, "a piece of bread", "flat"),
    "김치":   (3, 20, "a piece of kimchi", "flat"),
    "나물":   (3, 20, "seasoned vegetables namul", "spoon"),
    "생선":   (3, 18, "a piece of cooked fish", "flat"),
    "면":     (3, 18, "noodles on chopsticks", "spoon"),
    "고기":   (4, 30, "a piece of grilled meat", "flat"),
    "대창":   (4, 30, "grilled beef intestine daechang", "flat"),
    "오징어": (4, 32, "a piece of squid", "flat"),
    "견과":   (5, 35, "nuts", "round"),
    "당근":   (5, 35, "a piece of raw carrot", "flat"),
    "빈 숟가락": (0, 0, "an empty spoon", "spoon"),
    "없음":   (0, 0, "a person's face with nothing in the mouth", "flat"),
    "얼굴":   (0, 0, "a close-up of a man's chin, neck and shirt", "flat"),
    "옷":     (0, 0, "a dark shirt with buttons", "flat"),
    "빈손":   (0, 0, "empty hands with no food", "flat"),
    "말하기": (0, 0, "a person talking or laughing", "flat"),
    "입벌림": (0, 0, "an open mouth showing teeth and tongue", "flat"),
    "하품":   (0, 0, "a person yawning", "flat"),
    "입술":   (0, 0, "a close-up of lips and chin", "flat"),
    "스웨터": (0, 0, "a person wearing a turtleneck sweater", "flat"),
    "샤인머스켓": (2, 12, "a green shine muscat grape held by fingers", "round"),
    "포도":   (2, 12, "a purple grape held by fingers", "round"),
    "딸기":   (1, 8,  "a strawberry held by fingers", "round"),
    "귤":     (2, 10, "a tangerine segment held by fingers", "flat"),
    "사과":   (4, 25, "a slice of apple", "flat"),
    "떡":     (4, 30, "a piece of chewy rice cake tteok", "flat"),
    "과자":   (3, 15, "a cookie or cracker", "flat"),
    "치킨":   (4, 25, "a piece of fried chicken held by fingers", "flat"),
    "아몬드": (5, 35, "a single almond nut held by fingers", "flat"),
}
# CLIPSeg 분할용 짧은 명사 (CLIPSeg 는 긴 문장 프롬프트에서 확률이 무너짐: "grape" 0.96 vs "a photo of a purple grape held by fingers" 0.005)
SEG_PROMPT = {"죽": "porridge", "두부": "tofu", "요거트": "yogurt", "밥": "rice", "계란": "egg", "바나나": "banana", "빵": "bread",
              "김치": "kimchi", "나물": "vegetables", "생선": "fish", "면": "noodles", "고기": "meat", "대창": "grilled intestine",
              "오징어": "squid", "당근": "carrot", "빈 숟가락": "spoon", "없음": "food", "얼굴": "food", "옷": "food", "빈손": "food", "말하기": "food", "샤인머스켓": "green grape", "포도": "grape",
              "딸기": "strawberry", "귤": "tangerine", "사과": "apple", "떡": "rice cake", "과자": "cookie", "치킨": ["fried chicken", "chicken"], "아몬드": ["almond", "nut"], "견과": ["nut", "nuts"]}
# 부피 측정이 실패했을 때만 쓰는 예비값 [mL] (손으로 먹는 것은 한 알/한 조각)
PORTION_ML = {"샤인머스켓": 10.0, "포도": 6.0, "딸기": 15.0, "귤": 8.0, "사과": 12.0, "떡": 15.0, "과자": 8.0, "치킨": 20.0, "아몬드": 1.2}
TIER_DEFAULT = {1: 8, 2: 15, 3: 20, 4: 30, 5: 35}
TIER_NAME = {0: "없음", 1: "매우 부드러움", 2: "부드러움", 3: "보통", 4: "질김", 5: "단단함"}


def _feat(x):
    """transformers 신버전은 get_*_features 가 ModelOutput 을 돌려준다 → 정규화 텐서로 통일"""
    if hasattr(x, "pooler_output"): x = x.pooler_output
    elif not hasattr(x, "norm"): x = x[0]
    return x / x.norm(dim=-1, keepdim=True)


class FoodClassifier:
    """CLIP 제로샷. 로드 실패 시 available=False → 수동 모드."""
    def __init__(self, model_id="openai/clip-vit-base-patch32"):
        self.available = False; self.lock = threading.Lock(); self.result = None
        try:
            from transformers import CLIPModel, CLIPProcessor
            import torch
            self.torch = torch
            self.model = CLIPModel.from_pretrained(model_id).eval(); self.proc = CLIPProcessor.from_pretrained(model_id)
            self.names = list(FOOD_TABLE.keys())
            texts = [f"a photo of {FOOD_TABLE[n][2]}" + ("" if FOOD_TABLE[n][0] == 0 else " near a person's mouth") for n in self.names]
            with torch.no_grad():
                self.text_emb = _feat(self.model.get_text_features(**self.proc(text=texts, return_tensors="pt", padding=True)))
            self.available = True
        except Exception as e:
            print("[food] CLIP 사용 불가 → 수동 모드 (키 1~5 로 경도 입력):", str(e)[:80])

    def probs(self, roi_rgb):
        from PIL import Image
        with self.torch.no_grad():
            e = _feat(self.model.get_image_features(**self.proc(images=Image.fromarray(roi_rgb), return_tensors="pt")))
            return (100 * e @ self.text_emb.T).softmax(-1)[0].numpy()

    def classify(self, roi_rgb):
        """동기: (이름, 확률)"""
        p = self.probs(roi_rgb); k = int(p.argmax())
        return self.names[k], float(p[k])

    def classify_async(self, roi_rgb):
        if not self.available: return
        threading.Thread(target=self._run, args=(roi_rgb,), daemon=True).start()

    def _run(self, roi_rgb):
        n, p = self.classify(roi_rgb)
        with self.lock: self.result = (n, p, time.time())

    def pop(self):
        with self.lock:
            r = self.result; self.result = None
        return r


class ChewPlanner:
    """한 입마다 목표 저작 일을 정하고, 저작마다 힘·진폭으로 남은 횟수를 갱신."""
    def __init__(self, spoon_ml=SPOON_ML, alpha=0.5, beta=0.5, min_person_chews=8):
        self.spoon_ml = spoon_ml; self.alpha = alpha; self.beta = beta; self.min_person = min_person_chews
        self.food = "없음"; self.tier = 0; self.base = 0; self.shape = "flat"; self.prob = 0.0
        self.volume = None; self.volume_src = "기본값"; self.vol_info = {}
        self.work = 0.0; self.w_recent = []; self.chews = 0
        self.all_F = []; self.all_d = []                       # 본인 기준 (전체 저작)
        self.F_nom, self.d_nom = F_NOM_N, D_NOM_MM; self.person_ready = False
        self.needed = self.base; self.history = []            # (bite, food, V, src, needed_final, chews, work, ok)
        self.last_food = None                                 # 마지막으로 확인된 실제 음식 (없음 판정 후 복귀용)

    # ---- 입 시작/종료 ----
    def new_bite(self):
        self.volume = None; self.volume_src = "측정 중"; self.vol_info = {}
        self.work = 0.0; self.w_recent = []; self.chews = 0
        self._recompute()

    def close_bite(self, bite_idx):
        ok = (self.chews >= self.needed) if self.tier > 0 else ""
        self.history.append((bite_idx, self.food, round(self.volume_eff(), 1), self.volume_src, self.needed, self.chews, round(self.work, 2), ok))
        return ok

    # ---- 입력 ----
    def set_food(self, name=None, tier=None, prob=0.0):
        if name in FOOD_TABLE:
            self.food = name; self.tier, self.base, _, self.shape = FOOD_TABLE[name]; self.prob = prob
            if self.tier > 0: self.last_food = name
        elif tier in TIER_DEFAULT:
            self.tier = tier; self.base = TIER_DEFAULT[tier]; self.food = TIER_NAME[tier]; self.prob = 1.0
        self._recompute()

    def set_volume(self, V, src="측정", info=None):
        self.volume = V; self.volume_src = src if V is not None else "기본값"; self.vol_info = info or {}
        self._recompute()

    def add_chew(self, F_peak, delta_mm):
        self.all_F.append(F_peak); self.all_d.append(delta_mm)
        if self.tier == 0 and self.chews + 1 >= 5: self.volume_src = "미확인"   # 음식은 안 보였는데 씹고 있음 → 표시만 (목표는 키 1~5 로 지정해야 생김)
        if len(self.all_F) >= self.min_person:                # 본인 기준으로 전환 → 모델 절대 스케일 무관
            self.F_nom = float(np.median(self.all_F)); self.d_nom = float(np.median(self.all_d)); self.person_ready = True
        w = (max(F_peak, 1e-3) / self.F_nom) ** self.alpha * (max(delta_mm, 0.5) / self.d_nom) ** self.alpha
        self.work += w; self.w_recent.append(w); self.chews += 1
        self._recompute()

    # ---- 계산 ----
    def volume_eff(self):
        if self.volume is not None: return self.volume
        return PORTION_ML.get(self.food, self.spoon_ml)

    def target_work(self):
        return self.base * (self.volume_eff() / V_REF_ML) ** self.beta

    def _recompute(self):
        W = self.target_work()
        if self.tier == 0: self.needed = 0; return
        if self.w_recent:
            w_bar = float(np.mean(self.w_recent[-5:]))
            self.needed = self.chews + int(np.ceil(max(W - self.work, 0.0) / max(w_bar, 1e-3)))
        else:
            self.needed = int(round(W))                       # 아직 안 씹음: w=1 가정
        if self.tier == 0: self.needed = 0

    def factor(self):
        """표시용: 힘·진폭 보정 배율 = 현재 목표 / 보정 없는 목표"""
        W = self.target_work()
        return self.needed / W if W > 0 else 1.0

    # ---- 표시 ----
    def status(self):
        if self.tier == 0: return "음식 없음" + ("  (씹는 중인데 음식이 안 보임 → 키 1~5 로 지정)" if self.volume_src == "미확인" else "  (음식이 보이면 자동 인식, 또는 키 1~5)")
        s = f"{self.food}({TIER_NAME[self.tier]}) {self.volume_eff():.0f}mL[{self.volume_src}] → 목표 {self.needed}회" + ("  (음식 미확인: 키 1~5)" if self.volume_src == "미확인" else "")
        if self.w_recent: s += f" (일 {self.work:.1f}/{self.target_work():.1f}, 보정 ×{self.factor():.2f})"
        return s

    def advice(self):
        if self.tier == 0: return ""
        if self.chews < self.needed: return f"{self.chews}/{self.needed}  더 씹어요"
        return f"{self.chews}/{self.needed}  삼켜도 돼요"
