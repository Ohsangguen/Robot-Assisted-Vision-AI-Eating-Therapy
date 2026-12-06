import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";

/**
 * A photo of the table or lunch box -> the dishes on it (scripts/analysis/classify_meal.py, run on THIS computer with the
 * measurement app's models). The form may carry `labels`, the dish names of the facility's menu table: they are added to the
 * built-in list and favoured (10 test photos: 44 of 60 dishes right, against 36 without; the bonus was tuned on those same
 * photos). Names the model is less sure of come back with `sure: false`.
 * The photo stays in the temp folder; the analysis route copies it next to a session that is kept.
 * Local only, like the analysis route.
 */
export const dynamic = "force-dynamic";

const APP_DIR = process.env.MEALO_APP_DIR ?? "../app/chewing_app";
const SCRIPT = path.join(process.env.MEALO_ROOT ?? process.cwd(), "scripts", "analysis", "classify_meal.py");
const MAX_BYTES = 20 * 1024 * 1024;
const TIMEOUT_MS = 180_000;
const store = globalThis as typeof globalThis & { __mealoPhoto?: string };

/** Added to the score of a name that is on the menu table: a dish on the menu is likelier than one that is not. */
const MENU_BONUS = "3";
/** Names under this score were right about half the time on the test photos, names over it about four times in five. */
const SURE_WITH_MENU = 0.5;
const SURE_BUILTIN = 0.4;

type Found = { name: string; score: number; box: number[] | null };

function menuNames(raw: FormDataEntryValue | null | undefined): string[] {
  if (typeof raw !== "string") return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return [
      ...new Set(
        list
          .filter((x): x is string => typeof x === "string")
          .map((x) => x.trim().slice(0, 40))
          .filter(Boolean),
      ),
    ].slice(0, 300);
  } catch {
    return [];
  }
}

function classify(image: string, extra: string[]): Promise<{ foods: Found[]; model?: string; seconds?: number }> {
  return new Promise((resolve, reject) => {
    const child = spawn("python", ["-X", "utf8", SCRIPT, "--image", image, "--app-dir", APP_DIR, "--min-score", "0.2", "--top", "12", ...extra], { windowsHide: true });
    let out = "";
    const timer = setTimeout(() => child.kill(), TIMEOUT_MS);
    child.stdout.on("data", (d: Buffer) => (out += d.toString("utf8")));
    child.stderr.resume();
    child.on("error", reject);
    child.on("exit", () => {
      clearTimeout(timer);
      try {
        resolve(JSON.parse(out.trim().split(/\r?\n/).pop() ?? ""));
      } catch {
        reject(new Error("no result"));
      }
    });
  });
}

export async function POST(request: Request) {
  if (!fs.existsSync(path.join(APP_DIR, "main.py")) || !fs.existsSync(SCRIPT)) return NextResponse.json({ ok: false, reason: "not-available" }, { status: 503 });
  const form = await request.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof File) || !file.type.startsWith("image/") || file.size > MAX_BYTES) return NextResponse.json({ ok: false, reason: "bad-photo" }, { status: 400 });
  const ext = file.type === "image/png" ? ".png" : ".jpg";
  const image = path.join(os.tmpdir(), `mealo_photo_${Date.now()}${ext}`);
  fs.writeFileSync(image, Buffer.from(await file.arrayBuffer()));
  if (store.__mealoPhoto && store.__mealoPhoto !== image) fs.rmSync(store.__mealoPhoto, { force: true });
  store.__mealoPhoto = image;
  const names = menuNames(form?.get("labels"));
  const labels = path.join(os.tmpdir(), `mealo_photo_labels_${Date.now()}.json`);
  if (names.length) fs.writeFileSync(labels, JSON.stringify(names));
  try {
    const result = await classify(image, names.length ? ["--labels", labels, "--add-builtin", "--menu-bonus", MENU_BONUS] : []);
    const sure = names.length ? SURE_WITH_MENU : SURE_BUILTIN;
    const foods = (result.foods ?? []).map((f) => ({
      ...f,
      sure: f.score >= sure,
    }));
    return NextResponse.json({
      ok: true,
      foods,
      candidates: names.length ? "menu+builtin" : "builtin",
      model: result.model,
      seconds: result.seconds,
    });
  } catch {
    return NextResponse.json({ ok: false, reason: "failed" }, { status: 500 });
  } finally {
    fs.rmSync(labels, { force: true });
  }
}
