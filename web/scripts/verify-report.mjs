// derive.ts 의 buildReport · findings 가 원본(js/report.js 의 build · findings)과 같은 값을 내는지 확인한다.
//   node --experimental-strip-types scripts/verify-report.mjs
// 원본 data.js 를 가짜 window/localStorage 위에서 그대로 돌리고, report.js 의 두 함수는 아래에 글자 그대로 옮겨 놓았다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import "./ts-resolve.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const mem = new Map();
const localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => void mem.set(k, String(v)),
  removeItem: (k) => void mem.delete(k),
};
globalThis.window = { localStorage };
globalThis.localStorage = localStorage;

new Function("window", "localStorage", readFileSync(join(root, "reference", "16_mealo_web", "js", "data.js"), "utf8"))(globalThis.window, localStorage);
const M = globalThis.window.Mealo;
const U = { pct: (v) => Math.round(v * 100), f1: (v) => (Math.round(v * 10) / 10).toFixed(1) };

// ---- 원본 report.js (build, findings) ----
function build(id, weeks) {
  const days = M.days(), from = days[Math.max(0, days.length - weeks * 5)], to = days[days.length - 1];
  const ss = M.sessionsOf(id, from, to).slice().reverse();
  const sm = ss.map(M.summary);
  const half = Math.floor(ss.length / 2), A = sm.slice(0, half), B = sm.slice(half);
  const avg = (arr, k) => M.mean(arr.map((s) => s[k]));
  const byGroup = {}, byFood = {};
  ss.forEach((s) => s.items.forEach((i) => {
    const g = M.foodInfo(i.food).group; (byGroup[g] = byGroup[g] || { served: 0, eaten: 0 }); byGroup[g].served += i.served; byGroup[g].eaten += i.eaten;
    (byFood[i.food] = byFood[i.food] || { served: 0, eaten: 0, n: 0 }); byFood[i.food].served += i.served; byFood[i.food].eaten += i.eaten; byFood[i.food].n++;
  }));
  const foods = Object.entries(byFood).filter(([, v]) => v.n >= 2).map(([f, v]) => ({ food: f, frac: v.served ? v.eaten / v.served : 0, n: v.n }));
  const chewBy = {}; ss.forEach((s) => s.bites.forEach((b) => { if (!b.target) return; (chewBy[b.food] = chewBy[b.food] || []).push(Math.min(1.2, b.chews / b.target)); }));
  const chewFoods = Object.entries(chewBy).filter(([, a]) => a.length >= 8).map(([f, a]) => ({ food: f, v: M.mean(a) })).sort((a, b) => a.v - b.v);
  return { from, to, ss, sm, A, B, avg, byGroup, foods, chewFoods };
}
function findings(R) {
  const { sm, A, B, avg, foods, byGroup } = R, out = [];
  const reach = avg(sm, 'reach'), d = avg(B, 'reach') - avg(A, 'reach');
  out.push(reach >= 0.85 ? `기준에 가깝게 잘 씹습니다(씹은 정도 ${U.pct(reach)}%).` : reach >= 0.65 ? `기준보다 조금 덜 씹습니다(씹은 정도 ${U.pct(reach)}%).` : `기준보다 많이 덜 씹고 삼킵니다(씹은 정도 ${U.pct(reach)}%).`);
  if (A.length >= 3 && Math.abs(d) >= 0.04) out.push(d > 0 ? `기간 뒤쪽으로 갈수록 더 잘 씹게 되었습니다(${U.pct(avg(A, 'reach'))}% → ${U.pct(avg(B, 'reach'))}%).` : `기간 뒤쪽으로 갈수록 덜 씹습니다(${U.pct(avg(A, 'reach'))}% → ${U.pct(avg(B, 'reach'))}%). 원인을 살펴봐 주세요.`);
  const fast = avg(sm, 'fast'); if (fast > 0.35) out.push(`한 입을 넣고 15초 안에 다음 입을 넣는 일이 잦습니다(${U.pct(fast)}%). 한 입 사이에 숟가락을 내려놓게 도와주면 좋습니다.`);
  const cram = avg(sm, 'cram'); if (cram >= 2) out.push(`씹는 중에 또 넣는 일이 한 끼에 평균 ${U.f1(cram)}번 있습니다.`);
  const intake = avg(sm, 'intake'); out.push(`차린 양의 ${U.pct(intake)}%를 먹습니다.`);
  const low = Object.entries(byGroup).map(([g, v]) => ({ g, f: v.served ? v.eaten / v.served : 0 })).filter((x) => x.f < 0.55).sort((a, b) => a.f - b.f);
  if (low.length) out.push(`${low.map((x) => `${x.g}(${U.pct(x.f)}%)`).join(', ')}을(를) 많이 남깁니다.`);
  const no = foods.filter((x) => x.frac < 0.3).sort((a, b) => a.frac - b.frac).slice(0, 3);
  if (no.length) out.push(`거의 먹지 않는 음식: ${no.map((x) => x.food).join(', ')}.`);
  return out;
}

// ---- 옮긴 것 ----
const data = await import("../src/lib/mealo/data.ts");
const derive = await import("../src/lib/mealo/derive.ts");

const KEYS = ["bites", "chewsPerBite", "reach", "reached", "early", "cram", "fast", "gapMedian", "minutes", "intake", "kcal", "kcalServed", "protein", "proteinServed"];
const seenRules = new Set();
function compare(tag) {
  let n = 0;
  for (const c of M.clients()) {
    for (const weeks of [2, 4]) {
      const want = build(c.id, weeks);
      const got = derive.buildReport(c.id, weeks);
      const at = `${tag} ${c.id} ${weeks}주`;
      assert.equal(got.from, want.from, at);
      assert.equal(got.to, want.to, at);
      assert.deepEqual(got.sessions.map((s) => s.id), want.ss.map((s) => s.id), at);
      for (const k of KEYS) assert.equal(got.avg(k), want.avg(want.sm, k), `${at} avg ${k}`);
      assert.equal(got.firstHalf.length, want.A.length, at);
      assert.deepEqual(JSON.parse(JSON.stringify(got.byGroup)), want.byGroup, at);
      assert.deepEqual(got.foods, want.foods, at);
      assert.deepEqual(got.chewFoods, want.chewFoods, at);
      assert.deepEqual(
        got.groups.map((g) => [g.group, g.frac]),
        M.GROUPS.filter((g) => want.byGroup[g]).map((g) => [g, want.byGroup[g].served ? want.byGroup[g].eaten / want.byGroup[g].served : 0]),
        at,
      );
      const a = findings(want);
      assert.deepEqual(derive.findings(got), a, at);
      a.forEach((t) => seenRules.add(t.replace(/[0-9.]+/g, "#").replace(/[가-힣 ]+\(#%\)(, )?/g, "G").replace(/: .*\.$/, ":")));
      n++;
    }
  }
  return n;
}

let total = compare("가상 데이터");

// 이 기기에서 만든 기록(오늘, 적게 씹고 또 넣는 식사)을 더해도 같은가
const foods = M.menu(M.today()).length ? M.menu(M.today()) : ["쌀밥", "미역국", "제육볶음"];
const made = derive.buildManualSession({ clientId: "M-0002", date: data.today(), minutes: 6, foods: foods.map((food) => ({ food, frac: 0.25, chews: 4 })) }, 4242);
made.bites.forEach((b, i) => (b.cram = i % 2 === 0));
data.addSession(made);
data.addSession({ ...made, id: made.id + "b", clientId: "M-0005" });
M.store.removeSession("-"); // 원본의 기록 캐시 비우기
assert.ok(M.sessionsOf("M-0002").some((s) => s.id === made.id), "원본도 저장된 기록을 읽는다");
total += compare("저장한 기록 추가");

// 요약(한 줄)도 원본 pages.js 의 규칙과 같은 글자인지: 다섯 문장이 모두 derive 에 있다
const lines = new Set(M.clients().map((c) => derive.oneLine(derive.recent(c.id))).flatMap((l) => l.split(" · ")));
for (const l of lines) assert.ok(["꼭꼭 잘 씹어요", "덜 씹고 삼키는 편이에요", "빨리 먹는 편이에요", "남기는 양이 많아요", "무난하게 먹고 있어요"].includes(l), l);

console.log(`report: ${total}/${total} pass (이용자 ${M.clients().length}명 × 2주·4주 × 2가지 데이터)`);
console.log(`findings 문장 종류 ${seenRules.size}가지:`);
[...seenRules].sort().forEach((t) => console.log("  · " + t));
