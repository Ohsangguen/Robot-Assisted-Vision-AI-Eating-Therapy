import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";

/**
 * Starts / stops the real measurement app on THIS computer (scripts/analysis/stream_main.py) for the contact page's hidden
 * panel and for the caregiver web's meal measuring (/app/measure), and hands back the bites of the session that ended. Local only: it needs Python, the models and a camera, and the
 * app folder (MEALO_APP_DIR, or the default below). On a deployed site this route answers { enabled: false }.
 */
export const dynamic = "force-dynamic";

const APP_DIR = process.env.MEALO_APP_DIR ?? "../app/chewing_app";
const PORT = 8790;
const SCRIPT = path.join(process.env.MEALO_ROOT ?? process.cwd(), "scripts", "analysis", "stream_main.py");
const store = globalThis as typeof globalThis & { __mealoAnalysis?: ChildProcess; __mealoAnalysisOut?: string; __mealoPhoto?: string };

function sources(): Record<string, string> {
  try {
    const all = JSON.parse(fs.readFileSync(path.join(APP_DIR, "live_sources.json"), "utf8")) as Record<string, string>;
    return Object.fromEntries(Object.entries(all).filter(([, file]) => fs.existsSync(file)));
  } catch {
    return {};
  }
}

const enabled = () => fs.existsSync(path.join(APP_DIR, "main.py")) && fs.existsSync(SCRIPT);
const running = () => Boolean(store.__mealoAnalysis && store.__mealoAnalysis.exitCode === null);

export async function GET(request: Request) {
  if (new URL(request.url).searchParams.has("result")) {
    // the bites of the session that just ended (written by the app when it closes), for the web to save as a meal record
    const dir = store.__mealoAnalysisOut;
    const file = dir ? path.join(dir, "live_bites.csv") : "";
    const csv = !running() && file && fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    return NextResponse.json({ running: running(), csv });
  }
  // behind the app server (scripts/server/serve.mjs) the browser reaches the measurement app at /live, on this PC alone at its own port
  const base = request.headers.get("x-mealo-front") ? "/live" : `http://127.0.0.1:${PORT}`;
  return NextResponse.json({ enabled: enabled(), running: running(), base, sources: Object.keys(sources()) });
}

type Body = { action?: string; source?: string; age?: number; sex?: "M" | "F"; menu?: string[]; date?: string; clientId?: string; record?: unknown; video?: boolean };

/** Where kept sessions go: one folder per meal, holding the app's own files and the record the web saved. Not synced, not in the repo. */
const SESSIONS_DIR = process.env.MEALO_SESSIONS_DIR ?? path.join(os.homedir(), "mealo-sessions");
const isTemp = (dir: string | undefined): dir is string => Boolean(dir && path.dirname(dir) === os.tmpdir() && path.basename(dir).startsWith("mealo_live_"));

function launch(extra: string[]) {
  const child = spawn("python", ["-X", "utf8", SCRIPT, "--app-dir", APP_DIR, "--port", String(PORT), ...extra], { stdio: "ignore", windowsHide: true });
  child.on("exit", () => {
    if (store.__mealoAnalysis === child) store.__mealoAnalysis = undefined;
  });
  store.__mealoAnalysis = child;
}

/** The recording comes out of OpenCV as MPEG-4 at about 45 MB a minute: re-encode it to H.264 in the background (ffmpeg, if installed). */
function compress(file: string) {
  const small = file.replace(/\.mp4$/, ".h264.mp4");
  const ffmpeg = spawn("ffmpeg", ["-v", "error", "-y", "-i", file, "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p", "-an", small], {
    stdio: "ignore",
    windowsHide: true,
  });
  ffmpeg.on("error", () => undefined);
  ffmpeg.on("exit", (code) => {
    if (code === 0 && fs.existsSync(small) && fs.statSync(small).size > 0) fs.renameSync(small, file);
    else fs.rmSync(small, { force: true });
  });
}

/**
 * actions: "start" (measure at once: the contact page's hidden panel), "warm" (load the app and wait), "begin" (a warmed app starts
 * measuring this person with this menu), "pause" / "resume" (while people change seats), "stop", then "keep" or "discard" for the
 * files of the session that ended.
 */
export async function POST(request: Request) {
  if (!enabled()) return NextResponse.json({ ok: false, reason: "not-available" }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as Body;
  if (body.action === "stop") {
    await fetch(`http://127.0.0.1:${PORT}/stop`).catch(() => undefined);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "pause" || body.action === "resume") {
    // people changing seats: the app gets no pictures and the arm goes back to its start pose; resume = same session goes on
    const r = (await fetch(`http://127.0.0.1:${PORT}/${body.action}`)
      .then((x) => x.json())
      .catch(() => null)) as { ok?: boolean; paused?: boolean } | null;
    return NextResponse.json({ ok: r?.ok === true, paused: r?.paused === true }, { status: r?.ok ? 200 : 409 });
  }
  if (body.action === "keep" || body.action === "discard") {
    // the session that just ended: keep its files (the caregiver chose to save the meal) or throw them away
    const out = store.__mealoAnalysisOut;
    if (running() || !isTemp(out) || !fs.existsSync(out)) return NextResponse.json({ ok: false }, { status: 409 });
    let folder: string | undefined;
    let video = false;
    if (body.action === "keep") {
      const who = /^[A-Za-z0-9-]{1,20}$/.test(body.clientId ?? "") ? body.clientId : "unknown";
      const day = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(body.date ?? "") ? body.date : "undated";
      const clock = new Date().toTimeString().slice(0, 8).replace(/:/g, "");
      folder = path.join(SESSIONS_DIR, `${day}_${who}_${clock}`);
      video = fs.existsSync(path.join(out, "live_video.mp4"));
      try {
        fs.mkdirSync(SESSIONS_DIR, { recursive: true });
        fs.cpSync(out, folder, { recursive: true });
        fs.rmSync(path.join(folder, "stop"), { force: true });
        if (body.record) fs.writeFileSync(path.join(folder, "web_record.json"), JSON.stringify(body.record, null, 1), "utf8");
      } catch (e) {
        // the meal stays in its temp folder and in the store, so saving can be tried again
        console.error("[analysis] keep failed:", e);
        return NextResponse.json({ ok: false, error: "save" }, { status: 500 });
      }
      // the photo of the table taken for the menu (photo/route.ts) belongs with this meal; it goes in after the folder exists,
      // and a photo that cannot be copied never costs the meal itself
      const photo = store.__mealoPhoto;
      try {
        if (photo && fs.existsSync(photo)) fs.copyFileSync(photo, path.join(folder, `meal_photo${path.extname(photo)}`));
      } catch (e) {
        console.error("[analysis] meal photo not copied:", e);
      }
    }
    store.__mealoAnalysisOut = undefined;
    fs.rmSync(out, { recursive: true, force: true });
    if (folder && video) compress(path.join(folder, "live_video.mp4"));
    return NextResponse.json({ ok: true, folder, video });
  }
  if (body.action === "begin") {
    const plan = {
      source: body.source === "phone" ? "phone" : body.source ? (sources()[body.source] ?? "camera") : "camera",
      age: typeof body.age === "number" ? body.age : undefined,
      sex: body.sex === "M" || body.sex === "F" ? body.sex : undefined,
      menu: Array.isArray(body.menu) ? body.menu.map((f) => String(f).replace(/[,\r\n:]/g, " ").trim()).filter(Boolean) : [],
      date: /^\d{4}-\d{2}-\d{2}$/.test(body.date ?? "") ? body.date : undefined,
      record: body.video === true,
    };
    const ok = await fetch(`http://127.0.0.1:${PORT}/begin?q=${encodeURIComponent(JSON.stringify(plan))}`)
      .then((r) => r.ok)
      .catch(() => false);
    return NextResponse.json({ ok }, { status: ok ? 200 : 409 });
  }
  if (running()) return NextResponse.json({ ok: true, already: true, port: PORT });
  if (body.action === "warm") {
    // a meal that ended but was neither saved nor thrown away (the save question was left open): keep its files aside
    // instead of losing track of them in the temp folder
    const left = store.__mealoAnalysisOut;
    if (left && isTemp(left) && fs.existsSync(left)) {
      try {
        const aside = path.join(SESSIONS_DIR, "_unsaved", path.basename(left));
        fs.mkdirSync(path.dirname(aside), { recursive: true });
        fs.cpSync(left, aside, { recursive: true });
        fs.rmSync(left, { recursive: true, force: true });
      } catch (e) {
        console.error("[analysis] unsaved meal not moved:", e);
      }
    }
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "mealo_live_"));
    store.__mealoAnalysisOut = out;
    launch(["--wait", "--out-dir", out]);
    return NextResponse.json({ ok: true, port: PORT });
  }
  const video = body.source ? sources()[body.source] : undefined;
  launch(["--source", video ?? "camera"]);
  return NextResponse.json({ ok: true, port: PORT });
}
