// Mealo 데이터 계층 (js/data.js 를 옮긴 것).
// 원칙: 측정 기록에는 이름이 없다. 기록은 식별 번호(M-0001)만 갖고, 번호 ↔ 이름 표(키)는 다른 저장 칸(mealo.keys)에 따로 둔다.
// 이용자·식단·식사 기록은 전부 가상 데이터다. 저장은 이 브라우저(localStorage)뿐이다.
// 서버에서 import 해도 안전하다: window/localStorage 는 함수 안에서만 만진다.
import foodDb from "./food-db.json";
import {
  CLIENTS,
  DEFAULT_KEYS,
  FOODS,
  GROUPS,
  UNKNOWN_FOOD,
  defaultMenu,
  isWeekend,
  makeSession,
  parseBitesCsv,
  sortSessions,
  summarize,
  weekdays,
  ymd,
} from "./core";
import type {
  Client,
  ClientId,
  ClientKey,
  FavVideo,
  FoodInfo,
  FoodTable,
  KeyTable,
  KeysExport,
  MenuTable,
  NoteTable,
  RecordsExport,
  Session,
  SessionId,
  SessionSummary,
  Ymd,
} from "./types";

export { CLIENTS, DEFAULT_KEYS, FOODS, GROUPS, clamp, isWeekend, mean, pad, parseYmd, ymd } from "./core";

/** localStorage 칸 이름. 원본과 같은 이름·같은 값 형식. */
export const STORAGE_KEYS = {
  keys: "mealo.keys",
  menus: "mealo.menus",
  foods: "mealo.foods",
  sessions: "mealo.sessions",
  notes: "mealo.notes",
  showNames: "mealo.showNames",
  /** 보호자용: 보호자가 관리사에게 전하는 말(이용자 번호 → 글) */
  familyNotes: "mealo.familyNotes",
  /** 보호자용(데모): 마지막으로 고른 이용자 번호 */
  familyClient: "mealo.familyClient",
} as const;

// 저장소가 막힌 환경(일부 iframe·보안 설정)에서는 window.localStorage 를 읽는 것만으로 예외가 난다.
function hasStorage(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return !!window.localStorage;
  } catch {
    return false;
  }
}

// ---------- 실제 모드: 내 PC의 앱 서버(DB)와 맞춘다 ----------
// 앱 서버(scripts/server/serve.mjs)로 열었을 때만 켜진다(app/layout 이 window.__MEALO_DB 를 심는다). 그때는 가상 데이터가 없고,
// 아래 표들은 localStorage 대신 서버 DB(/api/db)의 행과 맞춘 메모리 사본에서 읽고 쓴다. 읽기 함수는 그대로 동기다.
const SYNCED: Record<string, string> = {
  "mealo.clients": "clients",
  "mealo.keys": "keys",
  "mealo.menus": "menus",
  "mealo.foods": "foods",
  "mealo.sessions": "sessions",
  "mealo.notes": "notes",
  "mealo.familyNotes": "familyNotes",
  "mealo.favVideos": "videos",
};
type RemoteOp = { t: string; k: string; v: unknown | null };
const remote = { ready: false, started: false, rev: 0, mem: {} as Record<string, Record<string, unknown>>, pending: [] as RemoteOp[], busy: false, failed: false };

/** 앱 서버의 DB를 쓰는 실제 모드인가(가상 데이터 없음). */
export const isReal = (): boolean => typeof window !== "undefined" && (window as unknown as { __MEALO_DB?: boolean }).__MEALO_DB === true;
/** 화면을 그려도 되는가: 실제 모드에서는 서버에서 처음 받아 온 뒤. */
export const dataReady = (): boolean => !isReal() || remote.ready;
/** 서버에 아직 못 올린 변경이 있고 마지막 시도가 실패했는가. */
export const syncFailed = (): boolean => remote.failed;

async function flush(): Promise<void> {
  if (remote.busy || !remote.pending.length) return;
  remote.busy = true;
  const ops = remote.pending.slice();
  try {
    const r = await fetch("/api/db", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ops }) });
    if (!r.ok) throw new Error(String(r.status));
    remote.pending.splice(0, ops.length);
    if (remote.failed) {
      remote.failed = false;
      notifyChanged();
    }
  } catch {
    if (!remote.failed) {
      remote.failed = true;
      notifyChanged();
    }
  }
  remote.busy = false;
  if (remote.pending.length && !remote.failed) void flush();
}

async function pull(): Promise<void> {
  await flush();
  try {
    const r = (await (await fetch(`/api/db?since=${remote.rev}`, { cache: "no-store" })).json()) as { enabled?: boolean; rev?: number; rows?: RemoteOp[] };
    if (!r.enabled) return;
    let changed = !remote.ready;
    for (const row of r.rows ?? []) {
      if (remote.pending.some((p) => p.t === row.t && p.k === row.k)) continue; // 이 기기에서 방금 고친 행이 먼저다
      const table = (remote.mem[row.t] ??= {});
      const had = row.k in table ? JSON.stringify(table[row.k]) : undefined;
      if (row.v === null) delete table[row.k];
      else table[row.k] = row.v;
      if (had !== (row.v === null ? undefined : JSON.stringify(row.v))) changed = true;
    }
    remote.rev = r.rev ?? remote.rev;
    remote.ready = true;
    if (changed) notifyChanged();
  } catch {
    /* 서버가 잠깐 안 보이면 다음 차례에 다시 */
  }
}

/** 실제 모드에서 서버와 맞추기 시작한다(store.ts 가 한 번 부른다). */
export function startSync(): void {
  if (!isReal() || remote.started) return;
  remote.started = true;
  void pull();
  window.setInterval(() => {
    if (!document.hidden) void pull();
  }, 4000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void pull();
  });
}

function remoteGet<T>(k: string, d: T): T {
  const table = remote.mem[SYNCED[k]] ?? {};
  return (Array.isArray(d) ? Object.values(table) : { ...table }) as T;
}
function remoteSet(k: string, v: unknown): void {
  const t = SYNCED[k];
  const next = (Array.isArray(v) ? Object.fromEntries((v as { id: string }[]).map((x) => [x.id, x])) : { ...(v as object) }) as Record<string, unknown>;
  const prev = remote.mem[t] ?? {};
  for (const key of Object.keys(next)) if (JSON.stringify(prev[key]) !== JSON.stringify(next[key])) remote.pending.push({ t, k: key, v: next[key] });
  for (const key of Object.keys(prev)) if (!(key in next)) remote.pending.push({ t, k: key, v: null });
  remote.mem[t] = next;
  void flush();
}

function lsGet<T>(k: string, d: T): T {
  if (SYNCED[k] && isReal()) return remoteGet(k, d);
  if (!hasStorage()) return d;
  try {
    const v = window.localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : d;
  } catch {
    return d;
  }
}
function lsSet(k: string, v: unknown): void {
  if (SYNCED[k] && isReal()) return remoteSet(k, v);
  if (!hasStorage()) return;
  try {
    window.localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* 저장 못 해도 화면은 동작 */
  }
}
function lsDel(k: string): void {
  if (SYNCED[k] && isReal()) return; // 서버의 데이터는 '이 기기 지우기'로 지우지 않는다
  if (!hasStorage()) return;
  try {
    window.localStorage.removeItem(k);
  } catch {
    /* */
  }
}

// ---------- 바뀜 알림 (store.ts 의 훅이 구독한다) ----------
let version = 0;
const listeners = new Set<() => void>();
let sessionCache: { day: Ymd; list: Session[] } | null = null;
let summaryCache = new WeakMap<Session, SessionSummary>();

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
/** 저장된 데이터가 바뀔 때마다 1씩 오른다. */
export const getVersion = (): number => version;
/** 캐시를 버리고 구독자에게 알린다. 아래 쓰기 함수들이 부른다. 다른 탭에서 바뀌었을 때도 store.ts 가 부른다. */
export function notifyChanged(): void {
  sessionCache = null;
  summaryCache = new WeakMap();
  version++;
  listeners.forEach((l) => l());
}

// ---------- 저장소: 식별 키 ----------
export const keys = (): KeyTable => ({ ...(isReal() ? {} : DEFAULT_KEYS), ...lsGet<KeyTable>(STORAGE_KEYS.keys, {}) });
export function setKey(id: ClientId, v: ClientKey): void {
  const k = lsGet<KeyTable>(STORAGE_KEYS.keys, {});
  k[id] = v;
  lsSet(STORAGE_KEYS.keys, k);
  notifyChanged();
}

// ---------- 저장소: 식단·음식 ----------
/** 사람이 고친 식단만 {날짜: [음식]}. 화면에는 `menu(date)` 를 쓴다. */
export const storedMenus = (): MenuTable => lsGet<MenuTable>(STORAGE_KEYS.menus, {});
export function setMenu(date: Ymd, foods: string[]): void {
  const m = lsGet<MenuTable>(STORAGE_KEYS.menus, {});
  m[date] = foods;
  lsSet(STORAGE_KEYS.menus, m);
  notifyChanged();
}
export const customFoods = (): FoodTable => lsGet<FoodTable>(STORAGE_KEYS.foods, {});
export function setCustomFood(name: string, info: FoodInfo): void {
  const f = lsGet<FoodTable>(STORAGE_KEYS.foods, {});
  f[name] = info;
  lsSet(STORAGE_KEYS.foods, f);
  notifyChanged();
}
/** 기본 음식 + 추가한 음식. */
export const allFoods = (): FoodTable => ({ ...FOODS, ...customFoods() });
/** 음식 값. 표에 없으면 '기타' 기본값(1인분 60 g, 80 kcal, 단백질 3 g, 기준 20회). */
const DB_GROUPS: FoodInfo["group"][] = [...GROUPS, "기타"];
const DISHES = foodDb as unknown as Record<string, [number, number, number, number, number, number]>;
const DISH_NAMES = Object.keys(DISHES).sort((x, y) => y.length - x.length);
const dishCache = new Map<string, FoodInfo | null>();

/** A dish from the public nutrition table (food-db.json, see scripts/food-db): exact name first, then the longest dish name inside it. */
function dishInfo(raw: string): FoodInfo | null {
  const name = raw.replace(/\s+/g, "").replace(/까스/g, "가스");
  const hit = dishCache.get(name);
  if (hit !== undefined) return hit;
  let info: FoodInfo | null = FOODS[name] ?? null;
  if (!info) {
    const key = DISHES[name] ? name : DISH_NAMES.find((n) => n.length >= 3 && name.includes(n));
    const row = key ? DISHES[key] : undefined;
    const inTable = Object.keys(FOODS).find((n) => n.length >= 3 && name.includes(n));
    if (row && !(inTable && inTable.length >= (key ?? "").length)) {
      info = { group: DB_GROUPS[row[0]] ?? "기타", g: row[1], kcal: row[2], protein: row[3], base: row[4], ...(row[5] ? { sip: true } : {}) };
    } else if (inTable) info = FOODS[inTable];
  }
  dishCache.set(name, info);
  return info;
}

/** 이름으로 음식 값을 찾는다: 손으로 만든 표 → 이 기기에서 추가한 음식 → 공공 영양성분표(같은 이름, 없으면 이름에 들어 있는 가장 긴 음식) → 기본값. */
export const foodInfo = (name: string): FoodInfo => FOODS[name] || customFoods()[name] || dishInfo(name) || UNKNOWN_FOOD;

// ---------- 저장소: 이 브라우저에서 생긴 식사 기록 ----------
export const storedSessions = (): Session[] => lsGet<Session[]>(STORAGE_KEYS.sessions, []);
export function addSession(s: Session): void {
  const a = lsGet<Session[]>(STORAGE_KEYS.sessions, []);
  a.push(s);
  lsSet(STORAGE_KEYS.sessions, a);
  notifyChanged();
}
export function removeSession(id: SessionId): void {
  lsSet(
    STORAGE_KEYS.sessions,
    lsGet<Session[]>(STORAGE_KEYS.sessions, []).filter((s) => s.id !== id),
  );
  notifyChanged();
}
/** 이 브라우저에서 만든 기록인가(지울 수 있는 기록). */
export const isStoredSession = (id: SessionId): boolean => storedSessions().some((s) => s.id === id);

// ---------- 저장소: 메모·이름 보이기·지우기 ----------
export const notes = (): NoteTable => lsGet<NoteTable>(STORAGE_KEYS.notes, {});
export const note = (id: ClientId): string => notes()[id] || "";
export function setNote(id: ClientId, text: string): void {
  const n = lsGet<NoteTable>(STORAGE_KEYS.notes, {});
  n[id] = text;
  lsSet(STORAGE_KEYS.notes, n);
  notifyChanged();
}
/** 즐겨 보는 영상(식사하면서 보는 영상 화면의 별표). 실제 모드에서는 모든 기기가 같이 본다. */
export const favVideos = (): FavVideo[] => Object.values(lsGet<Record<string, FavVideo>>("mealo.favVideos", {}));
export function setFavVideo(v: FavVideo, on: boolean): void {
  const all = lsGet<Record<string, FavVideo>>("mealo.favVideos", {});
  if (on) all[v.id] = v;
  else delete all[v.id];
  lsSet("mealo.favVideos", all);
  notifyChanged();
}
/** 보호자용: 보호자가 관리사에게 전하는 말. 없으면 "". */
export const familyNote = (id: ClientId): string => lsGet<NoteTable>(STORAGE_KEYS.familyNotes, {})[id] || "";
export function setFamilyNote(id: ClientId, text: string): void {
  const n = lsGet<NoteTable>(STORAGE_KEYS.familyNotes, {});
  n[id] = text;
  lsSet(STORAGE_KEYS.familyNotes, n);
  notifyChanged();
}
/** 보호자용(데모): 마지막으로 고른 이용자. 로그인이 없어서 두는 값이며, 없는 번호면 null. */
export const familyClient = (): ClientId | null => {
  const id = lsGet<string | null>(STORAGE_KEYS.familyClient, null);
  return id && clients().some((c) => c.id === id) ? id : null;
};
export function setFamilyClient(id: ClientId | null): void {
  if (id) lsSet(STORAGE_KEYS.familyClient, id);
  else lsDel(STORAGE_KEYS.familyClient);
  notifyChanged();
}
export const namesVisible = (): boolean => lsGet<boolean>(STORAGE_KEYS.showNames, true);
export function setNamesVisible(v: boolean): void {
  lsSet(STORAGE_KEYS.showNames, !!v);
  notifyChanged();
}
/** 이 기기에서 만든 것(키·식단·음식·기록·메모·이름 보이기)을 모두 지운다. */
export function reset(): void {
  Object.values(STORAGE_KEYS).forEach(lsDel);
  notifyChanged();
}

// ---------- 이용자 ----------
/** 이용자. 실제 모드에서는 등록한 사람들(번호 순), 아니면 가상 이용자 6명. */
export const clients = (): Client[] =>
  isReal() ? Object.values(lsGet<Record<ClientId, Client>>("mealo.clients", {})).sort((a, b) => a.id.localeCompare(b.id)) : CLIENTS;
export const client = (id: ClientId): Client | undefined => clients().find((c) => c.id === id);
/** 다음 식별 번호(M-0001 …). 지운 번호는 다시 쓰지 않도록 기록에 남은 번호도 본다. */
export function nextClientId(): ClientId {
  const used = [...clients().map((c) => c.id), ...storedSessions().map((s) => s.clientId), ...Object.keys(keys())];
  const top = Math.max(0, ...used.map((id) => Number(/^M-(\d+)$/.exec(id)?.[1] ?? 0)));
  return `M-${String(top + 1).padStart(4, "0")}`;
}
/** 이용자를 등록하거나 고친다(실제 모드). 측정 쪽 정보와 이름 키는 서로 다른 표에 들어간다. */
export function saveClient(c: Pick<Client, "id" | "birthYear" | "sex" | "texture"> & Partial<Client>, key: ClientKey): void {
  const all = lsGet<Record<ClientId, Client>>("mealo.clients", {});
  const fresh = { since: today().slice(0, 7), trait: { chew: 0.8, fast: 0.3, veg: 0.6, improve: 0 } };
  all[c.id] = { ...fresh, ...(all[c.id] as Client | undefined), ...c };
  lsSet("mealo.clients", all);
  const k = lsGet<KeyTable>(STORAGE_KEYS.keys, {});
  k[c.id] = key;
  lsSet(STORAGE_KEYS.keys, k);
  notifyChanged();
}
/** 이용자와 그 이름 키를 지운다(실제 모드). 식사 기록은 번호만 가진 채 남는다. */
export function removeClient(id: ClientId): void {
  const all = lsGet<Record<ClientId, Client>>("mealo.clients", {});
  delete all[id];
  lsSet("mealo.clients", all);
  const k = lsGet<KeyTable>(STORAGE_KEYS.keys, {});
  delete k[id];
  lsSet(STORAGE_KEYS.keys, k);
  notifyChanged();
}
export const age = (c: Client): number => new Date().getFullYear() - c.birthYear;
/** 화면에 보일 이름: '이름 보이기'가 꺼져 있으면 번호만. */
/** 보호자용에서 쓰는 이름: 이름 보이기와 상관없이 늘 이름(보호자는 자기 가족의 이름만 본다). */
export const nameOf = (id: ClientId): string => keys()[id]?.name || id;
export const label = (id: ClientId): string => (namesVisible() ? keys()[id]?.name || id : id);
/** 이름이 보일 때만 키(이름·반·보호자)를 돌려준다. 꺼져 있으면 null. */
export const visibleKey = (id: ClientId): ClientKey | null => (namesVisible() ? keys()[id] || null : null);

// ---------- 날짜: 오늘까지의 평일 24일 ----------
export const today = (): Ymd => ymd(new Date());
export const days = (): Ymd[] => weekdays(24, new Date());

// ---------- 식단 ----------
/** 그날 점심. 고친 식단이 있으면 그것, 없으면 가상 식단(주말은 빈 식단). */
export const menu = (date: Ymd): string[] => storedMenus()[date] || (isReal() || isWeekend(date) ? [] : defaultMenu(date));

// ---------- 식사 기록 ----------
/** 모든 식사 기록(가상 + 이 브라우저에서 만든 것), 최근 것이 앞. 오늘의 가상 기록은 없다(식사 화면에서 만든다). */
export function sessions(): Session[] {
  const now = today();
  if (sessionCache && sessionCache.day === now) return sessionCache.list;
  const dayList = days();
  const out: Session[] = [];
  (isReal() ? [] : CLIENTS).forEach((c) =>
    dayList.forEach((d, i) => {
      if (d === now) return;
      const s = makeSession(c, d, i, menu(d), foodInfo);
      if (s) out.push(s);
    }),
  );
  storedSessions().forEach((s) => out.push(s));
  sortSessions(out);
  if (hasStorage()) sessionCache = { day: now, list: out };
  return out;
}
export const session = (id: SessionId): Session | undefined => sessions().find((s) => s.id === id);
export const sessionsOf = (clientId: ClientId, fromDate?: Ymd, toDate?: Ymd): Session[] =>
  sessions().filter((s) => s.clientId === clientId && (!fromDate || s.date >= fromDate) && (!toDate || s.date <= toDate));

/** 한 끼 요약(명세 4번의 계산 규칙). */
export function summary(s: Session): SessionSummary {
  const hit = summaryCache.get(s);
  if (hit) return hit;
  const m = summarize(s, foodInfo);
  summaryCache.set(s, m);
  return m;
}

// ---------- 측정 앱 기록 가져오기 ----------
/** `<세션>_bites.csv` 글자를 한 끼 기록으로 바꾼다(저장은 하지 않는다 → `addSession`). 형식이 아니면 Error. */
export const importBitesCsv = (text: string, clientId: ClientId, date: Ymd): Session =>
  parseBitesCsv(text, clientId, date, foodInfo, Date.now());

// ---------- 내보내기 ----------
/** 이름 없는 측정 기록. */
export const exportRecords = (): RecordsExport => ({
  about: "Mealo 측정 기록(비식별). 이름·연락처 없음. 식별 번호만 있음. 번호 ↔ 이름 표는 이 파일에 없다.",
  exported: new Date().toISOString(),
  clients: clients().map((c) => ({ id: c.id, birthYear: c.birthYear, sex: c.sex, texture: c.texture })),
  sessions: sessions().map((s) => ({
    id: s.id,
    clientId: s.clientId,
    date: s.date,
    meal: s.meal,
    durationS: s.durationS,
    items: s.items,
    bites: s.bites,
    source: s.source,
    stored: s.stored,
  })),
});
/** 식별 키(번호 ↔ 이름). 측정 기록과 따로 보관한다. */
export const exportKeys = (): KeysExport => ({
  about: "Mealo 식별 키(번호 ↔ 이름). 측정 기록과 따로, 접근 권한이 있는 사람만 보관한다.",
  exported: new Date().toISOString(),
  keys: keys(),
});

/** 글자를 파일로 내려받는다(브라우저 전용). */
export function download(name: string, text: string, type = "application/json"): void {
  if (typeof document === "undefined") return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}
const stamp = (): string => today().replace(/-/g, "");
/** `mealo_records_YYYYMMDD.json` 내려받기. */
export const downloadRecords = (): void => download(`mealo_records_${stamp()}.json`, JSON.stringify(exportRecords(), null, 1));
/** `mealo_KEY_YYYYMMDD.json` 내려받기. */
export const downloadKeys = (): void => download(`mealo_KEY_${stamp()}.json`, JSON.stringify(exportKeys(), null, 1));
