# chewpinn_rt — v0.5 실시간 저작 모니터

폰/웹캠 영상 → MediaPipe 랜드마크 → 벌림각 θ(t) → 0.5 s 마다 11 s 창으로 v0.4 PINN 추론(θ만)
→ 한 입 단위 저작 카운트 + 총 교합력 F̂ 파형 + 피드백 → 화면 오버레이 + CSV 로그.

## 1. 설치 (Windows, Python 3.10~3.12)
```
pip install mediapipe opencv-python torch scipy numpy transformers pillow
# transformers 는 음식 분류(CLIP) 용. 첫 실행 때 openai/clip-vit-base-patch32 (~600 MB) 를 내려받는다. 안 되면 --nofood
```
`face_landmarker.task` 가 이 폴더에 없으면 다운로드:
https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task

## 2. 실행
```
python rt_chew.py --model model_v04.pt                          # 웹캠 (q 로 종료)
python rt_chew.py --model model_v04.pt --video "먹는 모습.mp4"   # 영상 파일을 실시간 속도로
python rt_chew.py --model model_v04.pt --video x.mp4 --fast --nogui   # 최대 속도, 로그만
python rt_chew.py --model model_v04.pt --theta porridge_theta60.npy --nogui   # θ 재생(검증)
```
옵션: `--rot` 세로 영상 회전, `--spoon_ml 10` 숟가락 부피, `--log rt_log.csv` 로그 파일.

## 3. 화면
- 위: 카메라 + 점(코끝·턱끝·이마) + `bite N chews K` + 최근 저작 힘 + 피드백 + 추론 시간
- 아래: 최근 11 s opening(회색, 0~45 mm)과 F̂(빨강, 0~150 N)

## 4. 로그
- `rt_log.csv`: t, opening_mm, F_hat_N, bite, chews_in_bite, total_chews (60 fps)
- `rt_log_chews.csv`: 저작마다 t_trough, F_peak_N

## 5. 동작 원리와 기준
| 항목 | 값 | 이유 |
|---|---|---|
| 창 / 갱신 / 지연 | 11 s / 0.5 s / 0.25 s | 학습 시행 길이와 동일, 창 끝은 미분 필터 경계라 0.25 s 뒤에 확정 |
| 기준선 | 창별 하위 2% | 학습 전처리와 동일 (머리 자세 표류 제거) |
| 투입 | 25 mm 상승 교차, 간격 ≥ 1.5 s | 실제 영상 투입 26~47 mm |
| 저작 | 극소(닫힘→열림), 돌출 ≥ 2 mm, 불응 0.3 s, 투입 스윙 제외 | 실제 진폭 p10 3.7 mm, 주기 p10 0.37 s |
| 저작 힘 | 극소 ±0.15 s 안 F̂ 최대 | 폐구 위상에 피크 |
| 추론 비용 | CPU 30~50 ms / 0.5 s | 실시간 여유 10배 |

검증 기준(θ 재생 vs 오프라인 셀 19, 같은 모델):
1. 저작 카운트 일치 ≥ 95% → 죽 99%, 대창 98%
2. F̂ 파형 Spearman ≥ 0.9 → 죽 0.88, 대창 0.87 (남은 차이는 오프라인 창 경계 정렬 효과)
3. 저작 피크 20~70 N → 죽 32.9 N (IQR 27~39), 대창 30.8 N
4. 처리 지연 < 1 s → 0.5 + 0.25 s

## 6. 음식 종류·양 → 목표 저작 수 → 저작력 보정 (food_planner.py)
- **양**: 일반 밥숟가락 1술 = **12 mL** (가상값, 한식 밥숟가락 10~15 mL 중앙). 투입(25 mm 벌림)마다 1술로 센다. `--spoon_ml` 로 변경.
- **종류**: 투입 순간 입 주변 ROI 를 CLIP 제로샷으로 17종 한식 분류 → 경도 등급 1~5. CLIP 이 없거나 틀리면 키 **1~5** 로 등급을 직접 누른다.
- **목표 저작 수**: 등급별 기준(매우 부드러움 8 / 부드러움 15 / 보통 20 / 질김 30 / 단단함 35회, 12 mL 기준) × (양/12 mL)^0.5
- **실시간 보정**: 이번 입의 저작 힘 중앙값 F_bite 가 본인 기준 F_ref(이전 입들의 중앙값, 2입부터) 보다 약하면 목표를 늘리고 세면 줄인다.
  needed = base × (V/12)^0.5 × clip((F_ref/F_bite)^0.5, 0.6, 1.6).
  근거: 볼러스 연화 H_eff = H·e^(−λn) — 같은 정도로 부수려면 누적 일 Σ F·δ 가 같아야 하므로 힘이 약할수록 횟수가 더 필요.
  F_ref 가 본인 값이므로 모델의 절대 스케일(±30%)에 영향을 받지 않는다.
- **판정**: 다음 투입 시점에 이번 입 저작 수 ≥ 목표면 ok. `rt_log_bites.csv` 에 입별 (음식, 양, 목표, 실제, ok) 기록.
- 화면 2줄째: `밥(부드러움) 12mL → 목표 15회 (힘 보정 ×0.87) [CLIP 확률]  F_ref 35 N`
