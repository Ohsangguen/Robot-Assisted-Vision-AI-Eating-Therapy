// The Mealo app server on this PC: one HTTPS address for the phone.
//
//   node scripts/server/serve.mjs            start (builds the app first if it was never built)
//   node scripts/server/serve.mjs --build    build again, then start
//
//   https://<pc>:8443/        -> the web app (Next, 127.0.0.1:3200)
//   https://<pc>:8443/live/*  -> the measurement app's stream (scripts/analysis/stream_main.py, 127.0.0.1:8790; /live/cam = phone camera, :8792)
//   http://<pc>:8480/         -> only the page that hands the phone this PC's certificate
//
// Everything behind the HTTPS address needs the access code once per device (a cookie). Next and Python listen on 127.0.0.1 only.
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureCert } from "./cert.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const DATA = process.env.MEALO_SESSIONS_DIR ?? path.join(os.homedir(), "mealo-sessions");
const PORT = Number(process.env.MEALO_PORT ?? 8443);
const HTTP_PORT = Number(process.env.MEALO_HTTP_PORT ?? 8480);
const NEXT_PORT = 3200;
const LIVE_PORT = 8790;
const CAM_PORT = LIVE_PORT + 2;
const COOKIE = "mealo_access";
// node:sqlite (the app's database) still needs this flag on Node 22.12
const env = { ...process.env, NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ""} --experimental-sqlite --disable-warning=ExperimentalWarning`.trim(), MEALO_SERVER: "1", MEALO_SESSIONS_DIR: DATA, MEALO_ROOT: ROOT };

const tls = ensureCert(path.join(DATA, "server"));

// ---- access code ----
const accessFile = path.join(DATA, "server", "access.json");
if (!fs.existsSync(accessFile)) {
  fs.writeFileSync(accessFile, JSON.stringify({ code: String(crypto.randomInt(0, 1e6)).padStart(6, "0"), secret: crypto.randomBytes(32).toString("hex") }, null, 1));
}
const access = JSON.parse(fs.readFileSync(accessFile, "utf8"));
const token = crypto.createHmac("sha256", access.secret).update(access.code).digest("hex");
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const allowed = (req) =>
  (req.headers.cookie ?? "")
    .split(";")
    .map((c) => c.trim().split("="))
    .some(([k, v]) => k === COOKIE && v && same(v, token));
const fails = new Map(); // address -> { n, until }

const page = (title, body) =>
  `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>` +
  `<style>body{font:17px/1.6 -apple-system,"Pretendard",system-ui,sans-serif;margin:0;background:#f6f4ef;color:#14213d}main{max-width:460px;margin:0 auto;padding:48px 20px}` +
  `h1{font-size:24px;margin:0 0 8px}input,button,a.b{font:inherit;width:100%;box-sizing:border-box;padding:14px 16px;border-radius:12px;border:1px solid #c9ccd6;margin-top:12px}` +
  `button,a.b{background:#0b2a6b;color:#fff;border:0;font-weight:600;display:block;text-align:center;text-decoration:none}ol{padding-left:20px}li{margin:10px 0}.e{color:#b3261e}small{color:#5b6478}</style>` +
  `<main>${body}</main></html>`;

const loginPage = (next, error) =>
  page(
    "Mealo 접속 코드",
    `<h1>Mealo</h1><p>이 컴퓨터의 서버 창에 보이는 접속 코드 6자리를 넣어 주세요. 기기마다 한 번만 넣으면 됩니다.</p>` +
      (error ? `<p class="e">${error}</p>` : "") +
      `<form method="post" action="/__mealo/login"><input type="hidden" name="next" value="${next.replace(/[^\w\-/?=&.%]/g, "")}">` +
      `<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="접속 코드" autofocus><button>들어가기</button></form>`,
  );

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...headers });
  res.end(body);
}

function proxy(req, res, port, url) {
  const headers = { ...req.headers, "x-mealo-front": "1", "x-forwarded-proto": "https", "x-forwarded-host": req.headers.host ?? "" };
  const up = http.request({ host: "127.0.0.1", port, method: req.method, path: url, headers }, (r) => {
    res.writeHead(r.statusCode ?? 502, r.headers);
    r.pipe(res);
  });
  up.on("error", () => {
    if (!res.headersSent) send(res, 502, port === NEXT_PORT ? page("Mealo", "<h1>앱을 켜는 중입니다</h1><p>잠시 뒤 다시 열어 주세요.</p>") : "{}", port === NEXT_PORT ? {} : { "Content-Type": "application/json" });
    else res.destroy();
  });
  res.on("close", () => up.destroy());
  req.pipe(up);
}

const server = https.createServer({ key: fs.readFileSync(tls.key), cert: fs.readFileSync(tls.cert) }, (req, res) => {
  const url = req.url ?? "/";
  delete req.headers["x-mealo-front"];
  if (url.startsWith("/__mealo/login")) {
    const who = req.socket.remoteAddress ?? "";
    if (req.method !== "POST") return send(res, 200, loginPage(new URL(url, "https://x").searchParams.get("next") ?? "/app", ""));
    let raw = "";
    req.on("data", (d) => (raw.length < 2000 ? (raw += d) : null));
    req.on("end", () => {
      const form = new URLSearchParams(raw);
      const next = (form.get("next") ?? "").startsWith("/") && !(form.get("next") ?? "").startsWith("//") ? form.get("next") : "/app";
      const f = fails.get(who) ?? { n: 0, until: 0 };
      if (Date.now() < f.until) return send(res, 429, loginPage(next, "여러 번 틀렸습니다. 30초 뒤에 다시 해 주세요."));
      if (!same((form.get("code") ?? "").trim().padEnd(6).slice(0, 6), access.code)) {
        f.n += 1;
        if (f.n >= 5) Object.assign(f, { n: 0, until: Date.now() + 30_000 });
        fails.set(who, f);
        return send(res, 401, loginPage(next, "접속 코드가 맞지 않습니다."));
      }
      fails.delete(who);
      send(res, 303, "", { Location: next, "Set-Cookie": `${COOKIE}=${token}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax` });
    });
    return;
  }
  if (!allowed(req)) {
    const wantsPage = req.method === "GET" && (req.headers.accept ?? "").includes("text/html");
    return wantsPage ? send(res, 302, "", { Location: `/__mealo/login?next=${encodeURIComponent(url)}` }) : send(res, 401, '{"ok":false,"reason":"access-code"}', { "Content-Type": "application/json" });
  }
  if (url === "/live" || url.startsWith("/live/")) return proxy(req, res, LIVE_PORT, url.slice(5) || "/");
  proxy(req, res, NEXT_PORT, url);
});

// the phone's camera pictures: a WebSocket straight through to the measurement wrapper
server.on("upgrade", (req, socket, head) => {
  if (!allowed(req) || !(req.url ?? "").startsWith("/live/cam")) return socket.destroy();
  const up = net.connect(CAM_PORT, "127.0.0.1", () => {
    const lines = [`GET ${req.url.slice(5)} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) lines.push(`${req.rawHeaders[i]}: ${req.rawHeaders[i + 1]}`);
    up.write(lines.join("\r\n") + "\r\n\r\n");
    if (head.length) up.write(head);
    socket.pipe(up).pipe(socket);
  });
  up.on("error", () => socket.destroy());
  socket.on("error", () => up.destroy());
});

// ---- plain HTTP: only the certificate and how to install it ----
const urls = [`https://${tls.host}:${PORT}/app`, ...tls.ips.map((ip) => `https://${ip}:${PORT}/app`)];
http
  .createServer((req, res) => {
    if ((req.url ?? "").startsWith("/ca.crt")) {
      res.writeHead(200, { "Content-Type": "application/x-x509-ca-cert", "Content-Disposition": 'attachment; filename="mealo-ca.crt"' });
      return res.end(fs.readFileSync(tls.ca));
    }
    const host = (req.headers.host ?? "").split(":")[0];
    send(
      res,
      200,
      page(
        "Mealo 설치",
        `<h1>Mealo를 아이폰에 설치하기</h1><p>처음 한 번만 하면 됩니다. 사파리에서 열어 주세요.</p><ol>` +
          `<li><a class="b" href="/ca.crt">1. 인증서 받기</a><small>"프로파일이 다운로드됨"이 뜨면 허용을 누릅니다.</small></li>` +
          `<li>설정 → 맨 위 "프로파일이 다운로드됨" → 설치</li>` +
          `<li>설정 → 일반 → 정보 → 인증서 신뢰 설정 → "Mealo local CA" 켜기</li>` +
          `<li><a class="b" href="https://${host}:${PORT}/app">4. Mealo 열기</a><small>접속 코드를 넣은 뒤, 공유 버튼 → "홈 화면에 추가"를 누르면 앱으로 설치됩니다.</small></li></ol>` +
          `<p><small>이 인증서는 이 컴퓨터가 직접 만든 것이며, 이 컴퓨터와 폰 사이의 통신을 암호화하는 데만 씁니다.</small></p>`,
      ),
    );
  })
  .listen(HTTP_PORT, "0.0.0.0");

// ---- the web app (Next, production build in .next-app) ----
const next = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
if (process.argv.includes("--build") || !fs.existsSync(path.join(ROOT, ".next-app", "BUILD_ID"))) {
  console.log("앱을 빌드하는 중입니다 (1~2분) ...");
  const b = spawnSync(process.execPath, [next, "build"], { cwd: ROOT, env, stdio: "inherit" });
  if (b.status !== 0) process.exit(b.status ?? 1);
}
const app = spawn(process.execPath, [next, "start", "-p", String(NEXT_PORT), "-H", "127.0.0.1"], { cwd: ROOT, env, stdio: ["ignore", "ignore", "inherit"] });
app.on("exit", (code) => process.exit(code ?? 0));
const stop = () => {
  app.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

server.listen(PORT, "0.0.0.0", async () => {
  const first = `http://${tls.ips[0] ?? "localhost"}:${HTTP_PORT}/`;
  console.log(`\nMealo 서버가 켜졌습니다.\n\n  접속 코드   ${access.code}\n\n  폰에서 처음 열 주소 (설치 안내)\n    ${first}\n\n  앱 주소\n    ${urls.join("\n    ")}\n\n  이 컴퓨터에서\n    https://localhost:${PORT}/app\n`);
  try {
    const qr = await import("qrcode");
    console.log(await qr.toString(first, { type: "terminal", small: true }));
  } catch {
    /* no QR without the package */
  }
  console.log("끄려면 Ctrl+C. 데이터: " + DATA);
});
