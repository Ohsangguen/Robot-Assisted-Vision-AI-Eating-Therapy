import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";

/**
 * YouTube search for the "watch while eating" screen (src/app/contact/VideoPicker.tsx). The owner's own YouTube Data API key stays on
 * this PC (MEALO_YOUTUBE_KEY, or the file below, written from the app once); the browser never sees it. Only on the owner's PC:
 * the app server or a dev server. A deployed site answers { enabled: false }.
 */
export const dynamic = "force-dynamic";

const DIR = process.env.MEALO_SESSIONS_DIR ?? path.join(os.homedir(), "mealo-sessions");
const KEY_FILE = path.join(DIR, "server", "youtube-key.txt");
const enabled = () => process.env.MEALO_SERVER === "1" || process.env.NODE_ENV === "development";

function key(): string {
  if (process.env.MEALO_YOUTUBE_KEY) return process.env.MEALO_YOUTUBE_KEY;
  try {
    return fs.readFileSync(KEY_FILE, "utf8").trim();
  } catch {
    return "";
  }
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&quot;": '"', "&#39;": "'", "&lt;": "<", "&gt;": ">" };
const plain = (s: string) => s.replace(/&(amp|quot|#39|lt|gt);/g, (m) => ENTITIES[m] ?? m);

type Item = { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string } };

export async function GET(request: Request) {
  if (!enabled()) return NextResponse.json({ enabled: false });
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  const k = key();
  if (!q || !k) return NextResponse.json({ enabled: true, hasKey: !!k, items: [] });
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  // only videos that may be played inside another page, with YouTube's strict filter
  Object.entries({ part: "snippet", type: "video", videoEmbeddable: "true", safeSearch: "strict", maxResults: "12", regionCode: "KR", relevanceLanguage: "ko", q, key: k }).forEach(([a, b]) =>
    url.searchParams.set(a, b),
  );
  const r = await fetch(url, { cache: "no-store" }).catch(() => null);
  if (!r) return NextResponse.json({ enabled: true, hasKey: true, items: [], error: "offline" });
  const data = (await r.json().catch(() => ({}))) as { items?: Item[]; error?: { errors?: { reason?: string }[] } };
  if (!r.ok) {
    const reason = data.error?.errors?.[0]?.reason ?? "";
    const error = reason.includes("quota") ? "quota" : r.status === 400 || r.status === 403 ? "bad-key" : "failed";
    return NextResponse.json({ enabled: true, hasKey: true, items: [], error });
  }
  const items = (data.items ?? [])
    .filter((i) => i.id?.videoId)
    .map((i) => ({ id: i.id?.videoId as string, title: plain(i.snippet?.title ?? ""), channel: plain(i.snippet?.channelTitle ?? "") }));
  return NextResponse.json({ enabled: true, hasKey: true, items });
}

/** Saves the key the owner pasted into the app (or removes it with an empty one). */
export async function POST(request: Request) {
  if (!enabled()) return NextResponse.json({ ok: false }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as { key?: unknown };
  const k = typeof body.key === "string" ? body.key.trim() : "";
  if (k && !/^[\w-]{20,80}$/.test(k)) return NextResponse.json({ ok: false, reason: "bad-key" }, { status: 400 });
  fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
  if (k) fs.writeFileSync(KEY_FILE, k, "utf8");
  else fs.rmSync(KEY_FILE, { force: true });
  return NextResponse.json({ ok: true, hasKey: !!key() });
}
