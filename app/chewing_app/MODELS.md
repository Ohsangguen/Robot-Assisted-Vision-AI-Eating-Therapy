# 모델 파일 (압축에서 빠져 있음)

한 번에 받기: `python models_download.py` (`chewing_app` 폴더에서). 아래 주소와 크기는 2026-11-25 에 열어서 확인한 값.

## `chewing_app/models/` 에 두는 것
| 파일 | 쓰는 곳 | 크기 | 주소 |
|---|---|---|---|
| `face_landmarker.task` | 얼굴 478점(저작 측정의 바탕) | 3.8 MB | https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task |
| `hand_landmarker.task` | 손 21점(투입·음식 판정) | 7.8 MB | https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task |
| `pose_landmarker_full.task` | 상체(연구자 화면, 기본) | 9.4 MB | https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task |
| `pose_landmarker_lite.task` | 상체(full 이 없을 때) | 5.8 MB | https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task |
| `pose_landmarker_heavy.task` | 상체(비식별 영상·비교용) | 30.7 MB | https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task |
| `selfie_multiclass_256x256.tflite` | 머리카락·피부·옷 나누기(비식별 영상) | 16.4 MB | https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite |
| `yolov8s-worldv2.pt` | 식탁 위 음식 상자(글로 찾는 검출기) | 25.9 MB | https://github.com/ultralytics/assets/releases/download/v8.4.0/yolov8s-worldv2.pt |
| `yolov8n.pt` | 숟가락 찾기 | 6.5 MB | https://github.com/ultralytics/assets/releases/download/v8.4.0/yolov8n.pt |
| `rtmw_l_256/` (압축을 풀어 `end2end.onnx`) | 상체 비교 시험만(앱 기본값 아님) | 212.7 MB | https://download.openmmlab.com/mmpose/v1/projects/rtmw/onnx_sdk/rtmw-dw-x-l_simcc-cocktail14_270e-256x192_20231122.zip |

라이선스: MediaPipe 모델 Apache-2.0. YOLO 모델(Ultralytics) AGPL-3.0. RTMW(OpenMMLab) Apache-2.0.

## 처음 실행할 때 저절로 받아지는 것 (사용자 폴더의 캐시)
| 모델 | 쓰는 곳 | 받는 곳 |
|---|---|---|
| CLIP `openai/clip-vit-base-patch32` | 음식 분류(측정 앱) | Hugging Face, `transformers` 가 자동으로 |
| CLIP `ViT-B/32` (OpenAI `clip` 패키지, 약 340 MB) | 음식 상자 확인·기준 사진 | `clip` 패키지가 `~/.cache/clip/` 에 자동으로 |
| Depth Anything V2 Small `depth-anything/Depth-Anything-V2-Small-hf` | 비식별 영상(조각상 방식) | Hugging Face, `transformers` 가 자동으로. Apache-2.0 |

`chewing_app/pinn/*.pt`(저작 추정 모델)와 PINN 모듈(`pinn_train`, `jaw_sim`, `norm_model`)은 비공개다.
