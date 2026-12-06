"""Offline end-to-end check: recorded θ (60 fps, rad) -> PinnWorker (sync) -> Guidance, no camera, no pacing.
    python replay_test.py pinn/porridge_theta60.npy [--tier 1] [--gap 2.5]
Reference (chewpinn_rt README, same model): porridge 516 chews, F̂ peak median ~33 N."""
import sys, time, argparse
from pathlib import Path
import numpy as np
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from pinn_worker import PinnWorker
from guidance import Guidance

ap = argparse.ArgumentParser()
ap.add_argument('theta'); ap.add_argument('--model', default='model_v043.pt'); ap.add_argument('--face-mm', type=float, default=None, help='forehead-nose length to apply (as face_scale.py would)'); ap.add_argument('--tier', type=int, default=1)
ap.add_argument('--gap', type=float, default=2.5)
a = ap.parse_args()

th = np.load(a.theta).astype(np.float64)
ratio = th * 100.0 / 55.0
pw = PinnWorker(HERE / 'pinn' / a.model, use_clip=False, sync=True)
g = Guidance(gap_sec=a.gap)
pw.set_food_tier(a.tier)
if a.face_mm: print('face length', a.face_mm, 'mm applied:', pw.set_face_mm(a.face_mm), 'K', round(pw.rt.K, 3))
states = []; prev = None; t0 = time.perf_counter(); infer = []
for i in range(0, len(ratio), 2):             # 30 fps like the webcam
    t = i / 60.0
    pw.push(t, float(ratio[i]))
    snap = pw.snapshot()
    if snap['infer_ms'] and (not infer or infer[-1] != snap['infer_ms']):
        infer.append(snap['infer_ms'])
    st = g.update(t, snap)
    if st != prev:
        states.append((round(t, 1), st, g.count, g.target)); prev = st
    if g.just_ended is not None:
        b = g.just_ended
        print(f'bite {b.idx:2d}  {b.t_start:6.1f}-{b.t_end:6.1f}s  chews {b.chews:2d} / target {b.target:2d}  '
              f'F_med {b.force_median if b.force_median else float("nan"):5.1f} N  factor {b.factor:.2f}  '
              f'{"REACHED" if b.reached else "early"}  by {b.how_ended}')
snap = pw.snapshot()
F = [f for _, f in pw.rt.state.all_forces]
print(f'\nsignal {len(th)/60:.0f} s processed in {time.perf_counter()-t0:.0f} s; PINN total chews {snap["total"]} (ref 516), '
      f'intakes {snap["bite"]}, F̂ peak median {np.median(F):.1f} N (ref ~33), infer mean {np.mean(infer):.0f} ms, F_ref {snap["F_ref"]}')
reached = sum(1 for b in g.bites if b.reached)
print(f'guidance bites {len(g.bites)}: reached {reached}, early {len(g.bites) - reached}')
print('state transitions (first 24):')
for s in states[:24]:
    print('  ', s)
