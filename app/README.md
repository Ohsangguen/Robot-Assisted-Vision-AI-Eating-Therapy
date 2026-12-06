# Mealo 측정 앱

웹캠 영상으로 저작을 세고 한 입마다 안내하는 PC 앱이다. 연구자 화면(분석)과 대상자 화면(얼굴 캐릭터)을 함께 띄운다.

| 폴더 | 내용 |
|---|---|
| `chewing_app/` | 측정 앱 본체: 얼굴·손 추적, 저작·투입 판정, 음식 인식, 안내, 대상자 화면(`facekit/`, `web_kid.py`), 기록·리포트 |
| `chewing_analyzer/` | 얼굴 좌표 → 저작 신호 기본 분석기 (교차 검증용) |

자세한 구조와 실행 방법: [`chewing_app/README.md`](chewing_app/README.md)

## 빠진 것

- **저작력 추정 모델(PINN)**: `chewing_app/pinn/`의 가중치(`*.pt`)와 `pinn_train`, `jaw_sim`, `norm_model` 모듈은 비공개다. 없으면 저작력 계산이 꺼진다.
- **외부 모델**: MediaPipe·YOLO 파일은 `python chewing_app/models_download.py`로 받는다 ([`MODELS.md`](chewing_app/MODELS.md)).
- **그림 프레임 묶음**: `assets/face/`, `assets/figma/`, `*.cache.pkl`은 용량 때문에 뺐다.
- **측정 기록**: `sessions/`는 올리지 않는다.
