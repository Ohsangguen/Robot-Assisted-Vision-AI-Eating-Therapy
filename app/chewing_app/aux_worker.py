"""
Hand and upper-body tracking on their own thread, so the 50-90 ms each call takes never holds up the face / chew loop.

    aux = AuxWorker(hand, pose, every_s=0.2)
    aux.submit(frame, t, mouth_xy, face_len)      # every frame; the frame is copied only when a measurement is due
    r = aux.take_hand()                            # None, or (distance, side) once per new hand measurement (99.0 = no hand seen)

MediaPipe releases the GIL while it runs, so this is real parallel work.  hand.last_hands and pose.pts are replaced as whole
objects by the worker and only read by the screen.
"""
from __future__ import annotations

import threading
import time


class AuxWorker:
    def __init__(self, hand=None, pose=None, every_s: float = 0.2):
        self.hand, self.pose, self.every_s = hand, pose, every_s
        self._job = None
        self._due = -1e9
        self._hand_out = None
        self._cv = threading.Condition()
        self._stop = False
        self.busy_s = 0.0
        self.runs = 0
        self._th = threading.Thread(target=self._run, daemon=True)
        self._th.start()

    def submit(self, frame, t: float, mouth_xy=None, face_len: float = 0.0):
        if t < self._due:
            return
        with self._cv:
            if self._job is not None:               # the worker has not picked up the last one yet
                return
            self._due = t + self.every_s
            self._job = (frame.copy(), t, None if mouth_xy is None else tuple(mouth_xy), face_len)
            self._cv.notify()

    def take_hand(self):
        with self._cv:
            r, self._hand_out = self._hand_out, None
        return r

    def _run(self):
        while True:
            with self._cv:
                while self._job is None and not self._stop:
                    self._cv.wait(0.2)
                if self._stop:
                    return
                frame, t, mouth, face_len = self._job
            t0 = time.perf_counter()
            try:
                if self.hand is not None and mouth is not None:
                    d = self.hand.mouth_distance(frame, t, mouth, face_len)
                    with self._cv:
                        self._hand_out = (99.0 if d is None else d, self.hand.last_side)
                if self.pose is not None:
                    self.pose.update(frame, t)
            except Exception as e:                  # a tracking error must not end the meal
                print('[aux] tracking error:', e)
            self.busy_s += time.perf_counter() - t0; self.runs += 1
            with self._cv:
                self._job = None

    def close(self):
        with self._cv:
            self._stop = True
            self._cv.notify()
        self._th.join(timeout=2.0)
