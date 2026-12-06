// A certificate authority of this PC's own and a server certificate signed by it, for HTTPS on the home/office network.
// Nothing leaves the computer. The phone installs ca.crt once; the server certificate is made again when the PC's addresses change.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const HOTSPOT = "192.168.137.1"; // Windows "mobile hotspot": the PC's fixed address on its own network

function openssl() {
  const places = ["openssl", "C:/Program Files/Git/usr/bin/openssl.exe", "C:/Program Files/Git/mingw64/bin/openssl.exe"];
  for (const p of places) {
    try {
      execFileSync(p, ["version"], { stdio: "ignore" });
      return p;
    } catch {
      /* next */
    }
  }
  throw new Error("openssl not found (it comes with Git for Windows)");
}

export function addresses() {
  const ips = Object.values(os.networkInterfaces())
    .flat()
    .filter((n) => n && n.family === "IPv4" && !n.internal)
    .map((n) => n.address);
  return [...new Set([...ips, HOTSPOT])];
}

/** -> { key, cert, ca } file paths under dir, made or renewed as needed. */
export function ensureCert(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const f = (name) => path.join(dir, name);
  const host = os.hostname().toLowerCase();
  const names = ["localhost", host, `${host}.local`];
  const ips = ["127.0.0.1", ...addresses()];
  const want = JSON.stringify({ names, ips });
  const ssl = openssl();
  const run = (args) => execFileSync(ssl, args, { cwd: dir, stdio: ["ignore", "ignore", "pipe"] });

  if (!fs.existsSync(f("ca.crt")) || !fs.existsSync(f("ca.key"))) {
    fs.writeFileSync(f("ca.cnf"), `[req]\ndistinguished_name=dn\nx509_extensions=v3\nprompt=no\n[dn]\nCN=Mealo local CA (${host})\nO=Mealo\n[v3]\nbasicConstraints=critical,CA:TRUE,pathlen:0\nkeyUsage=critical,keyCertSign,cRLSign\nsubjectKeyIdentifier=hash\n`);
    run(["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256", "-days", "3650", "-keyout", "ca.key", "-out", "ca.crt", "-config", "ca.cnf"]);
    fs.rmSync(f("server.crt"), { force: true });
  }
  const have = fs.existsSync(f("server.json")) ? fs.readFileSync(f("server.json"), "utf8") : "";
  const old = fs.existsSync(f("server.crt")) && Date.now() - fs.statSync(f("server.crt")).mtimeMs > 700 * 864e5;
  if (!fs.existsSync(f("server.crt")) || have !== want || old) {
    const san = [...names.map((n) => `DNS:${n}`), ...ips.map((i) => `IP:${i}`)].join(",");
    fs.writeFileSync(f("server.cnf"), `[req]\ndistinguished_name=dn\nprompt=no\n[dn]\nCN=${host}.local\nO=Mealo\n`);
    fs.writeFileSync(f("server.ext"), `basicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=${san}\n`);
    run(["req", "-new", "-newkey", "rsa:2048", "-nodes", "-sha256", "-keyout", "server.key", "-out", "server.csr", "-config", "server.cnf"]);
    // iOS accepts at most 825 days for a certificate under a CA the user installed
    run(["x509", "-req", "-in", "server.csr", "-CA", "ca.crt", "-CAkey", "ca.key", "-CAcreateserial", "-out", "server.crt", "-days", "800", "-sha256", "-extfile", "server.ext"]);
    fs.writeFileSync(f("server.json"), want);
  }
  return { key: f("server.key"), cert: f("server.crt"), ca: f("ca.crt"), host: `${host}.local`, ips: addresses() };
}
