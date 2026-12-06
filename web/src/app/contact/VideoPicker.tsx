"use client";

import { useEffect, useState, type FormEvent } from "react";
import { favVideos, setFavVideo } from "@/lib/mealo/data";
import { useMealo } from "@/lib/mealo/store";
import type { FavVideo } from "@/lib/mealo/types";
import s from "./contact.module.css";

export type Video = { id: string; list?: string; title?: string };

const RECENT_KEY = "mealo.videos";
type Found = { id: string; title: string; channel: string };
type Answer = { enabled?: boolean; hasKey?: boolean; items?: Found[]; error?: string };

/** A YouTube address (watch, youtu.be, shorts, live, embed, playlist) or a bare video id -> what to embed. */
export function parseVideo(text: string): Video | null {
  const t = text.trim();
  if (/^[\w-]{11}$/.test(t)) return { id: t };
  if (!/youtu/.test(t)) return null;
  try {
    const u = new URL(t.startsWith("http") ? t : `https://${t}`);
    if (!/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(u.hostname)) return null;
    const list = u.searchParams.get("list") ?? undefined;
    const id = u.hostname.endsWith("youtu.be") ? u.pathname.slice(1) : (u.searchParams.get("v") ?? /^\/(?:shorts|live|embed)\/([\w-]{11})/.exec(u.pathname)?.[1] ?? "");
    return /^[\w-]{11}$/.test(id) ? { id, list } : null;
  } catch {
    return null;
  }
}

export function recentVideos(): Video[] {
  try {
    const list = JSON.parse(window.localStorage.getItem(RECENT_KEY) ?? "[]") as Video[];
    return Array.isArray(list) ? list.filter((v) => typeof v?.id === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}
export function rememberVideo(v: Video): void {
  try {
    window.localStorage.setItem(RECENT_KEY, JSON.stringify([v, ...recentVideos().filter((x) => x.id !== v.id)].slice(0, 6)));
  } catch {
    /* private mode: no list of recent videos */
  }
}

const ERRORS: Record<string, string> = {
  quota: "오늘 검색할 수 있는 횟수를 다 썼어요. 즐겨 보는 영상에서 고르거나 주소를 붙여 넣어 주세요.",
  "bad-key": "구글 키가 맞지 않거나 YouTube Data API가 켜져 있지 않아요. 아래에서 키를 다시 넣어 주세요.",
  offline: "이 컴퓨터가 인터넷에 연결되어 있지 않아요.",
  failed: "검색하지 못했어요. 잠시 뒤 다시 해 주세요.",
};

function Tile({ v, fav, onPick, onFav }: { v: Video; fav: boolean; onPick: () => void; onFav: () => void }) {
  return (
    <li>
      <button type="button" onClick={onPick}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" />
        <span>{v.title || "영상"}</span>
      </button>
      <button type="button" className={s.liveVideoStar} aria-pressed={fav} onClick={onFav} aria-label={fav ? "즐겨 보는 영상에서 빼기" : "즐겨 보는 영상에 넣기"}>
        {fav ? "★" : "☆"}
      </button>
    </li>
  );
}

/**
 * Choosing the video to watch while eating: search (the owner's YouTube key on the PC, /api/video), the videos starred before
 * (kept with the app's data, so every device shows them), the ones watched lately on this device, or a pasted address.
 */
export function VideoPicker({ onPick }: { onPick: (v: Video) => void }) {
  const favs = useMealo(favVideos) ?? [];
  const [text, setText] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState<{ enabled: boolean; hasKey: boolean } | null>(null);
  const [keyText, setKeyText] = useState("");
  const [recent] = useState(recentVideos);

  useEffect(() => {
    fetch("/api/video")
      .then((r) => r.json())
      .then((d: Answer) => setSearch({ enabled: d.enabled === true, hasKey: d.hasKey === true }))
      .catch(() => setSearch({ enabled: false, hasKey: false }));
  }, []);

  const go = async (value: string) => {
    const link = parseVideo(value);
    if (link) return onPick(link);
    const q = value.trim();
    if (!q) return;
    if (!search?.enabled) return setNote("유튜브 주소를 넣어 주세요. 영상의 공유 → 링크 복사로 받을 수 있어요.");
    if (!search.hasKey) return setNote("검색하려면 아래에 구글 키를 한 번 넣어 주세요. 주소를 붙여 넣으면 키 없이도 볼 수 있어요.");
    setBusy(true);
    setNote("");
    const d = (await fetch(`/api/video?q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .catch(() => ({ error: "failed" }))) as Answer;
    setBusy(false);
    setFound(d.items ?? []);
    setNote(d.error ? (ERRORS[d.error] ?? ERRORS.failed) : d.items?.length ? "" : "찾은 영상이 없어요. 다른 말로 찾아 보세요.");
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void go(text);
  };
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      setText(t);
      void go(t);
    } catch {
      setNote("붙여 넣지 못했어요. 입력 칸을 길게 눌러 붙여 넣어 주세요.");
    }
  };
  const saveKey = async (e: FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: keyText }) })
      .then((x) => x.json() as Promise<{ ok?: boolean; hasKey?: boolean }>)
      .catch(() => null);
    if (!r?.ok) return setNote("키 모양이 아니에요. 구글 클라우드에서 복사한 API 키를 그대로 넣어 주세요.");
    setSearch({ enabled: true, hasKey: r.hasKey === true });
    setKeyText("");
    setNote("키를 저장했어요. 이제 찾고 싶은 말을 넣어 보세요.");
  };
  const isFav = (id: string) => favs.some((f) => f.id === id);
  const toggle = (v: FavVideo) => setFavVideo(v, !isFav(v.id));
  const tiles = (list: Video[]) =>
    list.map((v) => <Tile key={v.id} v={v} fav={isFav(v.id)} onPick={() => onPick(v)} onFav={() => toggle({ id: v.id, title: v.title ?? "", ...(v.list ? { list: v.list } : {}) })} />);

  return (
    <div className={s.liveVideoPick}>
      <form onSubmit={submit}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={search?.hasKey ? "보고 싶은 영상 찾기 (또는 유튜브 주소)" : "유튜브 주소 붙여 넣기"} enterKeyHint="search" aria-label="영상 찾기" />
        <button type="submit" disabled={busy}>
          {busy ? "찾는 중" : search?.hasKey ? "찾기" : "보기"}
        </button>
        <button type="button" onClick={paste}>
          붙여넣기
        </button>
      </form>
      {note ? <p role="status">{note}</p> : null}
      {found?.length ? <ul>{tiles(found.map((f) => ({ id: f.id, title: f.title })))}</ul> : null}
      {favs.length ? (
        <>
          <h3>즐겨 보는 영상</h3>
          <ul>{tiles(favs)}</ul>
        </>
      ) : null}
      {recent.length ? (
        <>
          <h3>최근에 본 영상</h3>
          <ul>{tiles(recent)}</ul>
        </>
      ) : null}
      {search?.enabled && !search.hasKey ? (
        <form onSubmit={saveKey}>
          <input value={keyText} onChange={(e) => setKeyText(e.target.value)} placeholder="검색용 구글 키 (YouTube Data API v3)" autoComplete="off" aria-label="구글 API 키" />
          <button type="submit">키 저장</button>
        </form>
      ) : null}
      {!found && !favs.length && !recent.length ? <p>영상을 보는 동안에도 식사는 계속 살핍니다. 살펴야 할 때만 캐릭터가 영상 위에 잠깐 나와요.</p> : null}
    </div>
  );
}
