<div align="center">

# 맞춤형 섭식행동 치료를 위한 로봇 보조 비전 AI 시스템

### Robot-Assisted Vision AI System for Personalized Eating Behavior Therapy

**폰 카메라 하나로 저작 횟수와 씹는 힘을 읽는다 — 물리정보 신경망(PINN) 기반 비부착 저작 안전 관리**

[![RESKO 2026](https://img.shields.io/badge/RESKO-2026-0B4FA8?style=flat-square)](materials/paper/RESKO2026_paper.pdf)
[![Poster](https://img.shields.io/badge/Final_Poster-PDF-1E3A8A?style=flat-square)](materials/poster/SBI_final_poster.jpg)
[![Slides](https://img.shields.io/badge/RESKO_Slides-PDF-1E3A8A?style=flat-square)](materials/presentation/RESKO2026_presentation.pdf)
[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![MediaPipe](https://img.shields.io/badge/MediaPipe-Tasks-0097A7?style=flat-square)](https://ai.google.dev/edge/mediapipe)

오상근 · KAIST 전산학부  ·  지도: 가현욱 교수 · KAIST 융합인재학부

</div>

---

지적장애인에게 식사는 질식 위험이 가장 큰 순간이다. 거주시설 성인의 69.7%가 섭식·연하 문제를 겪고 질식 사망 위험은 일반 인구의 5.3배지만, 충분히 씹었는지는 보호자의 눈으로만 판단한다. 이 연구는 폰 카메라 하나로 저작 횟수와 저작력을 읽는 비부착 시스템을 제안한다. 얼굴 랜드마크로 턱 벌림 θ(t)를 재고 하악 동역학과 Hill 근육 모델을 담은 물리정보 신경망(PINN)이 저작마다의 교합력을 추정한다. 이 값과 음식 경도·한 입 부피로 개인별 목표 저작 횟수를 정하고 화면 캐릭터와 소리로 안내한다. 시뮬레이션 기준 저작별 힘 정확도 83%와 한 입 단위 순위상관 0.90을 얻었고, 실제 식사 영상에서 같은 저작을 다시 추론한 재현성은 0.92–0.97이었다. 저작 횟수는 오프라인 분석과 98–99% 일치했고 1회 추론은 34 ms다.

**논문** 오상근, 가현욱, "맞춤형 섭식행동 치료를 위한 로봇 보조 비전 AI 시스템," 한국재활복지공학회 제20회 정기학술대회 (RESKO 2026). [PDF](materials/paper/RESKO2026_paper.pdf)

## 시스템

| 모듈 | 하는 일 |
|---|---|
| ① 인식 | 얼굴 478점 → 턱 벌림 θ(t). 식사 전 5초 동안 홍채(11.7 mm)로 사람마다 얼굴 길이를 잰다 |
| ② 저작 분석 | 11 s 창을 0.5 s마다 추론 → 저작 횟수 + 저작마다의 힘 F̂ |
| ③ 개인 맞춤 계획 | 음식 경도·한 입 부피·본인 기준 힘으로 목표 저작 횟수 N* |
| ④ 카메라 조준 | 6자유도 팔이 접시 → 숟가락 → 얼굴 순으로 카메라만 움직인다 (음식은 옮기지 않음) |
| ⑤ 피드백 | 씹을 때마다 효과음, 너무 빠르면 "천천히", 목표에 닿으면 "충분히 씹었어요" |
| ⑥ 보호자·기록 | 식사 설정, 실시간 모니터, 한 입 단위 기록 (영상은 저장하지 않음) |

### 물리 모델

$$
I\ddot\theta + c\dot\theta + k(\theta-\theta_0) = -\tau_m + r_m F, \qquad \tau_m = r_c F_c - r_o F_o
$$

카메라가 관측하는 것은 θ 하나뿐이고, 접촉 중에는 F와 폐구근 활성도가 함께 미지수라 이 식만으로는 해가 유일하지 않다. 물리 잔차를 손실에 넣어 해 공간을 제약하고, 정답 힘이 붙은 합성 시행으로 학습한다.

![pipeline](docs/img/pipeline.png)

### 목표 저작 횟수

$$
N^* = N_b \cdot \sqrt{V/V_0} \cdot \mathrm{clip}\left(\sqrt{F_{ref}/F},\ 0.6,\ 1.6\right)
$$

음식 경도가 기본 횟수를 정하고, 한 입이 크거나 약하게 씹을수록 목표가 늘어난다. 기준 힘 F_ref는 본인 중앙값이라 절대 스케일 오차에 강건하다.

## 앱과 보호자 웹

<p align="center">
<img src="docs/img/mealo_landing.jpg" width="49%" alt="Mealo 랜딩 페이지">
<img src="web/public/media/img/app-today.png" width="49%" alt="보호자 웹 오늘 화면">
</p>

| | 내용 | 코드 |
|---|---|---|
| 측정 앱 | 웹캠으로 저작·투입을 세고 한 입마다 안내. 연구자 화면과 대상자 얼굴 화면 | [`app/`](app) |
| 보호자 웹 | 식사 설정, 이용자별 기록, 리포트 (가상 데이터) + 소개 사이트 | [`web/`](web) |

## 주요 결과

| 항목 | 결과 |
|---|---|
| 저작마다의 힘 정확도 (v0.4.3) | **83%** |
| 한 입 단위 힘 순위 | **ρ 0.90** |
| 실제 식사 영상 재현성 | **0.92–0.97** (같은 저작을 다시 추론했을 때) |
| 확실한 저작 포착 | **36 / 38** (앱, 30 fps) |
| 저작 횟수 — 실시간 vs 오프라인 | **99%** (죽) · **98%** (대창) |
| 1회 분석 시간 | **34 ms** (창 추론, CPU) |

> 힘 수치는 시뮬레이션 정답 대비 값이다. 실제 교합력과의 직접 비교는 다음 단계다.

## 연구 경과

| 판 | 핵심 | 문서 |
|---|---|---|
| v0.1 → v0.3.3 | 하악 + Hill 근육 시뮬레이터, 목표 = 총 교합력, 현실적 카메라 모델 | [2. 물리 모델](docs/02_physics_model.md) · [3. PINN](docs/03_pinn.md) · [4. 판별 실험](docs/04_experiments.md) |
| v0.4 | 실제 저작 운동 통계에 맞춘 시뮬레이터, 실제 영상에서 처음으로 힘이 잡힘 (중앙값 38 N) | [4. 판별 실험](docs/04_experiments.md) |
| v0.5 | 실시간 저작 모니터, 음식 인식, 목표 저작 횟수 | [5. 실시간 비전](docs/05_realtime_vision.md) |
| v0.4.1 → **v0.4.3** | 저작 주기 단위 재평가, 스케일 보정, 실시간 + 한 입 뒤 두 출력 모델 | [6. v0.4 이후](docs/06_progress_v041_v043.md) |

전체 개요: [1. 연구 개요](docs/01_overview.md)

## 사용자 연구

평강의집에서 탐색적 파일럿을 진행한다. 참여자마다 여러 끼를 먹으며 **안내 없는 끼**와 **안내 있는 끼**를 끼니 단위로 비교한다.

| 시기 | 내용 |
|---|---|
| 2026.09–10 | IRB 연구계획 제출, 현장·참여자 선정 |
| 2026.10.30 | RESKO 2026 논문 세션 대상 |
| 2026.12 중순 | KAIST IRB 승인 예정 |
| 2027.01 | 전체 장비로 현장 연구 |

## 실행

```bash
# 측정 앱
cd app/chewing_app && python models_download.py && python main.py

# 보호자 웹
cd web && npm install && npm run dev

# 연구 코드
pip install -r requirements.txt
cd realtime && python download_models.py      # MediaPipe 얼굴·손 랜드마커
python test_food.py photo.jpg                 # 음식 인식만 확인 (사진 한 장)

cd ../simulation
python extract_theta.py meal.mp4              # 내 영상 → θ(t) (60 fps npy)
python real_stats.py                          # 실제 영상 저작 운동 통계
```

## 발표 · 논문 · 포스터

<p align="center"><img src="docs/img/final_poster_preview.jpg" width="720" alt="SBI 기말 포스터"></p>

| 자료 | 파일 |
|---|---|
| RESKO 2026 한국재활복지공학회 제20회 정기학술대회 논문 | [`materials/paper/RESKO2026_paper.pdf`](materials/paper/RESKO2026_paper.pdf) |
| RESKO 2026 발표 자료 (본 발표 + 부록) | [`materials/presentation/RESKO2026_presentation.pdf`](materials/presentation/RESKO2026_presentation.pdf) |
| 사회혁신 프로젝트 기말 포스터 (수식 포함) | [`materials/poster/SBI_final_poster.jpg`](materials/poster/SBI_final_poster.jpg) |
| 사회혁신 프로젝트 중간 포스터 | [`materials/poster/SBI_midterm_poster.pdf`](materials/poster/SBI_midterm_poster.pdf) |
| 저작력 PINN 연구 경과 v0.1–v0.4 | [`materials/presentation/PINN_progress_v01-v04.pdf`](materials/presentation/PINN_progress_v01-v04.pdf) |
| 로봇 홍보 영상 | [Releases](../../releases) |

## 저장소 구조

```
.
├── materials/
│   ├── paper/          RESKO 2026 논문
│   ├── presentation/   RESKO 2026 발표, PINN 연구 경과
│   └── poster/         기말·중간 포스터
├── app/                측정 앱 (chewing_app, chewing_analyzer)
├── web/                보호자 웹 앱 + 소개 사이트 (Next.js)
├── docs/               연구 문서 1–6장, 그림 (img/v043: v0.4.3 성능)
├── realtime/           실시간 비전 (저작 카운트 · 음식 인식 · 부피 · 목표 횟수)
├── simulation/         영상 → θ(t) 추출, 실제 운동 통계
└── data/               실제 먹방 영상 2편의 θ(t) (60 fps, rad)
```

## 참고문헌

1. M. Raissi et al., "Physics-informed neural networks," *J. Comput. Phys.*, vol. 378, pp. 686–707, 2019.
2. M. Tufano et al., "Capturing eating behavior from video analysis: a systematic review," *Nutrients*, vol. 14, no. 22, 4847, 2022.
3. P. Bourdiol et al., "Masticatory adaptation to occlusal changes," *Front. Physiol.*, vol. 11, 263, 2020.
4. A. van Timmeren et al., "Feeding and swallowing problems in adults with intellectual disabilities in residential care," 2024.
5. S. D. Landes et al., "Cause of death in adults with intellectual disability in the United States," *J. Intellect. Disabil. Res.*, vol. 65, no. 1, pp. 47–59, 2021.
6. A. Thacker et al., "Indicators for choking risk in adults with learning disabilities," *Disabil. Rehabil.*, vol. 30, no. 15, pp. 1131–1138, 2008.

---

<div align="center">

오상근 · KAIST 전산학부 · osg2313@gmail.com

© 2026 Sanggeun Oh. All rights reserved. 이 저장소의 자료와 코드는 허락 없이 재배포·상업적으로 이용할 수 없습니다.

</div>
