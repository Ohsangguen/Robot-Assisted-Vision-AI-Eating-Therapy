# chewing_app — 저작 안전 관리 앱 (분석 화면 + 사용자 화면)

연구 모델 `chewpinn_rt v0.5`(GRU-PINN v0.4, θ만 입력)를 가져와 두 화면과 연구계획서의 안내 규칙을 얹은 앱입니다.
기존 `chewing_analyzer`(VMO 이중 신호 검출)는 교차 검증용으로 함께 돌고 CSV도 그대로 남깁니다.

```
python chewing_app/main.py                   # 웹캠 0, 두 창, CLIP 음식 분류
python chewing_app/main.py --kid-fullscreen  # 사용자 화면 전체화면 (두 번째 모니터/폰 미러링)
python chewing_app/main.py --no-clip         # 음식 등급은 키 1~5로 수동
python chewing_app/main.py --pinn-model model_v042.pt
python chewing_app/main.py --guidance-off    # 1구간(측정만) 시작, g 키로 2구간 전환
python chewing_app/replay_test.py pinn/porridge_theta60.npy --tier 1    # 카메라 없이 전체 파이프라인 검증
```
실행 환경: 시스템 Python 3.13 
의존성: mediapipe, opencv-python, torch, scipy, transformers(CLIP), pyttsx3, sounddevice, pillow

## 파이프라인 (프레임당 메인 스레드 ≈ 15 ms, 30 fps)
| 단계 | 모듈 | 내용 |
|---|---|---|
| 카메라 | `workers.CameraThread` | 별도 스레드, 항상 최신 프레임 (MJPG) |
| 얼굴 | `mp_tracker.py` | MediaPipe FaceLandmarker 478점 + blendshape + 머리 자세. 66점으로 변환해 VMO 검출기에도 공급 |
| θ → PINN | `pinn_worker.py` → `pinn/rt_chew.py` | θ = (코–턱끝)/(이마–코)·55/100 rad. 11초 창 0.5초마다 GRU-PINN 추론 → **총 교합력 F̂ 파형**, θ 극소 = 저작, 25 mm 벌림 = **투입(새 음식) → 한입 시작**. 별도 스레드 |
| 음식 | `pinn/food_planner.py` | 투입 순간 입 주변 ROI를 CLIP 제로샷으로 24종 한식·간식 분류 → 경도 등급 1~5 → 기준 횟수(8/15/20/30/35) × (부피/12 mL)^0.5 |
| 목표 보정 | `pinn/food_planner.ChewPlanner` | 이번 입 F̂ 중앙값이 본인 기준 F_ref(이전 입들)보다 약하면 목표↑ : needed = base × clip((F_ref/F_bite)^0.5, 0.6, 1.6) |
| 안내 | `guidance.py` | more / slow / ok / great / early. 한입 종료 = 무저작 2.5초(신호 시간 기준) 또는 다음 투입 |
| 교차 검증 | `chewing_analyzer/core` | VMO 대역통과 + jawOpen 이중 검증 저작 수, 좌우 비율 |
| 음성·효과음 | `audio.py` (별도 프로세스) | 한국어 TTS(Heami), 저작 "냠", 도달/완료 차임 |
| 화면 | `analysis_screen.py`, `kid_screen.py`(별도 프로세스) | 아래 참고 |

## 화면
**분석 화면(연구자)**: 영상 + 478 랜드마크 + θ 기준점(이마·코·턱) + 입 열림 선, 이번 한입 n/목표·상태, 음식(CLIP 확률)·부피·목표·힘 보정 계수,
F̂(마지막 저작, 한입 중앙값, F_ref), 추론 시간, VMO 검출기 교차 수치, 그래프(열림 mm 회색 / F̂ 빨강 / 저작 극소 세로선 / 투입 25 mm 선).

**사용자 화면(대상자)**: 숫자 없이 색·얼굴·말·소리.
빨강 "더 씹어요!"(도리도리, 음성 반복 `--repeat-sec`) → 노랑 "천천히 씹어요"(너무 빠름) → 초록 "꿀꺽 해도 돼요"(끄덕) → 금색 "아주 잘했어요!"(별).
얼굴 입은 사용자의 입 열림을 따라 움직입니다.

키 — 분석 창: `q` 종료 · `r` 리셋 · `g` 안내 켜기/끄기 · `1~5` 음식 등급 수동 · `+/-` 목표 고정 조정 · `s` 저장 · `p` 처리 시간 출력
키 — 사용자 창: `q` 종료 · `f` 전체화면 · `n` 숫자 표시

## 기록 (`sessions/<이름>_*`)
`_bites.csv` 한입별(횟수·목표·음식·등급·F̂ 중앙값·보정계수·도달·종료 방식), `_pinn.csv`(60 fps θ·F̂·한입·누적), `_pinn_chews.csv`(저작별 F̂ 피크),
`_pinn_bites.csv`(planner 기록), `_frames.csv`/`_events.csv`/`_summary.txt`(VMO 검출기)

## 검증 상태
- 오프라인 재생(죽 478초, model_v04): 저작 516회 = 원본 516회, F̂ 피크 중앙값 33.1 N (원본 ~33 N), 추론 88 ms
- 라이브: 30 fps 유지(추적 8 ms + 렌더 7 ms), 사용자 화면·음성·CLIP은 별도 프로세스/스레드

## 남은 일
1. 실제 식사로 라이브 검증: 투입 감지(INTAKE_MM 25)·저작 극소 돌출(2 mm) 상수가 웹캠 거리에서 맞는지 (`pinn/rt_chew.py` 상단)
2. CLIP이 실제 밥·반찬을 맞히는지 → 틀리면 ROI/프롬프트 조정, 수동 1~5 키 병행
3. 목표 기준(8/15/20/30/35)과 보정 지수 0.5, 삼킴 판정 2.5초, 음성 반복 간격은 세션 CSV를 보고 조정
4. 저작력 절대 스케일은 ±30% (사람당 1회 보정 전) → 화면에서도 본인 기준 상대 지표로 설명


## 2026-12-01: 모델 v0.4.3 + 얼굴 길이 개인별 측정

- 기본 모델이 `pinn/model_v043.pt`로 바뀌었다(v0.4.3 dual·MIX의 실시간 부분, 시드 2). 이전 모델은 `--pinn-model model_v042.pt`.
- 식사 시작 뒤 정면 프레임으로 5초 동안 이마–코 길이를 잰다(`face_scale.py`, 홍채 가로 지름 11.7 mm 가정). 70~105 mm일 때만 적용하고, 아니면 88 mm 그대로. 화면은 그대로다. 끄려면 `--no-face-scale`.
- 측정값은 `<out>_scale.json`과 `people/<id>.json`의 `face_mm`에 남고, 다음 식사는 그 값으로 시작한다(매번 다시 잰다).
- 사람별 힘 기준(`force_baseline`)은 같은 모델로 잰 식사에서만 만든다(모델마다 F̂ 단위가 다르다). 과거 식사 기록은 지우지 않는다.
- `pinn/model_v043_ens3.pt`는 시드 0~2 평균. 추론이 3배라 실행 중 밀린다(0.65~1.15 s, 밀림 43→97). 실시간에는 쓰지 않는다.
- 확인(영상 파일로 앱 전체 실행, `sessions/v043check_*`): 대창 82.8 mm(5.1 s에 완료), 죽 85.5 mm(5.3 s). 추론 230~360 ms, 밀림 0. 죽 θ 478 s 재생: 저작 516회(기준 516), F̂ 봉우리 중앙값 33.9 N.
- 고치기 전 파일: `05_통합_실시간앱/_backup/20261201_v043_전/`. 근거와 숫자: `20_PINN_정확도_개선/결과_정확도_개선_20261128.md` 5-2 ~ 5-5절.
- 주의(같은 날 프레임 확인): 영상 파일 실행에서 앱은 초당 약 7.6프레임만 처리해 저작을 빠뜨리거나 잘못 센다(대창 60초, 30 fps 기준 저작다운 극소 38개 중 21~25개만 셈). 실행마다 횟수가 달라지는 것은 모델이 아니라 이 때문이다. 결과 문서 5-5절.
- 고침(같은 날): 얼굴 측정 → θ → PINN 입력을 `workers.MeasureThread`로 옮겨 카메라 프레임마다 돈다. 영상 파일에서 측정 29~30 fps, 화면 24~25 fps(전 7.6). 대창 60초에서 확실한 저작 38개 중 34~36개를 센다(전 21~25). 저작이 아닌 턱 움직임(음료, 손으로 입 가림, 베어 물기)을 세는 문제는 남아 있다. perf.csv에 measure_fps, measure_face_ms, measure_skipped 열이 추가됐다. 결과 문서 5-6절.
- 저작 판정 거르기(같은 날): 극소 ±0.4 s 입술 틈 > 0.12(본인 기준으로 완화)이거나 앞뒤 1.5 s 안에 다른 극소가 없으면 세지 않는다(`rt_chew.py` LIP_CHEW_MAX, LIP_CHEW_REL, RHYTHM_S). 센 저작은 최대 1.5 s 늦게 확정된다. 대창 진짜 42/43 유지·아님 13→3~4, 죽(검증) 진짜 28/29·아님 13→5~6. 결과 문서 5-7절.
