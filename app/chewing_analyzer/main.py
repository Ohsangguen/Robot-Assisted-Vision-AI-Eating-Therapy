"""
Chewing Analyzer - Real-time chew counting and analysis from webcam.

Usage
-----
    python main.py --osf-path /path/to/OpenSeeFace --camera 0
    python main.py --osf-path /path/to/OpenSeeFace --video clip.mp4 --no-display

Required directory layout (OpenSeeFace):
    /path/to/OpenSeeFace/
        tracker.py
        models/
            mnv3_detection_opt.onnx
            ...

Dependencies:
    pip install onnxruntime opencv-python pillow numpy scipy

Press 'q' to quit, 'r' to reset metrics, 's' to dump a summary snapshot.
"""

from __future__ import annotations

import argparse
import sys
import time
from collections import deque
from pathlib import Path

import cv2
import numpy as np

from config import FPS_DISPLAY_ALPHA
from core.tracker_wrapper import TrackerWrapper
from core.feature_extractor import FeatureExtractor
from core.chew_detector import ChewDetector
from core.metrics import MetricsAggregator
from ui.visualizer import Visualizer
from io_utils.recorder import SessionRecorder


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Real-time chewing analyzer (OpenSeeFace + signal processing)")
    p.add_argument("--osf-path", required=True,
                   help="Path to OpenSeeFace repo root (must contain tracker.py and models/)")
    src = p.add_mutually_exclusive_group()
    src.add_argument("--camera", type=int, default=0, help="Webcam index (default 0)")
    src.add_argument("--video", type=str, help="Path to a video file to analyze instead of webcam")
    p.add_argument("--width", type=int, default=640, help="Capture width")
    p.add_argument("--height", type=int, default=480, help="Capture height")
    p.add_argument("--target-fps", type=float, default=30.0,
                   help="Target FPS used to size the analysis window")
    p.add_argument("--model", type=int, default=3, choices=[-1, 0, 1, 2, 3],
                   help="OpenSeeFace model type (3 = best quality, default)")
    p.add_argument("--threads", type=int, default=2, help="Tracker thread count")
    p.add_argument("--out", type=str, default="chewing_session",
                   help="Output filename prefix (CSV + summary)")
    p.add_argument("--no-display", action="store_true",
                   help="Headless mode: no window. Useful for batch video analysis.")
    p.add_argument("--mirror", action="store_true",
                   help="Horizontally mirror the input (selfie view). Sign of "
                        "lateral signal flips accordingly.")
    return p.parse_args()


def open_capture(args: argparse.Namespace) -> cv2.VideoCapture:
    if args.video:
        cap = cv2.VideoCapture(args.video)
    else:
        cap = cv2.VideoCapture(args.camera)
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, args.width)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, args.height)
        cap.set(cv2.CAP_PROP_FPS, args.target_fps)
    if not cap.isOpened():
        raise RuntimeError("Could not open video source.")
    return cap


def main():
    args = parse_args()
    cap = open_capture(args)

    # Read one frame to get the actual resolution
    ok, frame = cap.read()
    if not ok:
        raise RuntimeError("Could not read first frame.")
    h, w = frame.shape[:2]
    print(f"[info] Capture resolution: {w}x{h}")

    tracker = TrackerWrapper(
        osf_path=args.osf_path, width=w, height=h,
        model_type=args.model, max_threads=args.threads,
    )
    extractor = FeatureExtractor()
    detector = ChewDetector(estimated_fps=args.target_fps)
    aggregator = MetricsAggregator()
    visualizer = Visualizer(frame_width=w, frame_height=h)
    recorder = SessionRecorder(Path(args.out))
    recorder.open()

    t_start = time.perf_counter()
    fps_display = 0.0
    last_t = t_start
    recent_peaks_buf: deque = deque(maxlen=80)  # for plot markers

    # Process the first frame we already read, then continue from there
    frame_iter_first = True

    try:
        while True:
            if frame_iter_first:
                frame_iter_first = False
            else:
                ok, frame = cap.read()
                if not ok:
                    break

            if args.mirror:
                frame = cv2.flip(frame, 1)

            t_now = time.perf_counter()
            t_rel = t_now - t_start

            face = tracker.predict(frame)
            features = extractor.extract(face, t_rel) if face is not None else None
            recorder.log_frame(features) if features is not None else None

            new_events = detector.update(features)
            if new_events:
                aggregator.add_events(new_events)
                recorder.log_events(new_events)
                for e in new_events:
                    recent_peaks_buf.append(e.t)

            aggregator.set_clock(t_start=0.0, t_now=t_rel)
            metrics = aggregator.compute()

            # Smooth FPS estimate
            dt = max(t_now - last_t, 1e-6)
            inst_fps = 1.0 / dt
            fps_display = (FPS_DISPLAY_ALPHA * fps_display
                           + (1 - FPS_DISPLAY_ALPHA) * inst_fps)
            last_t = t_now

            if not args.no_display:
                snap = detector.get_signal_snapshot()
                ui_img = visualizer.render(
                    frame_bgr=frame,
                    face=face,
                    features=features,
                    metrics=metrics,
                    recent_event_count=len(new_events),
                    fps_display=fps_display,
                    signal_snapshot=snap,
                    recent_peak_times=list(recent_peaks_buf),
                )
                cv2.imshow("Chewing Analyzer", ui_img)
                key = cv2.waitKey(1) & 0xFF
                if key == ord('q'):
                    break
                elif key == ord('r'):
                    aggregator = MetricsAggregator()
                    recent_peaks_buf.clear()
                    print("[info] metrics reset")
                elif key == ord('s'):
                    recorder.write_summary(metrics)
                    print(f"[info] snapshot summary written to {recorder.summary_path}")
            else:
                # Headless: print compact status occasionally
                if int(t_rel * 2) % 10 == 0 and dt > 0:
                    sys.stdout.write(
                        f"\r t={t_rel:6.1f}s  chews={metrics.chew_count:4d}  "
                        f"rate={metrics.recent_rate_hz*60:5.1f}/min  fps={fps_display:5.1f}"
                    )
                    sys.stdout.flush()

    except KeyboardInterrupt:
        print("\n[info] Interrupted by user")
    finally:
        cap.release()
        if not args.no_display:
            cv2.destroyAllWindows()
        # Final summary
        aggregator.set_clock(t_start=0.0, t_now=time.perf_counter() - t_start)
        try:
            rej = detector.rejection_stats
        except Exception:
            rej = None
        recorder.write_summary(aggregator.compute(), rejection_stats=rej)
        recorder.close()
        print(f"\n[done] Outputs:")
        print(f"  frames : {recorder.frame_path}")
        print(f"  events : {recorder.event_path}")
        print(f"  summary: {recorder.summary_path}")


if __name__ == "__main__":
    main()
