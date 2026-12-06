# download_models.py — MediaPipe 얼굴·손 랜드마커 모델을 이 폴더에 내려받는다 (CLIP·CLIPSeg 는 첫 실행 때 Hugging Face 에서 자동)
import os, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
URLS = {
    "face_landmarker.task": "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
    "hand_landmarker.task": "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
}
for name, url in URLS.items():
    path = os.path.join(HERE, name)
    if os.path.exists(path): print("있음:", name); continue
    print("다운로드:", name); urllib.request.urlretrieve(url, path)
print("완료")
