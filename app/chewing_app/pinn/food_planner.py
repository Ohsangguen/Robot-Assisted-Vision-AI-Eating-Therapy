# ============================================================
# food_planner.py — 음식 종류·양 → 목표 저작 수, 저작력 기반 실시간 보정
#   - 음식 종류: 투입 순간 입 주변 ROI 를 CLIP 제로샷으로 분류 (transformers 없으면 수동 키 1~5)
#   - 양: 일반 밥숟가락 1술 = 12 mL (가상값; 한식 밥숟가락 10~15 mL 의 중앙값)
#   - 목표 저작 수: 음식 경도 등급별 기준 횟수 × 양 보정
#   - 실시간 보정: 이번 입의 저작 힘이 본인 기준(이전 입들의 중앙값)보다 약하면 목표를 늘리고, 세면 줄인다
#       needed = base × (V/12)^0.5 × clip((F_ref / F_bite)^0.5, 0.6, 1.6)
#     근거: 음식 연화 H_eff = H·e^{−λn} 에서 볼러스가 같은 정도로 부서지려면 누적 일 Σ F·δ 가 같아야 하고,
#           일은 힘 × 횟수에 비례하므로 힘이 절반이면 횟수는 √2~2배. 보수적으로 지수 0.5.
# ============================================================
import numpy as np, threading, time

SPOON_ML = 12.0     # 일반 밥숟가락 1술 (가상값)

# 음식 → (경도 등급, 12 mL 당 기준 저작 수, CLIP 프롬프트)
#   등급 1 매우 부드러움(죽·두부·요거트) 8회 / 2 부드러움(밥·계란·바나나·빵) 15회 / 3 보통(김치·나물·생선·면) 20회
#   4 질김(고기·대창·오징어) 30회 / 5 단단함(견과·당근·마른오징어) 35회   ← 문헌 15~30회/입 권장 범위를 경도로 펼친 값
FOOD_TABLE = {
    "죽":     (1, 8,  "a spoonful of rice porridge (juk)"),
    "두부":   (1, 8,  "a piece of soft tofu"),
    "요거트": (1, 6,  "a spoonful of yogurt"),
    "밥":     (2, 15, "a spoonful of cooked white rice"),
    "계란":   (2, 12, "a piece of cooked egg"),
    "바나나": (2, 10, "a piece of banana"),
    "빵":     (2, 15, "a piece of bread"),
    "김치":   (3, 20, "a piece of kimchi"),
    "나물":   (3, 20, "seasoned vegetables namul"),
    "생선":   (3, 18, "a piece of cooked fish"),
    "면":     (3, 18, "noodles on chopsticks"),
    "고기":   (4, 30, "a piece of grilled meat"),
    "대창":   (4, 30, "grilled beef intestine daechang"),
    "오징어": (4, 32, "a piece of squid"),
    "견과":   (5, 35, "nuts"),
    "당근":   (5, 35, "a piece of raw carrot"),
    "빈 숟가락": (0, 0, "an empty spoon"),
    # 과일·간식 (손으로 먹는 것 — 투입 1회 = 한 알/한 조각, 부피는 PORTION_ML)
    "샤인머스켓": (2, 12, "a green shine muscat grape held by fingers"),
    "포도":   (2, 12, "a purple grape held by fingers"),
    "딸기":   (1, 8,  "a strawberry held by fingers"),
    "귤":     (2, 10, "a tangerine segment held by fingers"),
    "사과":   (4, 25, "a slice of apple"),
    "떡":     (4, 30, "a piece of chewy rice cake tteok"),
    "과자":   (3, 15, "a cookie or cracker"),
}
# 한 입 부피 [mL]: 숟가락 음식은 SPOON_ML, 손으로 먹는 것은 한 알/한 조각 기준 (가상값)
PORTION_ML = {"샤인머스켓": 10.0, "포도": 6.0, "딸기": 15.0, "귤": 8.0, "사과": 12.0, "떡": 15.0, "과자": 8.0}
TIER_DEFAULT = {1: 8, 2: 15, 3: 20, 4: 30, 5: 35}
FOOD_REF = {}            # name -> food_db.json entry (with its literature "ref"), filled by pinn_worker.load_food_db
TIER_NAME = {0: "없음", 1: "매우 부드러움", 2: "부드러움", 3: "보통", 4: "질김", 5: "단단함"}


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
            texts = [f"a photo of {FOOD_TABLE[n][2]} near a person's mouth" for n in self.names]
            with torch.no_grad():
                ti = self.proc(text=texts, return_tensors="pt", padding=True)
                self.text_emb = self.model.get_text_features(**ti)
                if hasattr(self.text_emb, "pooler_output"): self.text_emb = self.text_emb.pooler_output   # transformers >= 5 returns a ModelOutput
                self.text_emb = self.text_emb / self.text_emb.norm(dim=-1, keepdim=True)
            self.available = True
        except Exception as e:
            print("[food] CLIP 사용 불가 → 수동 모드 (키 1~5 로 경도 입력):", str(e)[:80])

    def classify_async(self, roi_rgb):
        if not self.available: return
        threading.Thread(target=self._run, args=(roi_rgb,), daemon=True).start()

    def _run(self, roi_rgb):
        from PIL import Image
        with self.torch.no_grad():
            ii = self.proc(images=Image.fromarray(roi_rgb), return_tensors="pt")
            e = self.model.get_image_features(**ii)
            if hasattr(e, "pooler_output"): e = e.pooler_output                                        # transformers >= 5
            e = e / e.norm(dim=-1, keepdim=True)
            p = (100 * e @ self.text_emb.T).softmax(-1)[0].numpy()
        k = int(p.argmax())
        with self.lock: self.result = (self.names[k], float(p[k]), time.time())

    def pop(self):
        with self.lock:
            r = self.result; self.result = None
        return r


class ChewPlanner:
    """한 입마다 목표 저작 수를 정하고, 저작 힘으로 실시간 보정."""
    def __init__(self, spoon_ml=SPOON_ML, alpha=0.5, clip_lo=0.6, clip_hi=1.6):
        self.spoon_ml = spoon_ml; self.alpha = alpha; self.lo, self.hi = clip_lo, clip_hi
        self.food = "밥"; self.tier = 2; self.base = 15; self.prob = 0.0
        self.volume = spoon_ml; self.bite_forces = []       # 이번 입 저작별 F̂ 피크
        self.hist_bite_median = []                          # 입별 힘 중앙값 (본인 기준선)
        self.F_ref = None; self.needed = self.base; self.factor = 1.0
        self.history = []                                   # (bite, food, volume, needed_final, chews, ok)
        self.profile = None                                 # norm_model.Profile(age, sex) 를 주면 기준 저작량 모형을 쓴다
        self.carry = 0.0                                    # 덜 씹은 채 남아 있다고 보는 앞 입의 양 (이번 목표에 더해짐)
        self.added_bites = 0                                # 씹는 중에 더 넣은 횟수
        self.ref = None                                     # 마지막으로 계산한 기준(2단계) 값과 계수들

    def set_food(self, name=None, tier=None, prob=0.0):
        if name in FOOD_TABLE:
            self.food = name; self.tier, self.base, _ = FOOD_TABLE[name]; self.prob = prob
            if name in PORTION_ML: self.volume = PORTION_ML[name]          # 손으로 먹는 음식은 한 알/한 조각 부피
        elif tier in TIER_DEFAULT:
            self.tier = tier; self.base = TIER_DEFAULT[tier]; self.food = TIER_NAME[tier]; self.prob = 1.0
        self._recompute()

    def new_bite(self, volume_ml=None, still_chewing=False):
        """still_chewing = 앞 입을 씹는 도중에 이 입이 들어왔다(삼킨 뒤가 아니다).
        그러면 입 안에는 '앞 입 중 아직 덜 씹은 몫 + 새로 들어온 양'이 있다. 덜 씹은 몫 = 앞 입의 양 × (1 − 씹은 횟수/목표)로 보고
        새 목표를 그 합친 양으로 다시 계산한다(횟수는 0부터 다시 센다). 합친 양은 한 숟가락의 2배를 넘지 않게 둔다(연달아 넣어도 목표가 끝없이 불어나지 않게).
        이 '덜 씹은 몫' 계산은 가정이다: 씹은 만큼 비례해서 처리됐다고 본다."""
        left = 0.0
        if still_chewing and self.history:
            _, _, v_prev, need_prev, chews_prev, ok_prev = self.history[-1]
            if not ok_prev and need_prev > 0:
                left = float(v_prev) * max(0.0, 1.0 - chews_prev / float(need_prev))
                self.added_bites += 1
        if self.bite_forces: self.hist_bite_median.append(float(np.median(self.bite_forces)))
        if len(self.hist_bite_median) >= 2: self.F_ref = float(np.median(self.hist_bite_median[-8:]))
        self.carry = min(left, 1.0 * self.spoon_ml)
        self.volume_in = self._portion() or volume_ml or self.spoon_ml; self.frozen = False
        self.carry = min(self.carry, self.volume_in)
        self.bite_forces = []; self.volume = min(self.volume_in + self.carry, 2.0 * self.volume_in); self.factor = 1.0
        self._recompute()

    def _portion(self):
        """One mouthful of this food when it is not eaten with the spoon (menu item marked (손) / (젓가락) / (포크)): grams, or None."""
        return ((FOOD_REF.get(self.food) or {}).get('ref') or {}).get('portion_g')

    def reset_portion(self):
        """After the menu's references were put into FOOD_REF: take this food's mouthful size and recompute."""
        self.volume_in = self._portion() or self.spoon_ml; self.volume = self.volume_in; self.carry = 0.0; self._recompute()

    def apply_food(self, name):
        """This mouthful is `name` (decided from where the hand went, food_boxes.BiteFood): its tier, its mouthful size, target recomputed."""
        if name not in FOOD_TABLE:
            return
        self.food = name; self.tier, self.base, _ = FOOD_TABLE[name]; self.prob = 1.0
        self.volume_in = self._portion() or PORTION_ML.get(name) or self.spoon_ml
        self.carry = min(self.carry, self.volume_in); self.volume = min(self.volume_in + self.carry, 2.0 * self.volume_in); self._recompute()

    def drop_carry(self):
        """The previous mouthful was swallowed before this one went in (or the mouth was empty): nothing is left over."""
        if self.carry > 0:
            self.carry = 0.0; self.added_bites = max(0, self.added_bites - 1); self.volume = getattr(self, 'volume_in', self.spoon_ml); self._recompute()

    def freeze(self):
        """The mouthful is over (swallowed, washed down, long pause): jaw movement until the next intake does not move the target."""
        self.frozen = True; self.factor = 1.0; self.carry = 0.0; self.volume = getattr(self, 'volume_in', self.spoon_ml); self._recompute()

    def add_chew(self, F_peak):
        if getattr(self, 'frozen', False):
            return
        self.bite_forces.append(F_peak)
        if self.F_ref and len(self.bite_forces) >= 6:       # six chews before the force moves the target (three let a few jaw movements while talking push it to x1.6)
            F_bite = float(np.median(self.bite_forces[-6:]))
            self.factor = float(np.clip((self.F_ref / max(F_bite, 1e-3)) ** self.alpha, self.lo, self.hi))
        self._recompute()

    def _recompute(self):
        if self.profile is not None and self.base > 0:      # 2단계: 음식·양·나이·성별의 기준값 → 3단계: 실제 저작(힘)으로 조정
            import norm_model as nm
            r = nm.reference_for_food(FOOD_REF.get(self.food), self.volume, self.profile, self.base)      # volume = this mouthful's amount (g)
            self.ref = dict(chews=r.chews, base=r.base, volume_factor=r.volume_factor, age_factor=r.age_factor, sex_factor=r.sex_factor, provisional=r.provisional,
                            basis=r.basis, source=r.source, per_gram=r.per_gram_at, target_d50=r.target_d50, floor=r.floor, grams=float(self.volume), carry_g=round(float(self.carry), 1),
                            added_bites=self.added_bites, notes=list(r.notes) + (['앞 입의 덜 씹은 몫 %.1f g 포함' % self.carry] if self.carry > 0.05 else []))
            # 안전 기준: 힘이 세다고 목표를 기준값 아래로 줄이지 않는다(덜 씹고 삼키는 쪽으로는 조정하지 않음). 약하면 늘린다.
            self.needed = max(1, int(round(r.chews * max(1.0, self.factor))))
            return
        self.needed = int(round(self.base * (self.volume / SPOON_ML) ** 0.5 * self.factor))

    def close_bite(self, bite_idx, chews):
        ok = chews >= self.needed
        self.history.append((bite_idx, self.food, self.volume, self.needed, chews, ok))
        return ok

    def status(self, chews):
        if self.tier == 0: return "빈 숟가락"
        s = f"{self.food}({TIER_NAME[self.tier]}) {self.volume:.0f}mL → 목표 {self.needed}회"
        if self.factor != 1.0: s += f" (힘 보정 ×{self.factor:.2f})"
        return s

    def advice(self, chews):
        if self.tier == 0: return ""
        if chews < self.needed: return f"{chews}/{self.needed}  더 씹어요"
        return f"{chews}/{self.needed}  삼켜도 돼요"
