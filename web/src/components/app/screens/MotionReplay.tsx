"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Card } from "../ui";

type Head = { frames: number; width: number; height: number; scale: number; face: number; pose: number; hands: number; hand: number; t: number[] };
type Motion = { head: Head; data: Int16Array; per: number };

const GONE = -32768;
const OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 10];
const LIPS_OUT = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185, 61];
const LIPS_IN = [78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191, 78];
const BODY: [number, number][] = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];
const FINGERS = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [0, 9, 10, 11, 12], [0, 13, 14, 15, 16], [0, 17, 18, 19, 20]];

async function load(folder: string): Promise<Motion | null> {
  const r = await fetch(`/api/motion?folder=${encodeURIComponent(folder)}`);
  if (!r.ok) return null;
  const all = new Uint8Array(await r.arrayBuffer());
  const cut = all.indexOf(10);
  const head = JSON.parse(new TextDecoder().decode(all.subarray(0, cut))) as Head;
  const stream = new Blob([all.subarray(cut + 1)]).stream().pipeThrough(new DecompressionStream("gzip"));
  const data = new Int16Array(await new Response(stream).arrayBuffer());
  return { head, data, per: (head.face + head.pose + head.hands * head.hand) * 2 };
}

function draw(c: HTMLCanvasElement, m: Motion, i: number) {
  const g = c.getContext("2d");
  if (!g) return;
  const { head, data, per } = m;
  const k = c.width / head.width / head.scale;
  const at = i * per;
  const x = (n: number) => data[at + n * 2] * k;
  const y = (n: number) => data[at + n * 2 + 1] * k;
  const seen = (n: number) => data[at + n * 2] !== GONE;
  const line = (ids: number[], off: number) => {
    g.beginPath();
    let pen = false;
    for (const n of ids) {
      if (!seen(off + n)) {
        pen = false;
        continue;
      }
      if (pen) g.lineTo(x(off + n), y(off + n));
      else g.moveTo(x(off + n), y(off + n));
      pen = true;
    }
    g.stroke();
  };
  g.fillStyle = "#161f3d";
  g.fillRect(0, 0, c.width, c.height);
  g.lineCap = "round";
  g.lineJoin = "round";
  // upper body
  g.strokeStyle = "#9db0d8";
  g.lineWidth = Math.max(2, c.width / 220);
  for (const [a, b] of BODY) line([a, b], head.face);
  g.fillStyle = "#ffffff";
  for (const n of [11, 12, 13, 14, 15, 16]) {
    if (!seen(head.face + n)) continue;
    g.beginPath();
    g.arc(x(head.face + n), y(head.face + n), c.width / 180, 0, 7);
    g.fill();
  }
  // hands
  g.strokeStyle = "#f0b14a";
  g.lineWidth = Math.max(1.5, c.width / 400);
  for (let h = 0; h < head.hands; h++) for (const f of FINGERS) line(f, head.face + head.pose + h * head.hand);
  // face mesh: every point, then the outline and the lips
  g.fillStyle = "rgba(232, 238, 249, 0.75)";
  const dot = Math.max(1, c.width / 640);
  for (let n = 0; n < head.face; n++) g.fillRect(x(n) - dot / 2, y(n) - dot / 2, dot, dot);
  g.strokeStyle = "#e8eef9";
  g.lineWidth = Math.max(1.2, c.width / 520);
  line(OVAL, 0);
  g.strokeStyle = "#7fd6c4";
  line(LIPS_OUT, 0);
  line(LIPS_IN, 0);
}

/**
 * Plays back what was kept of a measured meal instead of the video: the face mesh (478 points), the upper-body joints and the hands,
 * about ten times a second, drawn from numbers alone.
 */
export function MotionReplay({ folder }: { folder: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [motion, setMotion] = useState<Motion | null | undefined>(undefined);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let alive = true;
    load(folder)
      .then((m) => alive && setMotion(m))
      .catch(() => alive && setMotion(null));
    return () => {
      alive = false;
    };
  }, [folder]);

  useEffect(() => {
    if (motion && canvas.current) draw(canvas.current, motion, frame);
  }, [motion, frame]);

  useEffect(() => {
    if (!playing || !motion) return;
    const t = motion.head.t;
    const start = performance.now() - (t[frame] - t[0]) * 1000;
    let raf = 0;
    const tick = () => {
      const now = t[0] + (performance.now() - start) / 1000;
      let i = frame;
      while (i < t.length - 1 && t[i + 1] <= now) i++;
      setFrame(i);
      if (i >= t.length - 1) setPlaying(false);
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // the loop keeps its own clock from the frame it started at
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, motion]);

  if (motion === undefined || motion === null) return null; // no kept motion for this meal: nothing to show
  const { head } = motion;
  const last = head.frames - 1;
  return (
    <Card title="움직임 다시 보기" hint="영상이 아니라 저장된 좌표로 그린 모습">
      <canvas ref={canvas} width={960} height={Math.round((960 * head.height) / head.width)} style={{ width: "100%", height: "auto", borderRadius: 8, display: "block" }} aria-label="저장된 얼굴 메시와 상체 움직임" />
      <div className="app-row app-mt">
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            if (!playing && frame >= last) setFrame(0);
            setPlaying(!playing);
          }}
        >
          {playing ? "멈춤" : "재생"}
        </Button>
        <input
          type="range"
          min={0}
          max={last}
          value={frame}
          onChange={(e) => {
            setPlaying(false);
            setFrame(Number(e.target.value));
          }}
          className="app-grow"
          aria-label="재생 위치"
        />
        <span className="app-small app-muted app-num">
          {head.t[frame].toFixed(1)} / {head.t[last].toFixed(1)}초
        </span>
      </div>
      <p className="app-small app-muted app-mt">얼굴 메시 478점, 상체 관절, 손의 좌표만 저장한 것입니다. 얼굴 생김새의 윤곽은 좌표에 남으므로 이름과 함께 밖으로 내보내지 않습니다.</p>
    </Card>
  );
}
