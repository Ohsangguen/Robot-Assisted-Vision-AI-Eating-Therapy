# Chewing Analyzer

Real-time chewing analysis from webcam, built on top of [OpenSeeFace](https://github.com/emilianavt/OpenSeeFace).
Counts chews, measures intensity/duration, and analyzes left-right chewing asymmetry.

The application overlays facial landmarks on the live video and shows a side panel
with live metrics, plus a real-time plot of the mouth-opening signal with detected
chew peaks marked.

---

## Project structure

```
chewing_analyzer/
├── main.py                      # entry point - capture loop & UI dispatch
├── config.py                    # constants (landmark indices, thresholds)
├── core/
│   ├── tracker_wrapper.py       # thin OpenSeeFace wrapper -> TrackedFace
│   ├── feature_extractor.py     # landmarks -> normalized signals (VMO, lateral, MAR)
│   ├── chew_detector.py         # online bandpass + peak detection
│   └── metrics.py               # aggregate session metrics
├── ui/
│   ├── visualizer.py            # composite UI (video + overlays + side panel)
│   └── plot_panel.py            # live signal plot rendered as cv2 image
└── io_utils/
    └── recorder.py              # CSV logging (frames + events + summary)
```

Each module has a single, well-defined responsibility:

| Stage | Module | Input | Output |
|---|---|---|---|
| 1. Track face | `core.tracker_wrapper` | BGR frame | `TrackedFace` (66 landmarks + pose) |
| 2. Extract features | `core.feature_extractor` | `TrackedFace` | `FrameFeatures` (VMO, lateral, MAR) |
| 3. Detect chews | `core.chew_detector` | `FrameFeatures` stream | `ChewEvent` list |
| 4. Aggregate | `core.metrics` | `ChewEvent` list | `SessionMetrics` |
| 5. Display | `ui.visualizer` | all of the above | composite cv2 image |
| 6. Log | `io_utils.recorder` | features + events | CSVs + summary |

---

## Setup

### 1. Clone OpenSeeFace and install its dependencies

```bash
git clone https://github.com/emilianavt/OpenSeeFace.git
cd OpenSeeFace
pip install onnxruntime opencv-python pillow numpy
```

The `models/` folder must be inside the OpenSeeFace clone (it is, by default).

### 2. Install this analyzer's extra dependency

```bash
pip install scipy
```

### 3. Run

```bash
cd chewing_analyzer
python main.py --osf-path /path/to/OpenSeeFace --camera 0 --mirror
```

Common flags:

- `--osf-path PATH`  (required) path to your OpenSeeFace clone
- `--camera N`       webcam index (default 0)
- `--video FILE`     analyze a video file instead of webcam
- `--width 640 --height 480`  capture resolution
- `--target-fps 30`  used to size the analysis window
- `--model {-1,0,1,2,3}`  OpenSeeFace model (3 = best, default)
- `--mirror`         selfie view (recommended for webcam)
- `--out PREFIX`     output filename prefix
- `--no-display`     headless mode (for batch video analysis)

While running:
- **q** quit
- **r** reset metrics (keep recording, but clear counts)
- **s** dump a snapshot summary file

---

## What the metrics mean

| Metric | Definition |
|---|---|
| **Chew count** | Total detected chew cycles in this session. |
| **Avg rate** | `chew_count / duration_sec` × 60 (chews/min). Population norm: ~60-90/min while eating. |
| **Recent rate** | Chew rate over the last 10 s — useful for live feedback. |
| **Mean intensity** | Average peak prominence of the VMO signal. Proxy for how widely the mouth opens per chew. |
| **Mean duration** | Average full-width-half-max duration of each chew cycle (ms). |
| **L/C/R %** | Fraction of chews on the left side, center, and right side, decided from the signed lateral chin offset around each peak. |
| **Asymmetry index** | `(R - L) / (R + L)` ∈ [-1, +1]. 0 = balanced; +1 = exclusively right; -1 = exclusively left. |

---

## Output files

After a session, three files are written with the prefix from `--out`:

- `<prefix>_frames.csv` - per-frame raw signals (t, vmo, mar, jaw_lateral, IOD, head pose, quality flag)
- `<prefix>_events.csv` - per-detected chew (t, amplitude, prominence, duration, side, yaw_at_peak)
- `<prefix>_summary.txt` - aggregate session metrics

Use these for offline analysis, plotting, or reproducible re-analysis with different
parameters (peak threshold, frequency band) without re-recording video.

---

## Notes for research use

1. The lateral sign convention (positive = right side) depends on whether `--mirror`
   is on. Calibrate once with deliberate one-sided chewing to confirm.
2. Bandpass cutoff (0.5-3 Hz) is in `config.py`. Slow chewers (~0.7 Hz) and fast
   bursts (~2 Hz) are both captured. Adjust if studying populations outside this range.
3. Per-frame quality flag (`quality_ok`) lets you exclude low-confidence frames in
   post-hoc analysis.
4. For maximum precision, use `--model 3` and ≥30 fps. Lower-quality models track
   eyebrow/blink less well but are roughly equivalent for mouth/jaw, so `--model 1`
   is a reasonable speed trade-off if FPS drops.
