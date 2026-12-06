"use client";

import { useEffect, useState } from "react";

export type PhoneCameraState = "off" | "asking" | "on" | "denied" | "unavailable";
/** portrait: the picture arrives upright-portrait, i.e. the screen did not turn (orientation lock on); a phone lying sideways in
 * the arm's holder then sends a sideways face. restarts: times the camera froze (iOS pauses it under Control Center) and was reopened. */
export type PhoneCamera = { state: PhoneCameraState; stream: MediaStream | null; sent: number; portrait: boolean; restarts: number };

const W = 1280;
const H = 720;
const QUALITY = 0.72;
const MAX_WAITING = 400_000; // bytes not yet on the wire: the network is behind, skip pictures instead of queueing them
const STALL_MS = 2000; // the picture has not changed this long: the camera is frozen, open it again
const OFF: PhoneCamera = { state: "off", stream: null, sent: 0, portrait: false, restarts: 0 };

/** Whether this browser can hand over a camera at all (needs HTTPS or localhost). */
export const canUseCamera = (): boolean => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;

/** Where the measurement wrapper takes the pictures: through the app server at /live/cam, or straight to its port on this PC. */
function socketUrl(base: string): string {
  if (base.startsWith("/")) return `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}${base}/cam`;
  const u = new URL(base);
  return `ws://${u.hostname}:${Number(u.port) + 2}/`;
}

/**
 * This device's front camera as the measurement app's camera: 1280x720 JPEG pictures, about 30 a second, over a WebSocket to
 * scripts/analysis/stream_main.py (source "phone"). A portrait picture is fitted inside the landscape frame. Keeps the screen awake.
 * Only new pictures are sent: a frozen camera sends nothing (the analysis must not count a still image as a meal) and is reopened.
 * Returns the stream for a preview and how many pictures a second are leaving.
 */
export function usePhoneCamera(enabled: boolean, base: string): PhoneCamera {
  const [cam, setCam] = useState<PhoneCamera>(OFF);

  useEffect(() => {
    if (!enabled || !base) return;
    if (!canUseCamera()) return;
    let alive = true;
    let stream: MediaStream | null = null;
    let ws: WebSocket | null = null;
    let busy = false;
    let count = 0;
    let lastTime = -1;
    let changedAt = performance.now();
    let reopening = false;
    let restarts = 0;
    let lock: { release: () => Promise<void> } | null = null;
    const timers: number[] = [];
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none";
    document.body.appendChild(video); // iOS only keeps decoding a video that is in the page
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    const connect = () => {
      if (!alive) return;
      ws = new WebSocket(socketUrl(base));
      ws.binaryType = "arraybuffer";
      ws.onclose = () => {
        if (alive) timers.push(window.setTimeout(connect, 1000));
      };
      ws.onerror = () => ws?.close();
    };

    // a new camera picture was shown since the last send: requestVideoFrameCallback where the browser has it (Safari 15.4+),
    // otherwise the playback clock
    const rvfc = typeof video.requestVideoFrameCallback === "function";
    let fresh = false;
    let watching = false;
    const onPicture = () => {
      fresh = true;
      changedAt = performance.now();
      if (alive) video.requestVideoFrameCallback(onPicture);
    };

    const frame = () => {
      if (!alive || reopening || video.videoWidth === 0) return;
      const now = performance.now();
      if (!rvfc && video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        fresh = true;
        changedAt = now;
      }
      if (!fresh) {
        if (now - changedAt > STALL_MS) void open(true);
        return;
      }
      if (busy || !ctx || !ws || ws.readyState !== WebSocket.OPEN || ws.bufferedAmount > MAX_WAITING) return;
      fresh = false;
      const k = Math.min(W / video.videoWidth, H / video.videoHeight);
      const w = video.videoWidth * k;
      const h = video.videoHeight * k;
      if (w < W || h < H) ctx.fillRect(0, 0, W, H);
      ctx.drawImage(video, (W - w) / 2, (H - h) / 2, w, h);
      busy = true;
      canvas.toBlob(
        (blob) => {
          busy = false;
          if (blob && alive && ws?.readyState === WebSocket.OPEN) {
            ws.send(blob);
            count += 1;
          }
        },
        "image/jpeg",
        QUALITY,
      );
    };

    const awake = async () => {
      try {
        const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock;
        if (wl && !document.hidden) lock = await wl.request("screen");
      } catch {
        /* older iOS: the screen may dim */
      }
    };
    const onVisible = () => {
      if (!document.hidden) void awake();
    };

    const report = () => {
      if (stream) setCam({ state: "on", stream, sent: count, portrait: video.videoHeight > video.videoWidth, restarts });
      count = 0;
    };

    /** Open the camera; again = it froze, so drop the old stream first (the socket and the timers stay). */
    const open = async (again: boolean) => {
      if (reopening) return;
      reopening = true;
      if (again) {
        restarts += 1;
        stream?.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: "user", width: { ideal: W }, height: { ideal: H }, frameRate: { ideal: 30 } },
        });
        if (!alive) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        s.getVideoTracks().forEach((t) => t.addEventListener("ended", () => void open(true)));
        video.srcObject = s;
        await video.play().catch(() => undefined);
        lastTime = -1;
        changedAt = performance.now();
        if (rvfc && !watching) {
          watching = true;
          video.requestVideoFrameCallback(onPicture);
        }
        report();
      } catch {
        if (alive && !again) setCam({ ...OFF, state: "denied" });
        if (alive && again) timers.push(window.setTimeout(() => void open(true), 2000));
      } finally {
        reopening = false;
      }
    };

    void open(false).then(() => {
      if (!alive || !stream) return;
      connect();
      void awake();
      document.addEventListener("visibilitychange", onVisible);
      timers.push(window.setInterval(frame, 33));
      timers.push(window.setInterval(report, 1000));
    });

    return () => {
      alive = false;
      timers.forEach((t) => {
        window.clearInterval(t);
        window.clearTimeout(t);
      });
      document.removeEventListener("visibilitychange", onVisible);
      ws?.close();
      stream?.getTracks().forEach((t) => t.stop());
      void lock?.release().catch(() => undefined);
      video.remove();
      setCam(OFF);
    };
  }, [enabled, base]);

  if (!enabled || !base) return OFF;
  if (cam.state === "off") return { ...cam, state: canUseCamera() ? "asking" : "unavailable" };
  return cam;
}
