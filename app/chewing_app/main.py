"""
Chewing safety app: analysis screen (researcher) + kid screen (subject), one webcam.

Pipeline per frame (main thread, ~15 ms):
    camera thread -> MediaPipe FaceLandmarker (478 pts, jawOpen) -> θ ratio -> PinnWorker (thread: GRU-PINN F̂,
    chew troughs, intake = new bite, CLIP food at intake, force-corrected target) -> Guidance FSM
    -> analysis screen;  kid screen + audio run in their own processes.
The original VMO chew detector (chewing_analyzer) runs alongside as a cross-check and still writes its CSVs.

    python main.py                       # webcam 0, mirror, both windows
    python main.py --kid-fullscreen      # kid screen full screen (second monitor / phone mirror)
    python main.py --no-clip             # food tier by keys 1-5 instead of CLIP
    python main.py --pinn-model model_v042.pt     # the earlier model (default now: model_v043.pt, with the face length measured on the person)
    python main.py --video clip.mp4

Keys (analysis window): q quit · r reset · g guidance on/off · 1-5 food hardness tier · +/- target · s save · p timing
Keys (kid window):      q quit · f fullscreen · n show number
Caregiver window:       buttons (mouse / touch) -> a situation on the subject screen + its sentence; meal start / end; guidance on/off
"""
from __future__ import annotations

import argparse
import multiprocessing as mp
import sys
import time
from collections import deque
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / 'chewing_analyzer'))

from core.feature_extractor import FeatureExtractor          # noqa: E402
from core.chew_detector import ChewDetector                  # noqa: E402
from core.metrics import MetricsAggregator                   # noqa: E402
from io_utils.recorder import SessionRecorder                # noqa: E402
from mp_tracker import MediaPipeTracker                      # noqa: E402
from pinn_worker import PinnWorker                           # noqa: E402
from guidance import Guidance, MouthQuiet                    # noqa: E402
from analysis_screen import AnalysisScreen                   # noqa: E402
from workers import CameraThread, MeasureThread, kid_screen_proc, audio_proc, food_proc, food_box_proc   # noqa: E402

from voice_lines import LINES as VOICE, CUE_REPEAT_S
PROMPTS = {k: VOICE[k] for k in ('more', 'slow', 'ok', 'great')}


def parse():
    p = argparse.ArgumentParser()
    src = p.add_mutually_exclusive_group()
    src.add_argument('--camera', type=int, default=0)
    src.add_argument('--video', type=str)
    p.add_argument('--width', type=int, default=1280)
    p.add_argument('--height', type=int, default=720)
    p.add_argument('--no-mirror', action='store_true')
    p.add_argument('--no-face-scale', action='store_true', help='do not measure the forehead-nose length on the person (face_scale.py); use 88 mm')
    p.add_argument('--pinn-model', type=str, default='model_v043.pt', help='file in chewing_app/pinn/ (scale and fps profile: pinn/rt_chew.py MODEL_PROFILES)')
    p.add_argument('--spoon-ml', type=float, default=12.0)
    p.add_argument('--no-clip', action='store_true', help='no CLIP food classifier (keys 1-5 set the tier)')
    p.add_argument('--yolo', action='store_true', help='also run YOLOv8n spoon/bowl boxes (extra CPU)')
    p.add_argument('--target', type=int, default=None, help='fixed target chews per bite (overrides planner)')
    p.add_argument('--repeat-sec', type=float, default=3.0, help='how often "더 씹어야 해" is repeated')
    p.add_argument('--gap-sec', type=float, default=2.5, help='no-chew gap that ends a bite (swallow)')
    p.add_argument('--guidance-off', action='store_true', help='start in phase-1 mode (measure only)')
    p.add_argument('--no-sound', action='store_true')
    p.add_argument('--no-kid', action='store_true')
    p.add_argument('--kid-style', choices=['vec4', 'vec2', 'web4', 'web2', 'web5', 'live', 'draft4', 'draft2', 'legacy'], default='vec4',
                   help='user screen: live = drawn in code (smooth, follows the live signals); draft4/draft2 = Figma frame clips; legacy = old face sheet')
    p.add_argument('--kid-web-port', type=int, default=8770, help='--kid-style web4 / web2: the face kit page is served on this port of this PC only (web_kid.py, facekit/)')
    p.add_argument('--kid-no-browser', action='store_true', help='--kid-style web4 / web2: do not open the browser window (open http://127.0.0.1:<port>/live.html yourself)')
    p.add_argument('--stop-file', type=str, default=None, help='end the session (closing the logs) as soon as this file exists: how mealo_server.py stops a meal')
    p.add_argument('--kid-swallow-prompt', action='store_true', help='show the "삼켜도 돼요" cue when the chew target is reached (off by default)')
    p.add_argument('--age', type=float, default=None, help='subject age in years -> reference chew model (pinn/norm_model.py)')
    p.add_argument('--sex', choices=['M', 'F'], default=None)
    p.add_argument('--person', type=str, default=None, help='id of the person: people/<id>.json keeps age, sex and their own chewing-force baseline between meals')
    p.add_argument('--menu', type=str, default=None, help='meal-plan text file; today''s items become the food candidates (menu.py)')
    p.add_argument('--date', type=str, default=time.strftime('%Y-%m-%d'), help='date to look up in --menu')
    p.add_argument('--pace-sec', type=float, default=5.0, help='(not used for the cues any more; kept for the summary)')
    p.add_argument('--bite-interval-sec', type=float, default=15.0, help='shortest acceptable time from one intake to the next (15 s: rapid-eating treatment literature)')
    p.add_argument('--meal-end-sec', type=float, default=120.0, help='no intake and no chew for this long ends the meal')
    p.add_argument('--screen1', choices=['new', 'legacy'], default='new', help='researcher screen: new = video | jaw + body | metrics band')
    p.add_argument('--no-food-boxes', action='store_true', help='do not look for the menu foods in the picture (boxes on the researcher screen)')
    p.add_argument('--food-box-every', type=float, default=2.0, help='seconds between two food detections (each takes about 0.4 s in its own process; at 1.0 the live loop fell from 30 to 17-23 fps)')
    p.add_argument('--food-refs', type=str, default=None, help='json {t, foods: {menu label: [boxes]}, other: [boxes]}: boxes a person pointed at on the picture at time t -> reference pictures of today''s foods (which food is in a mouthful) and fixed food boxes')
    p.add_argument('--food-id', choices=['new', 'old'], default='old', help='how the food of a mouthful is decided: new = where the eating hand took it (bite_source.py), old = boxes + pictures (food_boxes.BiteFood)')
    p.add_argument('--mark-foods', action='store_true', help='at the start, drag a box around each menu food on the first picture (saved to <out>_refs.json and used like --food-refs)')
    p.add_argument('--hide-food-boxes', action='store_true', help='do not draw the food boxes and labels on the researcher screen (they are still used inside)')
    p.add_argument('--utensil-every', type=float, default=0.5, help='seconds between two looks for the spoon / chopsticks (0 = off)')
    p.add_argument('--screen1-band', choices=['instrument', 'classic'], default='instrument', help='metrics under the video: instrument = light-grey instrument style + detail rows, classic = the earlier dark band')
    p.add_argument('--no-dense-mesh', action='store_true', help='draw every third face point instead of the whole face mesh on the video')
    p.add_argument('--no-pose', action='store_true', help='no upper-body tracking on the researcher screen')
    p.add_argument('--snapshot-at', type=float, default=0, help='save the researcher screen at this time [s] to <out>_screen1.png')
    p.add_argument('--screen1-every', type=int, default=2, help='redraw the researcher screen panels on every Nth camera frame (the video and the measuring run on every frame)')
    p.add_argument('--no-hand', action='store_true', help='no hand tracking (intake = mouth opening only, as before)')
    p.add_argument('--kid-fullscreen', action='store_true')
    p.add_argument('--no-caregiver', action='store_true', help='no caregiver button window')
    p.add_argument('--kid-size', type=int, nargs=2, default=[1280, 800])
    p.add_argument('--show-number', action='store_true')
    p.add_argument('--display-width', type=int, default=960)
    p.add_argument('--out', type=str, default=str(HERE / 'sessions' / time.strftime('session_%Y%m%d_%H%M%S')))
    p.add_argument('--duration', type=float, default=0)
    p.add_argument('--loop-video', action='store_true', help='with --video: start the file again when it ends (long-run tests)')
    p.add_argument('--perf-log', action='store_true', help='write <out>_perf.csv every 10 s: frame rate, time per stage, memory')
    p.add_argument('--snapshot', action='store_true')
    return p.parse_args()


def main():
    a = parse()
    cap = cv2.VideoCapture(a.video) if a.video else cv2.VideoCapture(a.camera, cv2.CAP_DSHOW)
    if not a.video:
        cap.set(cv2.CAP_PROP_FOURCC, cv2.VideoWriter_fourcc(*'MJPG'))
        cap.set(cv2.CAP_PROP_FRAME_WIDTH, a.width)
        cap.set(cv2.CAP_PROP_FRAME_HEIGHT, a.height)
        cap.set(cv2.CAP_PROP_FPS, 30)
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
    ok, frame = cap.read()
    if not ok:
        raise RuntimeError('camera/video not readable')
    h, w = frame.shape[:2]
    print(f'[info] capture {w}x{h}')
    mirror = not a.no_mirror and not a.video

    # ---- worker processes ----
    quit_evt = mp.Event()
    kid_q = mp.Queue(maxsize=8)
    kid_p = None
    kid_perf = mp.Array('d', 2)
    if not a.no_kid:
        if a.kid_style in ('web4', 'web2', 'web5'):               # the face kit in a browser window (72 situations, generated transitions)
            from web_kid import web_kid_proc
            kid_p = mp.Process(target=web_kid_proc, args=(kid_q, quit_evt, a.kid_style, a.kid_swallow_prompt, a.kid_web_port, not a.kid_no_browser), daemon=True)
        else:
            kid_p = mp.Process(target=kid_screen_proc, args=(kid_q, quit_evt, tuple(a.kid_size), a.kid_fullscreen, a.show_number, a.kid_style, a.kid_swallow_prompt, kid_perf), daemon=True)
        kid_p.start()
    au_q = mp.Queue(maxsize=16)
    au_p = mp.Process(target=audio_proc, args=(au_q, not a.no_sound), daemon=True)
    au_p.start()
    food_in = food_out = food_p = None
    if a.yolo:
        food_in, food_out = mp.Queue(maxsize=2), mp.Queue(maxsize=8)
        food_p = mp.Process(target=food_proc, args=(food_in, food_out, 0.35, 1.0), daemon=True)
        food_p.start()

    def say(text, key, interval, flush=False):
        try:
            au_q.put_nowait(('say', text, key, interval, flush))
        except Exception:
            pass

    def play(name):
        try:
            au_q.put_nowait(('play', name))
        except Exception:
            pass

    tracker = MediaPipeTracker(w, h)
    extractor = FeatureExtractor()
    detector = ChewDetector(estimated_fps=30.0)
    agg = MetricsAggregator()
    profile = classes = mres = None
    import json as _json_plan
    import prep                                           # preparation stage: who + today's menu -> tracking candidates + per-gram reference
    person = prep.load_person(a.person, a.age, a.sex)
    if person.get('age') is not None or person.get('sex') is not None:
        sys.path.insert(0, str(HERE / 'pinn'))
        import norm_model
        profile = norm_model.Profile(person.get('age'), person.get('sex'))
    if a.menu:
        import json as _json
        import menu as menu_mod
        mres = menu_mod.candidates(a.menu, a.date, _json.loads((HERE / 'food_db.json').read_text(encoding='utf-8'))['foods'])
        classes = mres['classes']
    pinn = PinnWorker(HERE / 'pinn' / a.pinn_model, spoon_ml=a.spoon_ml, use_clip=not a.no_clip, profile=profile, classes=classes)
    if mres and mres.get('class_refs'):                    # today's menu decides which literature food stands for each camera class
        import food_planner as _fp
        for c, v in mres['class_refs'].items():
            if c in _fp.FOOD_REF:
                _fp.FOOD_REF[c] = {**_fp.FOOD_REF[c], 'ref': v['ref']}
        pinn.rt.planner.reset_portion()
    if person.get('force_baseline') and person.get('force_model') == a.pinn_model:      # this person's usual force, only if it was measured with the same model (forces of different models are not on one scale)
        pinn.rt.planner.F_ref = float(person['force_baseline'])
    elif person.get('force_baseline'):
        print('[person] force baseline was measured with', person.get('force_model', 'an earlier model'), '-> not used, starts again with', a.pinn_model)
        person['force_baseline'] = None                     # earlier meals stay in the file; prep.save_session builds the baseline from meals of the same model only
    from face_scale import FaceScale
    face_scale = None if a.no_face_scale else FaceScale()
    if face_scale is not None and person.get('face_mm'):   # measured at an earlier meal: use it from the first frame, measure again anyway
        pinn.set_face_mm(float(person['face_mm']))
    plan = prep.build_plan(person, classes, pinn.db['foods'], mres, a.spoon_ml)
    print(prep.text(plan))
    from meal_session import MealSession
    meal = MealSession(pace_s=a.pace_sec, end_gap_s=a.meal_end_sec, bite_irt_s=a.bite_interval_sec)
    hand = None
    if not a.no_hand:
        from hand_tracker import HandTracker              # run inline every HAND_EVERY_S (50-90 ms each); intake needs a hand near the mouth
        try:
            hand = HandTracker()
        except Exception as e:
            print('[warn] hand tracking off:', e)
    HAND_EVERY_S = 0.2
    fb_fast_until = 30.0
    fb_in = fb_out = fb_p = fb_track = None; fb_last = -1e9                 # menu foods in the picture: detector process + tracker here
    if not a.no_food_boxes:
        import food_boxes as fbx
        if fbx.MODEL.exists():
            fb_in, fb_out, fb_bite, fb_ut = mp.Queue(maxsize=2), mp.Queue(maxsize=16), mp.Queue(maxsize=4), mp.Queue(maxsize=1); approach = []; recent_fr = []
            fb_p = mp.Process(target=food_box_proc, args=(fb_in, fb_out, fbx.labels_from_menu(mres), fb_bite, fb_ut), daemon=True); fb_p.start()
            fb_track = fbx.BoxTracker(); fb_labels = fbx.labels_from_menu(mres); bite_food = fbx.BiteFood(fb_labels); held = fbx.HeldFood(fb_labels)
            ut = fbx.UtensilTracker(); ut_last = -1e9; ut_seen = {}; fb_setup = dict(items=[], missing=[], containers=[], n=0)
            fb_refs = __import__('json').loads(Path(a.food_refs).read_text(encoding='utf-8')) if a.food_refs else None; fb_refs_sent = False
            if a.mark_foods:                                 # a person points at today's foods: one box per menu food, Enter = done, c = this food is not on the table
                from textdraw import put_text as _pt
                sc_m = min(1.0, 1280 / w); fb_refs = dict(t=0.0, foods={}, other=[])
                for l_, v_ in fb_labels.items():
                    if v_.get('kind') != 'food':
                        continue
                    im_ = cv2.resize(frame, None, fx=sc_m, fy=sc_m); _pt(im_, f'"{l_}" 을(를) 끌어서 네모로 표시 → Enter   (없으면 c)', (12, 10), size=24, color_bgr=(0, 255, 255), bold=True)
                    x_, y_, bw_, bh_ = cv2.selectROI('mark foods', im_, showCrosshair=False)
                    if bw_ > 8 and bh_ > 8:
                        fb_refs['foods'][l_] = [[x_ / sc_m, y_ / sc_m, (x_ + bw_) / sc_m, (y_ + bh_) / sc_m]]
                cv2.destroyWindow('mark foods'); Path(a.out).parent.mkdir(parents=True, exist_ok=True)
                Path(a.out + '_refs.json').write_text(__import__('json').dumps(fb_refs, ensure_ascii=False, indent=1), encoding='utf-8'); print('[음식 표시]', list(fb_refs['foods']))
            src = None; src_seen = None
            if a.food_id == 'new':
                import bite_source
                src = bite_source.BiteSource(fb_labels)

            def lock_boxes():                                # the setup check's boxes; foods a person pointed at replace its food boxes and stay fixed
                if not fb_refs_sent:
                    fb_track.lock(fb_setup); return
                fb_track.lock(dict(items=[dict(label=l_, kind='food', box=tuple(b_), score=1.0, status='confirmed', pinned=True) for l_, bs_ in fb_refs['foods'].items() if l_ in fb_labels for b_ in bs_]
                                   + [i_ for i_ in fb_setup['items'] if i_['kind'] != 'food'], missing=[], containers=fb_setup.get('containers', []), n=0))
                fb_track.summary = ['세팅: 사람이 짚은 음식 ' + ', '.join(l_ for l_ in fb_refs['foods'] if l_ in fb_labels)]
        else:
            print('[food boxes] model file missing:', fbx.MODEL.name)
    pose = None
    if a.screen1 == 'new' and not a.no_pose:
        from pose_tracker import PoseTracker
        try:
            pose = PoseTracker()
        except Exception as e:
            print('[warn] pose tracking off:', e)
    from aux_worker import AuxWorker                      # hand + body on their own thread
    aux = AuxWorker(hand, pose, HAND_EVERY_S) if (hand is not None or pose is not None) else None
    rs = None
    if a.screen1 == 'new':
        from research_screen import ResearchScreen
        rs = ResearchScreen(w, h, dense_mesh=not a.no_dense_mesh, band=a.screen1_band)      # the look of the review videos (2026-11-18) is now the live look
    shot_done = False
    panel = None
    if not a.no_caregiver:
        from caregiver_panel import CaregiverPanel
        panel = CaregiverPanel()
    care_log = None                                   # <out>_caregiver.csv, opened at the first press
    call, call_seq = None, 0
    guid = Guidance(gap_sec=a.gap_sec, guidance_on=not a.guidance_off)
    mouth_quiet = MouthQuiet(window=a.gap_sec)
    from meal_session import DrinkDetector
    drink = DrinkDetector()
    lip = None
    ana = AnalysisScreen(w, h)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out + '_plan.json').write_text(_json_plan.dumps(plan, ensure_ascii=False, indent=1), encoding='utf-8')
    rec = SessionRecorder(Path(a.out)); rec.open()
    bite_log = open(a.out + '_bites.csv', 'w', encoding='utf-8-sig')
    bite_log.write('idx,t_start,t_end,chews,target,food,tier,force_median_N,factor,reached,ended_by\n')

    if fb_track is not None:                              # the food detector must be ready before the meal starts (its text side takes 15 s or more to load)
        print('[food boxes] 준비 중 ...'); _tw = time.perf_counter()
        try:
            m0 = fb_out.get(timeout=180)
            if m0.get('available') is False:
                print('[food boxes] off:', m0.get('error')); fb_track = None
            else:
                print(f'[food boxes] 준비 끝 ({time.perf_counter() - _tw:.0f}초)')
        except Exception:
            print('[food boxes] 준비가 늦다: 먼저 시작한다')
    cam = CameraThread(cap, pace_fps=(cap.get(cv2.CAP_PROP_FPS) or 30.0) if a.video else 0.0, loop=bool(a.video and a.loop_video))      # started here, not earlier: a video file used to run on during the loading above, so t = 0 was several seconds into the file
    cv2.namedWindow('Chewing Analyzer', cv2.WINDOW_NORMAL)
    t0 = time.perf_counter(); last = t0; fps = 0.0
    import json as _json2                                # this PC's clock at t = 0: lets other recordings (EMG) be put on the same time axis
    Path(a.out + '_clock.json').write_text(_json2.dumps(dict(epoch_at_t0=time.time(), source='video' if a.video else 'camera',
                                                           note='t in the logs = seconds after this instant (live camera). For a video file the video itself has no clock: give the epoch of its first frame by hand.')), encoding='utf-8')
    def _face_mm(fmm):
        pinn.set_face_mm(fmm); person['face_mm'] = round(fmm, 1); print('[info] face length measured: %.1f mm' % fmm)
    def _scale_done(t_):
        Path(a.out + '_scale.json').write_text(_json2.dumps(dict(face_scale.info(), model=a.pinn_model, t_done=round(t_, 2)), ensure_ascii=False, indent=1), encoding='utf-8')
    meas = MeasureThread(cam, tracker, pinn, t0, mirror, PinnWorker.ratio_from_pts, aux=aux, face_scale=face_scale, on_face_mm=_face_mm, on_scale_done=_scale_done)
    from types import SimpleNamespace
    peaks = deque(maxlen=80)
    guidance_on = not a.guidance_off
    prev_state = 'idle'
    chew_seq = 0
    lat_base = None
    last_seq = -1
    last_food_submit = 0.0
    food_dets = []
    last_shot = None
    timings = deque(maxlen=300)
    timing_txt = ''
    snap = pinn.snapshot()
    last_pinn_chews = 0
    intake_seq = swallow_seq = 0
    prev_cue_voice = None
    last_bite_idx = 0
    STAGES = ('face', 'vmo', 'hand', 'push', 'logic', 'render', 'show')
    frame_i = 0
    acc = dict.fromkeys(STAGES, 0.0); acc_n = 0; perf_t = 0.0; perf_f = None; kid_prev = (0.0, 0.0); worst = 0.0; meas_prev = (0, 0.0)
    if a.perf_log:
        import psutil
        me = psutil.Process()
        perf_f = open(a.out + '_perf.csv', 'w', encoding='utf-8-sig')
        perf_f.write('t,fps,worst_frame_ms,' + ','.join(s + '_ms' for s in STAGES) + ',aux_ms_per_run,kid_fps,kid_draw_ms,rss_main_mb,rss_children_mb,pinn_backlog,pinn_infer_ms,video_loops,measure_fps,measure_face_ms,measure_skipped\n')
    try:
        while not quit_evt.is_set():
            pk = meas.latest()                           # face, θ and the PINN feed run on MeasureThread for every camera frame
            if pk is None or pk['seq'] == last_seq:
                if a.video and cam.fails > 100:          # video file ended (was: waited forever)
                    break
                time.sleep(0.002)
                continue
            last_seq = pk['seq']
            frame, face, t = pk['frame'], pk['face'], pk['t']
            trk = SimpleNamespace(last_pts=pk['pts'], last_all_2d=pk['all2d'], last_blend=pk['blend'], last_matrix=pk['matrix'])      # this frame's landmarks (the tracker itself keeps changing)
            now = time.perf_counter()
            tA = time.perf_counter(); tp = tA

            # ---- landmarks -> VMO detector (cross-check); θ ratio -> PINN worker is done on MeasureThread
            feats = extractor.extract(face, t) if face is not None else None
            if feats is not None:
                lat_base = feats.jaw_lateral if lat_base is None else 0.98 * lat_base + 0.02 * feats.jaw_lateral
                feats.jaw_lateral -= lat_base
                rec.log_frame(feats)
            events = detector.update(feats)
            vsnap = detector.get_signal_snapshot()
            if events:
                agg.add_events(events); rec.log_events(events)
                for e in events:
                    peaks.append(e.t)
            agg.set_clock(0.0, t)
            metrics = agg.compute()
            hands_ = meas.pop_hand()                     # hand measurements since the last screen frame; the newest one counts here
            hd, hside = hands_[-1] if hands_ else (None, None)
            lp = trk.last_pts
            lip = pk['lip'] if lp is not None else None
            tq = time.perf_counter(); acc['vmo'] += tq - tp; tp = tq
            tB = time.perf_counter()

            # ---- PINN snapshot -> guidance
            snap = pinn.snapshot()
            if a.target:
                snap['needed'] = a.target
            lip_now = lip if (face is not None and trk.last_pts is not None) else None
            quiet = mouth_quiet.push(t, lip_now)
            drinking = drink.push(t, hd, None if lip_now is None else lip_now - mouth_quiet.lip_base.base, trk.last_blend.get('jawOpen') if face is not None else None)
            state = guid.update(t, snap, quiet=quiet, drinking=drinking, mouth=mouth_quiet); pinn.sync_guidance(guid, mouth_quiet.lip_base.base)
            if snap['total'] != last_pinn_chews:          # a new chew (θ trough) was confirmed
                chew_seq += snap['total'] - last_pinn_chews
                last_pinn_chews = snap['total']
                play('chew')
            if guid.just_started and snap['bite'] != last_bite_idx:        # real intake (not the missed-intake fallback)
                intake_seq += 1; last_bite_idx = snap['bite']
                if fb_track is not None and fb_track.locked:               # which menu food is this mouthful: from the food boxes the hand went to
                    if src is not None:                      # new: where the eating hand took it
                        bf = src.intake(t, fb_track.boxes()); fb_track.note = src.text(); bite_k = len(src.log) - 1
                        print(f"[한 입·새 방식] {t:.1f}s {bf['foods']} {bf['how']}  머문 시간 {bf['place']}  도구 길이(손바닥) {bf.get('tool')}")
                    else:
                        held_before = held.recent_foods(t); bf = bite_food.intake(t, held_before); fb_track.note = bite_food.text(); held.on_intake(t, bf['foods']); bite_k = len(bite_food.log) - 1
                        print(f'[한 입] {t:.1f}s', bf['foods'], bf['how'])
                    cand = [e[1] for e in sorted([e for e in approach if t - 2.0 <= e[0] <= t - 0.2 and 0.4 <= e[2] <= 2.8], key=lambda e: -e[2])[:3]]
                    fr3 = [e for e in recent_fr if t - 1.2 <= e[0] <= t - 0.4]; fr3 = fr3[::max(1, len(fr3) // 3)][:3]      # spoon method: the second before the intake
                    if cand or fr3:
                        try:
                            fb_bite.put_nowait((bite_k, cand, [(e[1], e[2], e[3], e[4] if (e[4] is not None and np.hypot(e[4][0] - e[2][0], e[4][1] - e[2][1]) < 2.0 * e[3]) else None) for e in fr3]))
                        except Exception:
                            pass
                    if bf['main'] and fb_labels[bf['main']].get('cls'):
                        pinn.rt.planner.apply_food(fb_labels[bf['main']]['cls'])
            if guid.just_ended is not None:
                b = guid.just_ended
                if b.reached and b.how_ended == 'swallow':
                    swallow_seq += 1
                bite_log.write(f'{b.idx},{b.t_start:.2f},{b.t_end:.2f},{b.chews},{b.target},{b.food},{b.tier},'
                               f'{b.force_median if b.force_median else ""},{b.factor:.2f},{int(b.reached)},{b.how_ended}\n')
                bite_log.flush()

            # ---- menu foods in the picture
            if fb_track is not None:
                if t - fb_last >= (0.4 if t < fb_fast_until else a.food_box_every):      # the setup check gets its looks 0.4 s apart
                    fb_last = t; sc_ = 640 / w
                    try:
                        fb_in.put_nowait((cv2.resize(frame, (640, int(h * sc_))), sc_))
                    except Exception:
                        pass
                if fb_refs is not None and not fb_refs_sent and t >= fb_refs.get('t', 0.0):      # reference pictures from this very picture
                    try:
                        fb_bite.put_nowait(('refs', frame.copy(), {l_: b_ for l_, b_ in fb_refs['foods'].items() if l_ in fb_labels}, fb_refs.get('other', []))); fb_refs_sent = True; lock_boxes()
                    except Exception:
                        pass
                if a.utensil_every > 0 and t - ut_last >= a.utensil_every:
                    ut_last = t; sc_ = 640 / w
                    try:
                        fb_ut.put_nowait((cv2.resize(frame, (640, int(h * sc_))), sc_, t))
                    except Exception:
                        pass
                while True:
                    try:
                        msg = fb_out.get_nowait()
                    except Exception:
                        break
                    if 'bite' in msg and isinstance(msg.get('k'), tuple):      # the look of a hand after an intake: empty or still holding
                        held.look(msg['k'][1], msg['bite'], msg.get('kind', 'text'))
                    elif 'bite' in msg and src is not None:  # new way: the look only fills in when no place was found
                        bf = src.appearance(msg['bite'], msg['k'], kind=msg.get('kind', 'text'))
                        if bf is not None:
                            fb_track.note = src.text(); print(f"[한 입·새 방식] 모습 확인 {bf['foods']} {bf['how']} {bf['appearance']}")
                            if bf['how'] == 'look' and msg['k'] == len(src.log) - 1 and fb_labels[bf['main']].get('cls'):
                                pinn.rt.planner.apply_food(fb_labels[bf['main']]['cls'])
                    elif 'bite' in msg:                     # the look of a mouthful is back: decide its food(s) again
                        bf = bite_food.appearance(msg['bite'], msg['k'], kind=msg.get('kind', 'text'))
                        if bf is not None:
                            fb_track.note = bite_food.text(); print(f"[한 입] 모습 확인 {bf['foods']} {bf['how']} {bf['appearance']}"); held.carry = [l for l in held.carry if l in bf['foods']] or list(bf['foods'][:1])
                            if msg['k'] == len(bite_food.log) - 1 and bf['main'] and fb_labels[bf['main']].get('cls'):
                                pinn.rt.planner.apply_food(fb_labels[bf['main']]['cls'])
                    elif 'setup' in msg:                      # the setup check is back: lock its boxes, say what was and was not found
                        fb_setup = msg['setup']; lock_boxes(); fb_fast_until = -1e9
                        for l_ in fb_track.summary:
                            print('[세팅]', l_)
                        __import__('json').dump(msg['setup'], open(a.out + '_setup.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
                    elif 'boxes' in msg:
                        fb_track.detections(msg['boxes'])
                    elif 'utensils' in msg:                   # found in a picture taken a moment ago; tied to the hand as it is now
                        ut.detections(t, msg['utensils'])
                        for k_, s_, _ in msg['utensils']:
                            ut_seen[k_] = ut_seen.get(k_, 0) + 1
                    elif 'refs' in msg:
                        print('[기준 사진]', msg['refs'])
                    elif 'note' in msg:
                        print('[food boxes]', msg['note'])
                    elif msg.get('available') is False:
                        print('[food boxes] off:', msg.get('error')); fb_track = None; break
                if fb_track is not None:
                    fb_track.step(frame)
                    p_ = pose.pts if pose is not None else None            # where the hands are now -> which food box they are at
                    hs_ = hand.last_hands if hand is not None else []       # the hand tracker's hands (21 points): the body tracker's hand points drift when covered
                    fl_ = float(np.linalg.norm(lp[10, :2] - lp[1, :2])) if (face is not None and trk.last_pts is not None) else 1.0
                    tips_ = []
                    if src is not None and hand is not None and hs_ is not src_seen and face is not None and trk.last_all_2d is not None:      # every NEW hand result
                        src_seen = hs_; Ls_ = np.asarray(trk.last_all_2d)[:, :2]; src.push(t, hs_, (Ls_[13] + Ls_[14]) / 2, float(np.linalg.norm(Ls_[10] - Ls_[1])) or 1.0)
                    if a.utensil_every > 0 and face is not None and trk.last_all_2d is not None:
                        La_ = np.asarray(trk.last_all_2d)[:, :2]; fa_ = float(np.linalg.norm(La_[10] - La_[1])) or 1.0; ma_ = (La_[13] + La_[14]) / 2
                        ut.hands(t, hs_, fa_); tips_ = ut.tips(t); fb_track.utensils = tips_
                        if tips_ and t - ut_seen.get('_print', -1e9) >= 2.0:
                            ut_seen['_print'] = t; print(f'[도구] {t:.1f}s', [(u_['kind'], u_['age']) for u_ in tips_])
                        if not recent_fr or t - recent_fr[-1][0] >= 0.1:
                            tp_ = min((u_['tip'] for u_ in tips_), key=lambda q_: (q_[0] - ma_[0]) ** 2 + (q_[1] - ma_[1]) ** 2, default=None)
                            recent_fr.append((t, frame, ma_, fa_, tp_)); recent_fr[:] = [e for e in recent_fr if e[0] > t - 1.6]
                    bite_food.update(t, (fbx.hand_points_h(hs_, reach=not tips_) + [u_['tip'] for u_ in tips_]) if hs_ else fbx.hand_points(p_), fb_track.boxes())
                    if face is not None and trk.last_all_2d is not None:
                        L2_ = np.asarray(trk.last_all_2d)[:, :2]
                        for sid_, bx_ in held.regions(t, hs_, fb_track.boxes(), float(np.linalg.norm(L2_[10] - L2_[1])) or 1.0, (L2_[13] + L2_[14]) / 2):
                            c2_ = fbx.crop_box(frame, bx_)
                            if c2_ is not None and getattr(held, '_check', False):       # only right after an intake (is the hand empty?): asking every second cost the live loop 5-10 fps
                                try:
                                    fb_bite.put_nowait((('held', sid_), [c2_]))
                                except Exception:
                                    pass
                    fb_track.held = held.shown(t); held.recent_foods(t)
                    if src is not None:
                        fb_track.held = []
                    if (p_ is not None or hs_) and face is not None and trk.last_all_2d is not None and t - (approach[-1][0] if approach else -1e9) >= 0.1:
                        L_ = np.asarray(trk.last_all_2d)[:, :2]; mth = (L_[13] + L_[14]) / 2; fn_ = float(np.linalg.norm(L_[10] - L_[1])) or 1.0
                        hp = fbx.hand_points_h(hs_, reach=False) if hs_ else fbx.hand_points(p_, reach=False)      # the picture between hand and mouth, kept for 2.5 s
                        if hp:
                            h_ = min(hp, key=lambda q_: (q_[0] - mth[0]) ** 2 + (q_[1] - mth[1]) ** 2); c_ = fbx.approach_crop(frame, h_, mth, fn_)
                            if c_ is not None:
                                approach.append((t, c_, float(np.hypot(h_[0] - mth[0], h_[1] - mth[1])) / fn_)); approach[:] = [e for e in approach if e[0] > t - 2.5]

            # ---- optional YOLO boxes
            if food_in is not None and now - last_food_submit > 1.0:
                scale = 416 / w
                try:
                    food_in.put_nowait((cv2.resize(frame, (416, int(h * scale))), scale))
                except Exception:
                    pass
                last_food_submit = now
            if food_out is not None:
                while True:
                    try:
                        msg = food_out.get_nowait()
                    except Exception:
                        break
                    if 'detections' in msg:
                        food_dets = msg['detections']

            # ---- voice
            if guidance_on and face is not None:
                if state == 'more':
                    say(PROMPTS['more'], 'more', a.repeat_sec)
                elif state == 'slow':
                    say(PROMPTS['slow'], 'slow', a.repeat_sec)
                elif state == 'ok' and prev_state != 'ok':
                    play('ok'); say(PROMPTS['ok'], 'ok', 1.0, True)
                elif state == 'great' and prev_state != 'great':
                    play('great'); say(PROMPTS['great'], 'great', 1.0, True)
            prev_state = state

            # ---- meal-level state -> cue for the user screen
            bl = trk.last_blend if face is not None else {}
            eyes = min(bl.get('eyeBlinkLeft', 0.0), bl.get('eyeBlinkRight', 0.0)) if bl else None
            cue = meal.update(t, face is not None, guid, snap, lip=lip if face is not None and trk.last_pts is not None else None, eyes_closed=eyes,
                              hand=hd, hand_side=hside, drinking=drinking)

            if guidance_on and cue and cue != prev_cue_voice and cue in VOICE:      # the situation on the user screen is also spoken
                say(VOICE[cue], 'cue:' + cue, CUE_REPEAT_S, True)
            prev_cue_voice = cue

            # ---- caregiver buttons
            if panel is not None:
                for b in panel.poll():
                    if care_log is None:
                        care_log = open(a.out + '_caregiver.csv', 'w', encoding='utf-8-sig'); care_log.write('t,button\n')
                    care_log.write(f'{t:.2f},{b.label}\n'); care_log.flush()
                    print(f'[caregiver] {t:.1f}s {b.label}')
                    if b.kind == 'guidance':
                        guidance_on = not guidance_on; guid.guidance_on = guidance_on
                        continue
                    if b.kind == 'meal_start':
                        meal.start(t)
                    elif b.kind == 'meal_end':
                        meal.finish(t)
                    call_seq += 1
                    call = (b.situation, b.seconds) if b.kind != 'clear' else None
                    if b.say:
                        say(b.say, 'caregiver', 0.5, True)
                panel.show(t, guidance_on, meal.phase)

            # ---- kid screen
            kid_state = state if guidance_on else ('idle' if face is not None else 'noface')
            try:
                kid_q.put_nowait(dict(state=kid_state, progress=guid.progress if guidance_on else 0.0, count=guid.count,
                                      target=guid.target, mouth=face.mouth_open if face is not None else 0.0,
                                      face=face is not None, chew_seq=chew_seq, intake_seq=intake_seq, swallow_seq=swallow_seq,
                                      cue=cue if guidance_on else None, call=call, call_seq=call_seq))
            except Exception:
                pass

            dt = max(now - last, 1e-6); fps = 0.9 * fps + 0.1 / dt; last = now
            tC = time.perf_counter()
            panels = last_shot is None or frame_i % max(1, a.screen1_every) == 0
            draw1 = panels or rs is not None            # new screen: the video is redrawn on every frame, the panels on every Nth
            frame_i += 1
            if not draw1:
                ana_img = last_shot
            elif rs is not None:
                ana_img = rs.render(frame, face, trk, hand.last_hands if hand is not None else None, pose, t, guid, snap, state, meal, cue, fps,
                                    guidance_on, timing_txt, panels=panels, food_boxes=None if a.hide_food_boxes else fb_track)
            else:
                ana_img = ana.render(frame, face, trk.last_all_2d, feats, metrics, fps, vsnap, list(peaks), guid, snap, food_dets, state,
                                     guidance_on, 'PHASE 2 guidance' if guidance_on else 'PHASE 1 measure only', timing_txt)
            if a.snapshot_at and not shot_done and t >= a.snapshot_at:
                shot_done = True
                cv2.imencode('.png', ana_img)[1].tofile(a.out + '_screen1.png')
            if draw1 and rs is None and a.display_width and a.display_width < w:
                sc = a.display_width / w
                ana_img = cv2.resize(ana_img, (int(ana_img.shape[1] * sc), int(ana_img.shape[0] * sc)), interpolation=cv2.INTER_AREA)
            tR = time.perf_counter()
            if draw1:
                cv2.imshow('Chewing Analyzer', ana_img)
            last_shot = ana_img
            tD = time.perf_counter()
            timings.append((tB - tA, tC - tB, tD - tC))

            k = cv2.waitKey(1) & 0xFF
            tE = time.perf_counter()
            acc['logic'] += tC - tB; acc['render'] += tR - tC; acc['show'] += tE - tR; acc_n += 1; worst = max(worst, tE - tA)
            if perf_f is not None and t - perf_t >= 10.0:
                kf, ks = kid_perf[0], kid_perf[1]; dk = kf - kid_prev[0]
                rss_c = sum(c.memory_info().rss for c in me.children(recursive=True)) / 1e6
                perf_f.write(f'{t:.0f},{acc_n / (t - perf_t):.1f},{worst * 1000:.0f},' + ','.join(f'{acc[s] / max(acc_n, 1) * 1000:.1f}' for s in STAGES)
                             + f',{(aux.busy_s / max(aux.runs, 1) * 1000 if aux else 0):.0f},{dk / (t - perf_t):.1f},{(ks - kid_prev[1]) / max(dk, 1) * 1000:.1f},{me.memory_info().rss / 1e6:.0f},{rss_c:.0f},'
                               f'{snap.get("backlog", 0)},{snap.get("infer_ms", 0):.1f},{cam.loops},{(meas.n - meas_prev[0]) / (t - perf_t):.1f},{(meas.face_s - meas_prev[1]) / max(meas.n - meas_prev[0], 1) * 1000:.1f},{meas.skipped}\n')
                perf_f.flush()
                acc = dict.fromkeys(STAGES, 0.0); acc_n = 0; perf_t = t; kid_prev = (kf, ks); worst = 0.0; meas_prev = (meas.n, meas.face_s)
            if k == ord('q'):
                break
            if a.stop_file and frame_i % 5 == 0 and Path(a.stop_file).exists():
                break
            elif k == ord('r'):
                agg = MetricsAggregator(); guid.reset(); peaks.clear(); print('[info] reset (PINN counters keep running)')
            elif k == ord('b'):
                meal.start(t); print('[info] meal start (manual)')
            elif k == ord('e'):
                meal.finish(t); print('[info] meal end (manual)')
            elif k == ord('f') and fb_track is not None:          # look at the table again (setup check)
                try:
                    fb_in.put_nowait('setup'); fb_fast_until = t + 30.0
                except Exception:
                    pass
            elif k == ord('g'):
                guidance_on = not guidance_on; guid.guidance_on = guidance_on; print('[info] guidance', guidance_on)
            elif k in [ord(str(d)) for d in range(1, 6)]:
                pinn.set_food_tier(int(chr(k))); print('[info] food tier', chr(k))
            elif k in (ord('+'), ord('=')):
                a.target = (a.target or guid.target) + 1
            elif k == ord('-'):
                a.target = max(3, (a.target or guid.target) - 1)
            elif k == ord('s'):
                rec.write_summary(metrics); pinn.save_log(a.out + '_pinn.csv'); print('[info] saved')
            elif k == ord('p'):
                tt = np.array(timings) * 1000
                timing_txt = f'{tt[:, 0].mean():.0f}/{tt[:, 1].mean():.0f}/{tt[:, 2].mean():.0f} ms'
                print('[timing ms] track+vmo+push', timing_txt, 'fps', round(fps, 1))
            if a.duration and t > a.duration:
                break
    except KeyboardInterrupt:
        pass
    finally:
        quit_evt.set()
        meas.close(); cam.close(); cap.release(); cv2.destroyAllWindows()
        agg.set_clock(0.0, time.perf_counter() - t0)
        rec.write_summary(agg.compute(), rejection_stats=detector.rejection_stats); rec.close(); bite_log.close()
        if care_log is not None:
            care_log.close()
        try:
            pl = pinn.rt.planner; person['force_model'] = a.pinn_model
            fpath = prep.save_session(person, list(pl.hist_bite_median), int(snap.get('bite', 0)), int(snap.get('total', 0)), sorted({h[1] for h in pl.history}))
            if fpath:
                print('[person] saved', fpath)
        except Exception as e:
            print('[person] not saved:', e)
        if perf_f is not None:
            perf_f.close()
        try:
            pinn.save_log(a.out + '_pinn.csv')
        except Exception as e:
            print('[pinn] log failed:', e)
        pinn.close()
        if aux is not None:
            aux.close()
        if hand is not None:
            hand.close()
        if pose is not None:
            pose.close()
        for q, p, msg in ((au_q, au_p, ('quit',)), (food_in, food_p, 'quit'), (fb_in, fb_p, 'quit')):
            if q is not None:
                try:
                    q.put_nowait(msg)
                except Exception:
                    pass
        if fb_p is not None:                              # pictures still waiting in these queues must not hold up the exit (it hung there)
            for q_ in (fb_in, fb_bite, fb_ut):
                q_.cancel_join_thread()
        for p in (kid_p, au_p, food_p, fb_p):
            if p is not None:
                p.join(timeout=2.0)
                if p.is_alive():
                    p.terminate()
        tracker.close()
        if timings:
            tt = np.array(timings) * 1000
            print(f'[timing ms] track+vmo+push {tt[:, 0].mean():.1f}  logic {tt[:, 1].mean():.1f}  render+show {tt[:, 2].mean():.1f}  fps {fps:.1f}')
        if a.snapshot and last_shot is not None:
            cv2.imencode('.png', last_shot)[1].tofile(a.out + '_analysis.png')      # imwrite fails silently on non-ASCII paths
        print('[done]', a.out)


if __name__ == '__main__':
    mp.freeze_support()
    main()
