"""
Configuration constants for the chewing analyzer.

OpenSeeFace landmark layout (66 points, modified iBUG 68):
  0-16   : jawline (face contour, 17 points)
  17-21  : right eyebrow
  22-26  : left eyebrow
  27-30  : nose bridge
  31-35  : nose bottom
  36-41  : right eye (6 points)
  42-47  : left eye (6 points)
  48-59  : outer mouth (12 points)
  60-65  : inner mouth (6 points)
"""

# ---------------------------------------------------------------------------
# Landmark indices (OpenSeeFace 66-point layout)
# ---------------------------------------------------------------------------
JAW_LEFT = 0
JAW_RIGHT = 16
CHIN_TIP = 8

NOSE_TOP = 27
NOSE_TIP = 30

RIGHT_EYE_OUTER = 36
RIGHT_EYE_INNER = 39
LEFT_EYE_INNER = 42
LEFT_EYE_OUTER = 45

MOUTH_OUTER_LEFT = 48
MOUTH_OUTER_TOP = 51
MOUTH_OUTER_RIGHT = 54
MOUTH_OUTER_BOTTOM = 57

MOUTH_INNER_LEFT = 60
MOUTH_INNER_TOP = 62
MOUTH_INNER_RIGHT = 63
MOUTH_INNER_BOTTOM = 65


# ---------------------------------------------------------------------------
# Signal processing parameters (single-signal, primary VMO channel)
# ---------------------------------------------------------------------------
# Typical chewing frequency band (Hz). Literature: ~1.0-1.6 Hz typical.
CHEW_FREQ_LOW = 0.5
CHEW_FREQ_HIGH = 3.0

# Sliding window length for online analysis (seconds)
ONLINE_WINDOW_SEC = 8.0

# Minimum gap between detected chews (seconds) - prevents double-counting
MIN_CHEW_INTERVAL_SEC = 0.25

# Peak prominence as a fraction of signal std (relative threshold)
PEAK_PROMINENCE_RATIO = 0.6

# Absolute minimum peak prominence (in IOD ratio units).
# Prevents tiny lip jitter / tracking noise from being counted at rest.
MIN_ABSOLUTE_PROMINENCE = 0.015

# Lateral deviation threshold (fraction of interocular distance)
LATERAL_THRESHOLD = 0.05


# ---------------------------------------------------------------------------
# Dual-signal validation parameters (NEW)
# ---------------------------------------------------------------------------
# Enable dual-signal verification (VMO peak must be confirmed by mouth_open peak).
# Set to False to fall back to single-signal mode.
DUAL_SIGNAL_ENABLED = True

# Time window (seconds) within which the OSF mouth_open signal must also peak.
# A real chew should produce concurrent peaks in both signals; jitter does not.
DUAL_SIGNAL_TIME_WINDOW_SEC = 0.20

# Minimum prominence on the mouth_open channel for confirmation.
# mouth_open is a different scale from VMO; tune separately.
# (OSF's mouth_open is roughly in [0, 1] range.)
DUAL_SIGNAL_MO_PROMINENCE = 0.05

# Minimum cross-correlation between VMO and mouth_open over recent window.
# If correlation drops below this, dual-signal validation is bypassed
# (e.g. when OSF feature is unavailable / stuck at zero).
DUAL_SIGNAL_MIN_CORRELATION = 0.2


# ---------------------------------------------------------------------------
# Tracker confidence thresholds
# ---------------------------------------------------------------------------
MIN_LANDMARK_CONFIDENCE = 0.5

MIN_FACE_SUCCESS_CONFIDENCE = 0.5


# ---------------------------------------------------------------------------
# UI parameters
# ---------------------------------------------------------------------------
PANEL_WIDTH = 380
PLOT_HEIGHT = 160
FPS_DISPLAY_ALPHA = 0.9
