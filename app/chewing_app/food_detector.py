"""
Food / utensil recognition with YOLOv8n (COCO classes) running in a background thread.

Recognised food classes are mapped to a texture and a base target chew count; utensils
(spoon, fork, bowl, cup) are reported so the bite tracker can tell when a spoon is near the mouth.
Unknown food -> '일반식' with the default target. This is a placeholder for the project's own
food-type / volume model; swap `FOOD_TABLE` and the detector without touching the rest.
"""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import numpy as np

FOOD_TABLE: Dict[str, Tuple[str, str, int]] = {      # coco name -> (korean label, texture, base target chews)
    'banana': ('바나나', '부드러움', 10),
    'cake': ('케이크', '부드러움', 10),
    'donut': ('도넛', '부드러움', 12),
    'orange': ('오렌지', '보통', 15),
    'sandwich': ('샌드위치', '보통', 18),
    'hot dog': ('핫도그', '보통', 18),
    'pizza': ('피자', '질김', 22),
    'broccoli': ('브로콜리', '질김', 22),
    'apple': ('사과', '단단함', 25),
    'carrot': ('당근', '단단함', 28),
}
UTENSILS = {'spoon', 'fork', 'knife', 'bowl', 'cup', 'bottle', 'dining table'}
DEFAULT_FOOD = ('일반식', '보통', 15)


@dataclass
class Detection:
    name: str
    conf: float
    box: Tuple[int, int, int, int]        # x0, y0, x1, y1


@dataclass
class FoodState:
    label: str = DEFAULT_FOOD[0]
    texture: str = DEFAULT_FOOD[1]
    base_target: int = DEFAULT_FOOD[2]
    conf: float = 0.0
    detections: List[Detection] = field(default_factory=list)
    spoon_box: Optional[Tuple[int, int, int, int]] = None
    updated_at: float = 0.0
    available: bool = False               # detector loaded?


class FoodDetector:
    def __init__(self, every_sec: float = 0.5, conf: float = 0.35, model: str = 'yolov8n.pt'):
        self.every = every_sec
        self.conf = conf
        self.state = FoodState()
        self._frame = None
        self._lock = threading.Lock()
        self._stop = False
        self._model_name = model
        self._th = threading.Thread(target=self._run, daemon=True)
        self._th.start()

    def submit(self, frame_bgr: np.ndarray):
        with self._lock:
            self._frame = frame_bgr

    def _run(self):
        try:
            from ultralytics import YOLO
            model = YOLO(self._model_name)
            names = model.names
            self.state.available = True
        except Exception as e:                     # detector optional
            print('[food] detector unavailable:', e)
            return
        last_food_seen = 0.0
        while not self._stop:
            with self._lock:
                frame = None if self._frame is None else self._frame.copy()
            if frame is None:
                time.sleep(0.05)
                continue
            t0 = time.time()
            try:
                res = model.predict(frame, conf=self.conf, imgsz=416, verbose=False)[0]
            except Exception as e:
                print('[food] predict failed:', e)
                time.sleep(1.0)
                continue
            dets: List[Detection] = []
            for b in res.boxes:
                name = names[int(b.cls[0])]
                if name in FOOD_TABLE or name in UTENSILS:
                    x0, y0, x1, y1 = [int(v) for v in b.xyxy[0].tolist()]
                    dets.append(Detection(name, float(b.conf[0]), (x0, y0, x1, y1)))
            foods = [d for d in dets if d.name in FOOD_TABLE]
            spoons = [d for d in dets if d.name in ('spoon', 'fork')]
            st = self.state
            st.detections = dets
            st.spoon_box = max(spoons, key=lambda d: d.conf).box if spoons else None
            if foods:
                best = max(foods, key=lambda d: d.conf)
                st.label, st.texture, st.base_target = FOOD_TABLE[best.name]
                st.conf = best.conf
                last_food_seen = t0
            elif t0 - last_food_seen > 20.0:        # keep the last food for a while, then fall back
                st.label, st.texture, st.base_target = DEFAULT_FOOD
                st.conf = 0.0
            st.updated_at = t0
            dt = time.time() - t0
            time.sleep(max(0.0, self.every - dt))

    def close(self):
        self._stop = True
