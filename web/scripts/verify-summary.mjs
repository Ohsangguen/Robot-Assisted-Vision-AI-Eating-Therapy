// 옮긴 계산이 원본과 같은지 확인한다.
//   node --experimental-strip-types scripts/verify-summary.mjs
// 1) handoff/data/sessions.json 의 각 끼에 summarize 를 돌려 session_summaries.json 과 모든 칸을 견준다.
//    (내보내기 스크립트 export_data.js 가 소수 둘째 자리·정수로 반올림해 적었으므로 같은 반올림을 한 뒤 견준다.)
// 2) 내보낸 날을 '오늘'로 놓고 가상 데이터를 다시 만들어 menus.json · sessions.json 과 같은지 견준다.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CLIENTS,
  FOODS,
  UNKNOWN_FOOD,
  defaultMenu,
  isWeekend,
  makeSession,
  parseYmd,
  sortSessions,
  summarize,
  weekdays,
} from "../src/lib/mealo/core.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = join(root, "reference", "16_mealo_web", "handoff", "data");
const load = (name) => JSON.parse(readFileSync(join(dataDir, name), "utf8"));

const foodsJson = load("foods.json");
const sessions = load("sessions.json");
const expected = load("session_summaries.json");
const menus = load("menus.json");

const table = Object.fromEntries(
  foodsJson.map((f) => [f.name, { group: f.group, g: f.servingG, kcal: f.kcal, protein: f.proteinG, base: f.baseChews, ...(f.sip ? { sip: true } : {}) }]),
);
const foodInfo = (name) => table[name] ?? UNKNOWN_FOOD;

const r2 = (v) => Math.round(v * 100) / 100;
const exported = (s) => {
  const m = summarize(s, foodInfo);
  return {
    id: s.id,
    clientId: s.clientId,
    date: s.date,
    bites: m.bites,
    chewsPerBite: r2(m.chewsPerBite),
    reach: r2(m.reach),
    reached: r2(m.reached),
    early: r2(m.early),
    cram: m.cram,
    fast: r2(m.fast),
    gapMedianS: m.gapMedian,
    minutes: r2(m.minutes),
    intake: r2(m.intake),
    kcal: Math.round(m.kcal),
    kcalServed: Math.round(m.kcalServed),
    proteinG: r2(m.protein),
    proteinServedG: r2(m.proteinServed),
  };
};

let failed = false;
const show = (v) => JSON.stringify(v);

// ---- 1) 한 끼 요약 ----
const byId = new Map(expected.map((e) => [e.id, e]));
const mismatches = [];
let pass = 0;
for (const s of sessions) {
  const want = byId.get(s.id);
  const got = exported(s);
  if (!want) {
    mismatches.push(`${s.id}: session_summaries.json 에 없음`);
    continue;
  }
  const keys = new Set([...Object.keys(want), ...Object.keys(got)]);
  const diff = [...keys].filter((k) => want[k] !== got[k]);
  if (diff.length) mismatches.push(`${s.id}: ${diff.map((k) => `${k} 기대 ${show(want[k])} / 실제 ${show(got[k])}`).join(", ")}`);
  else pass++;
}
console.log(`summary: ${pass}/${sessions.length} pass` + (expected.length !== sessions.length ? ` (요약 파일은 ${expected.length}건)` : ""));
mismatches.slice(0, 10).forEach((m) => console.log("  ✗ " + m));
if (pass !== sessions.length || expected.length !== sessions.length) failed = true;

// ---- 2) 음식 표 · 가상 데이터 생성 ----
const foodDiff = foodsJson.filter((f) => show(table[f.name]) !== show(FOODS[f.name]));
const foodOk = !foodDiff.length && foodsJson.length === Object.keys(FOODS).length;
console.log(`foods: ${foodOk ? "pass" : "FAIL"} (${foodsJson.length}가지)`);
if (!foodOk) failed = true;

const menuDays = Object.keys(menus);
const exportDay = menuDays[menuDays.length - 1];
const days = weekdays(24, parseYmd(exportDay));
const menuOf = (d) => (isWeekend(d) ? [] : defaultMenu(d));
const menuOk = show(days) === show(menuDays) && days.every((d) => show(menuOf(d)) === show(menus[d]));
console.log(`menus: ${menuOk ? "pass" : "FAIL"} (${days.length}일, 내보낸 날 ${exportDay})`);
if (!menuOk) failed = true;

const builtin = (name) => FOODS[name] ?? UNKNOWN_FOOD;
const generated = [];
CLIENTS.forEach((c) =>
  days.forEach((d, i) => {
    if (d === exportDay) return;
    const s = makeSession(c, d, i, menuOf(d), builtin);
    if (s) generated.push(s);
  }),
);
sortSessions(generated);
const canon = (s) => show({ id: s.id, clientId: s.clientId, date: s.date, meal: s.meal, start: s.start, durationS: s.durationS, source: s.source, stored: s.stored, items: s.items, bites: s.bites });
let genPass = 0;
const genMiss = [];
sessions.forEach((want, i) => {
  const got = generated[i];
  if (got && canon(got) === canon(want)) genPass++;
  else genMiss.push(`${i}번째: 기대 ${want.id} / 실제 ${got ? got.id : "없음"}`);
});
console.log(`generator: ${genPass}/${sessions.length} pass (만든 기록 ${generated.length}건, ${generated.reduce((a, s) => a + s.bites.length, 0)}입)`);
genMiss.slice(0, 5).forEach((m) => console.log("  ✗ " + m));
if (genPass !== sessions.length || generated.length !== sessions.length) failed = true;

process.exit(failed ? 1 : 0);
