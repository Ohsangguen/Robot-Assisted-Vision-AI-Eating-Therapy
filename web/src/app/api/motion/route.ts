import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * The kept motion of one meal for the web's replay: face mesh, upper-body joints and hands as numbers, no picture
 * (live_motion_view.bin, written by scripts/analysis/stream_main.py keep_motion). `folder` is the name of the meal's folder under
 * the sessions folder on this PC. A deployed site has no such folder and answers 404.
 */
export const dynamic = "force-dynamic";

const SESSIONS_DIR = process.env.MEALO_SESSIONS_DIR ?? path.join(os.homedir(), "mealo-sessions");

export async function GET(request: Request) {
  const folder = new URL(request.url).searchParams.get("folder") ?? "";
  if (!/^[\w-]{1,80}$/.test(folder)) return new Response(null, { status: 400 });
  const file = path.join(SESSIONS_DIR, folder, "live_motion_view.bin");
  if (!fs.existsSync(file)) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(fs.readFileSync(file)), { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
}
