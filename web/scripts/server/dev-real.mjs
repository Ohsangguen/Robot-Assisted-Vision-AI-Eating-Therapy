// The dev server (http://localhost:3100) on the app's real data: the same database and kept sessions as `npm run app`.
// No access code here, so it listens on this computer only.
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const env = {
  ...process.env,
  NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --experimental-sqlite --disable-warning=ExperimentalWarning`.trim(),
  MEALO_SERVER: "1",
  MEALO_SESSIONS_DIR: process.env.MEALO_SESSIONS_DIR ?? path.join(os.homedir(), "mealo-sessions"),
  MEALO_ROOT: ROOT,
};
const next = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
spawn(process.execPath, [next, "dev", "-p", process.env.PORT ?? "3100", "-H", "127.0.0.1"], { cwd: ROOT, env, stdio: "inherit" }).on("exit", (c) => process.exit(c ?? 0));
