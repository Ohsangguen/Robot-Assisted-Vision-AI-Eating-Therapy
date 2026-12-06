"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { LiveFace, type FaceCall, type FaceStyle } from "./LiveFace";
import { VideoPicker, rememberVideo, type Video } from "./VideoPicker";
import s from "./contact.module.css";

type Screen = 1 | 2 | 3 | 4;

const SCREENS: { id: Screen; label: string; hint: string }[] = [
  { id: 1, label: "화면 1", hint: "측정 앱의 연구자 화면" },
  { id: 2, label: "화면 2", hint: "캐릭터 절반, 입·턱 모델 절반" },
  { id: 3, label: "화면 3", hint: "캐릭터만" },
  { id: 4, label: "영상", hint: "유튜브를 보면서 먹기: 살펴야 할 때만 캐릭터가 영상 위에 나왔다 사라진다" },
];
/** Situations that leave the video alone. Anything else (slow down, swallowed too early, a caregiver's call ...) brings the character up. */
const CALM = new Set(["대기", "씹기 양쪽", "잘 씹는 중", "얼굴 놓침", "식사 시작"]);
const SHOW_AT_LEAST_MS = 3000;
const HIDE_AFTER_MS = 1200;
/** The video the eater watches. The player is told to pause while the character is up, and to go on after. */
function WatchVideo({ video, paused, onPick }: { video: Video | null; paused: boolean; onPick: (v: Video) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func: paused ? "pauseVideo" : "playVideo", args: [] }), "*");
  }, [paused]);
  if (!video) return <VideoPicker onPick={onPick} />;
  const query = `playsinline=1&enablejsapi=1&rel=0&autoplay=1${video.list ? `&list=${encodeURIComponent(video.list)}` : ""}`;
  return (
    <iframe
      ref={frame}
      className={s.liveVideo}
      src={`https://www.youtube-nocookie.com/embed/${video.id}?${query}`}
      title="식사하면서 보는 영상"
      allow="autoplay; encrypted-media; picture-in-picture"
      allowFullScreen
    />
  );
}
const CHARACTERS: { id: FaceStyle; label: string }[] = [
  { id: "s5", label: "캐릭터 1" },
  { id: "s2", label: "캐릭터 2" },
  { id: "s4", label: "캐릭터 3" },
];
/** The caregiver buttons of the measurement app (caregiver_panel.py), without the swallow prompt: [situation, seconds held]. */
const CALLS: [string, number][] = [
  ["식사 시작", 3],
  ["식사 끝", 4],
  ["멈춰", 4],
  ["천천히", 4],
  ["한 입이 커요", 4],
  ["아직이에요", 4],
  ["꼭꼭", 4],
  ["반대쪽으로", 4],
  ["입 다물고", 4],
  ["입 안 확인", 5],
  ["물 한 모금", 4],
  ["조금 남았어요", 3],
  ["칭찬", 3],
];
/** Parts of the researcher screen (1440 x 864) shown beside the character: [x, y, width, height]. */
const JAW_PANEL = [960, 0, 480, 310];
const CHEW_CHART = [590, 572, 850, 196];

function Crop({ src, box, alt }: { src: string; box: number[]; alt: string }) {
  const [x, y, w, h] = box;
  const style: CSSProperties = { width: `${(1440 / w) * 100}%`, transform: `translate(${(-x / 1440) * 100}%, ${(-y / 864) * 100}%)` };
  return (
    <div className={s.liveCrop} style={{ aspectRatio: `${w} / ${h}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} style={style} />
    </div>
  );
}

/** A phone or tablet lying on its side: the live screen then takes the whole display by itself. */
const TURNED = "(orientation: landscape) and (pointer: coarse)";
const watchTurned = (f: () => void) => {
  const m = window.matchMedia(TURNED);
  m.addEventListener("change", f);
  return () => m.removeEventListener("change", f);
};
const isTurned = () => window.matchMedia(TURNED).matches;

/**
 * The running measurement app (scripts/analysis/stream_main.py, reached at `base`) shown three ways: 1 its live researcher screen,
 * 2 the character beside the app's mouth and jaw models, 3 the character alone. The character follows the app;
 * the controller holds a chosen situation on it for a few seconds, like the app's caregiver buttons. 4 a YouTube video to watch
 * while eating: measuring goes on, and the character covers the video only while something needs attention.
 * `children` go under the screen, right-aligned (the stop button). `first`: the screen shown at the start (3 on the phone that films the eater).
 */
export function LiveScreens({ base, first = 1, children }: { base: string; first?: Screen; children?: ReactNode }) {
  const [screen, setScreen] = useState<Screen>(first);
  const [character, setCharacter] = useState<FaceStyle>("s5");
  const [controller, setController] = useState(false);
  const [call, setCall] = useState<FaceCall | null>(null);
  const [shown, setShown] = useState("대기");
  const stream = `${base}/screen.mjpg`;
  // screen 4: the character comes up over the video while something needs attention, and leaves a little after it is over
  const [video, setVideo] = useState<Video | null>(null);
  const [alerting, setAlerting] = useState(false);
  const [pauseOnAlert, setPauseOnAlert] = useState(true);
  const [fullPick, setFull] = useState(false);
  const turned = useSyncExternalStore(watchTurned, isTurned, () => false);
  const full = fullPick || turned;
  const [menu, setMenu] = useState(false); // whole-display mode hides the controls until asked for
  const alert = useRef({ since: 0, hide: 0 });
  const onShown = (name: string) => {
    setShown(name);
    window.clearTimeout(alert.current.hide);
    if (!CALM.has(name)) {
      if (!alert.current.since) alert.current.since = performance.now();
      setAlerting(true);
    } else if (alert.current.since) {
      const left = SHOW_AT_LEAST_MS - (performance.now() - alert.current.since);
      alert.current.hide = window.setTimeout(
        () => {
          alert.current.since = 0;
          setAlerting(false);
        },
        Math.max(HIDE_AFTER_MS, left),
      );
    }
  };
  useEffect(() => {
    const timers = alert.current;
    return () => window.clearTimeout(timers.hide);
  }, []);
  const pickVideo = (v: Video) => {
    setVideo(v);
    rememberVideo(v);
  };

  return (
    <div className={s.liveDark} data-full={full} data-menu={menu}>
      {full ? (
        <button type="button" className={s.liveMenuBtn} aria-pressed={menu} onClick={() => setMenu(!menu)}>
          {menu ? "닫기" : "메뉴"}
        </button>
      ) : null}
      <div className={s.liveBar}>
        <div className={s.liveSeg} role="group" aria-label="화면 구성">
          {SCREENS.map((item) => (
            <button key={item.id} type="button" title={item.hint} aria-pressed={screen === item.id} onClick={() => setScreen(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        {screen === 1 ? null : (
          <>
            <div className={s.liveSeg} role="group" aria-label="캐릭터">
              {CHARACTERS.map((item) => (
                <button key={item.id} type="button" aria-pressed={character === item.id} onClick={() => setCharacter(item.id)}>
                  {item.label}
                </button>
              ))}
            </div>
            <div className={s.liveSeg} role="group" aria-label="조작 방식">
              <button
                type="button"
                aria-pressed={!controller}
                onClick={() => {
                  setController(false);
                  setCall(null);
                }}
              >
                자동
              </button>
              <button type="button" aria-pressed={controller} onClick={() => setController(true)}>
                컨트롤기
              </button>
            </div>
            {screen === 4 ? (
              <div className={s.liveSeg} role="group" aria-label="영상">
                <button type="button" aria-pressed={pauseOnAlert} onClick={() => setPauseOnAlert(!pauseOnAlert)} title="캐릭터가 나와 있는 동안 영상을 멈춘다">
                  알릴 때 멈춤
                </button>
                {video ? (
                  <button type="button" aria-pressed={false} onClick={() => setVideo(null)}>
                    영상 바꾸기
                  </button>
                ) : null}
              </div>
            ) : null}
            <span className={s.liveNow} aria-live="polite">
              {shown}
            </span>
          </>
        )}
        <div className={s.liveSeg} role="group" aria-label="화면 크기">
          {turned ? null : (
            <button type="button" aria-pressed={fullPick} onClick={() => setFull(!fullPick)}>
              {fullPick ? "작게" : "크게"}
            </button>
          )}
        </div>
      </div>
      <div className={s.liveStage}>
        <div className={s.liveBody} data-screen={screen} data-alert={alerting}>
          {screen === 4 ? <WatchVideo video={video} paused={alerting && pauseOnAlert} onPick={pickVideo} /> : null}
          {screen === 1 ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={stream} alt="측정 앱의 연구자 화면: 얼굴 메시, 음식 인식, 저작 횟수와 추정 저작력" />
          ) : null}
          <LiveFace base={base} style={character} call={call} onBase={onShown} />
          {screen === 2 ? (
            <div className={s.liveRead}>
              <Crop src={stream} box={JAW_PANEL} alt="측정 앱이 그린 턱 움직임과 치아 모델" />
              <Crop src={stream} box={CHEW_CHART} alt="측정 앱의 턱 벌림과 추정 저작력 그래프" />
            </div>
          ) : null}
        </div>
        {controller && screen !== 1 ? (
          <div className={s.liveCtl} role="group" aria-label="컨트롤기">
            {CALLS.map(([name, seconds]) => (
              <button
                key={name}
                type="button"
                aria-pressed={shown === name && call?.name === name}
                onClick={() => setCall({ name, until: performance.now() + seconds * 1000 })}
              >
                {name}
              </button>
            ))}
            <button type="button" onClick={() => setCall(null)}>
              해제
            </button>
          </div>
        ) : null}
        <div className={s.liveEnd}>{children}</div>
      </div>
    </div>
  );
}
