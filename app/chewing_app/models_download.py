"""모델 파일 내려받기: 압축에는 모델이 빠져 있다. 이 스크립트가 공식 주소에서 받아 chewing_app/models/ 에 넣는다.
    python models_download.py            # 없는 것만 받음
    python models_download.py --all      # 있어도 다시 받음
주소와 크기는 2026-11-25 에 확인한 값(크기가 다르면 경고). 목록은 MODELS.md 와 같다.
"""
import sys
import urllib.request
import zipfile
from pathlib import Path

M = Path(__file__).resolve().parent / 'models'
MP = 'https://storage.googleapis.com/mediapipe-models'
FILES = [
    ('face_landmarker.task', f'{MP}/face_landmarker/face_landmarker/float16/1/face_landmarker.task', 3758596),
    ('hand_landmarker.task', f'{MP}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', 7819105),
    ('pose_landmarker_lite.task', f'{MP}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', 5777746),
    ('pose_landmarker_full.task', f'{MP}/pose_landmarker/pose_landmarker_full/float16/latest/pose_landmarker_full.task', 9398198),
    ('pose_landmarker_heavy.task', f'{MP}/pose_landmarker/pose_landmarker_heavy/float16/latest/pose_landmarker_heavy.task', 30664242),
    ('selfie_multiclass_256x256.tflite', f'{MP}/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite', 16371837),
    ('yolov8n.pt', 'https://github.com/ultralytics/assets/releases/download/v8.4.0/yolov8n.pt', 6549796),
    ('yolov8s-worldv2.pt', 'https://github.com/ultralytics/assets/releases/download/v8.4.0/yolov8s-worldv2.pt', 25923032),
    ('rtmw_l_256/rtmw.zip', 'https://download.openmmlab.com/mmpose/v1/projects/rtmw/onnx_sdk/rtmw-dw-x-l_simcc-cocktail14_270e-256x192_20231122.zip', 212739469),
]


def main():
    again = '--all' in sys.argv
    for name, url, size in FILES:
        dst = M / name
        if dst.exists() and not again:
            print('있음  ', name); continue
        dst.parent.mkdir(parents=True, exist_ok=True)
        print('받는 중', name, f'({size / 1e6:.0f} MB)', flush=True)
        urllib.request.urlretrieve(url, dst)
        if dst.stat().st_size != size:
            print(f'  경고: 크기가 다름 {dst.stat().st_size} (기대 {size})')
    rz = M / 'rtmw_l_256' / 'rtmw.zip'                       # RTMW 는 압축 안의 end2end.onnx 를 쓴다(비교용 상체 모델, 앱 기본값은 아님)
    if rz.exists() and not (M / 'rtmw_l_256' / 'end2end.onnx').exists():
        with zipfile.ZipFile(rz) as z:
            for n in z.namelist():
                if n.endswith(('.onnx', '.json')):
                    (M / 'rtmw_l_256' / Path(n).name).write_bytes(z.read(n))
        print('풀었음  rtmw_l_256/end2end.onnx')
    print('끝')


if __name__ == '__main__':
    main()
