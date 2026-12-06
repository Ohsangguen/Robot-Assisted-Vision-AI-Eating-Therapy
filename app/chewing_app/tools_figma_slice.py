"""Figma 캔버스 전체를 찍은 PNG 한 장을 상황별 24프레임으로 자른다 (assets/figma/frames_index.json 의 위치 사용).

    python tools_figma_slice.py <캔버스.png>         -> assets/figma/draft2/<상황>/NN.png, assets/figma/draft4/<상황>/NN.png

캔버스 = Figma 노드 243:15179 "애니메이션 프레임 (24프레임)" 전체(17169 x 10544). 이미지 배율은 가로 폭으로 자동 계산한다.
왼쪽 절반(x < 8500) = 초안 2 하얀 바탕, 오른쪽 = 초안 4 머리형.
Figma 에서 프레임을 직접 PNG 로 내보냈다면 이 도구는 필요 없다: 폴더를 그대로 assets/figma/draft2/ (또는 draft4/) 아래에 두면 된다.
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
OUT = HERE / 'assets' / 'figma'
CANVAS_W = 17169.0


def main(png, suffix=''):
    """suffix: e.g. '_preview' writes to draft2_preview/draft4_preview (low-resolution test frames that the app does not pick up)."""
    img = cv2.imdecode(np.fromfile(str(png), dtype=np.uint8), cv2.IMREAD_COLOR)
    idx = json.loads((OUT / 'frames_index.json').read_text(encoding='utf-8'))
    s = img.shape[1] / CANVAS_W
    n = 0
    for f in idx:
        draft = ('draft2' if f['x'] < 8500 else 'draft4') + suffix
        x0, y0 = int(round(f['x'] * s)), int(round(f['y'] * s))
        x1, y1 = int(round((f['x'] + f['w']) * s)), int(round((f['y'] + f['h']) * s))
        tile = img[y0:y1, x0:x1]
        if tile.size == 0:
            continue
        d = OUT / draft / f['state']
        d.mkdir(parents=True, exist_ok=True)
        cv2.imencode('.png', tile)[1].tofile(str(d / f'{f["num"]:02d}.png'))     # imwrite fails on non-ASCII paths
        n += 1
    print(f'{n} frames, scale {s:.3f} ({int(337.6 * s)}x{int(156 * s)} px each) -> {OUT}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else '')
