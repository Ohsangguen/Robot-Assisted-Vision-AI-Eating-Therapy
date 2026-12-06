// 보호자용 계산(src/lib/mealo/insight.ts · insight-trends.ts)이 내보낸 기록과 맞는지 확인한다.
//   node --experimental-strip-types scripts/verify-insight.mjs
// 음식별·종류별 먹은 비율과 영양 합계를 sessions.json 에서 따로 다시 세어 견주고, 리포트와 같은 규칙(앞 절반·뒤 절반)을 확인한다.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import "./ts-resolve.mjs";

const core = await import("../src/lib/mealo/core.ts");
const I = await import("../src/lib/mealo/insight.ts");
const T = await import("../src/lib/mealo/insight-trends.ts");

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const load = (name) => JSON.parse(readFileSync(join(root, "reference", "16_mealo_web", "handoff", "data", name), "utf8"));
const table = Object.fromEntries(load("foods.json").map((f) => [f.name, { group: f.group, g: f.servingG, kcal: f.kcal, protein: f.proteinG, base: f.baseChews, ...(f.sip ? { sip: true } : {}) }]));
const foodInfo = (name) => table[name] ?? core.UNKNOWN_FOOD;
const all = load("sessions.json");
const expected = new Map(load("session_summaries.json").map((x) => [x.id, x]));
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);
const ids = [...new Set(all.map((s) => s.clientId))].sort();
let foodsChecked = 0;

for (const id of ids) {
  const ss = all.filter((s) => s.clientId === id).sort((a, b) => a.date.localeCompare(b.date));
  const meals = ss.map((session) => ({ session, sum: core.summarize(session, foodInfo) }));

  // 1) 음식별: 차린 g · 먹은 g 를 따로 더해 견준다. 순서는 먹은 비율이 높은 것부터, 구간은 0.3 / 0.55 / 0.85.
  const foods = I.foodStats(ss, foodInfo);
  for (const f of foods) {
    const items = ss.flatMap((s) => s.items.filter((i) => i.food === f.food));
    const served = items.reduce((a, i) => a + i.served, 0);
    const eaten = items.reduce((a, i) => a + i.eaten, 0);
    assert.equal(f.n, items.length);
    near(f.frac, served ? eaten / served : 0);
    assert.equal(f.band, f.frac < 0.3 ? "rarely" : f.frac < 0.55 ? "leaves" : f.frac >= 0.85 ? "well" : "ok");
    const bites = ss.flatMap((s) => s.bites.filter((b) => b.food === f.food && b.target));
    assert.equal(f.bites, bites.length);
    if (bites.length) near(f.chewRatio, bites.reduce((a, b) => a + Math.min(1.2, b.chews / b.target), 0) / bites.length);
    else assert.equal(f.chewRatio, null);
    foodsChecked++;
  }
  foods.slice(1).forEach((f, i) => assert.ok(foods[i].frac >= f.frac, "foods sorted by frac"));

  // 2) 종류별: 종류의 합 = 모든 음식의 합(기타 제외 없음: 내보낸 음식은 모두 표에 있다).
  const groups = I.groupStats(ss, foodInfo);
  near(groups.reduce((a, g) => a + g.eaten, 0), ss.flatMap((s) => s.items).reduce((a, i) => a + i.eaten, 0), 1e-6);
  groups.forEach((g) => assert.ok(g.frac >= 0 && g.frac <= 1.0001));

  // 3) 영양: 날짜별 값이 내보낸 요약(session_summaries.json, 정수 반올림)과 같다.
  const days = I.nutritionByDay(meals);
  assert.equal(days.length, new Set(ss.map((s) => s.date)).size);
  for (const { session } of meals) {
    const d = days.find((x) => x.date === session.date);
    const sameDay = ss.filter((s) => s.date === session.date);
    if (sameDay.length === 1 && expected.has(session.id)) assert.ok(Math.abs(d.kcal - expected.get(session.id).kcal) <= 0.51, `kcal ${session.id}`);
  }
  const avg = I.nutritionAvg(days);
  assert.ok(avg.kcal <= avg.kcalServed + 1e-9 && avg.protein <= avg.proteinServed + 1e-9);

  // 4) 추이: 앞 절반 · 뒤 절반(리포트와 같은 나눔), 모자라면 few, 문장은 삼킴을 권하지 않는다.
  const sums = meals.map((m) => m.sum);
  for (const spec of T.TRENDS) {
    const t = T.trendOf(spec, sums);
    const half = Math.floor(sums.length / 2);
    near(t.first, core.mean(sums.slice(0, half).map((m) => m[spec.key])));
    near(t.second, core.mean(sums.slice(half).map((m) => m[spec.key])));
    assert.equal(T.trendOf(spec, sums.slice(0, 5)).dir, "few");
    const text = T.trendReading(spec, t, "전체 기간 동안");
    assert.ok(text.length > 5 && !/삼키세요|삼켜도/.test(text));
  }
  // 5) 평소와 견주기: 같은 끼를 자기 자신과 견주면 모두 '비슷'.
  assert.ok(T.compareMeal(sums[0], [sums[0]]).every((c) => c.dir === "same" && c.tone === "neutral"));
  assert.equal(T.compareMeal(sums[0], []).length, 0);
  // 6) 한 끼 색: 규칙 셋 중 하나라도 걸리면 watch.
  const rule = { lowReach: 0.65, highFast: 0.35, lowIntake: 0.6 };
  sums.forEach((m) => assert.equal(I.mealTone(m, rule), m.reach < 0.65 || m.fast > 0.35 || m.intake < 0.6 ? "watch" : "good"));
  console.log(`${id}: pass (${ss.length}끼, 음식 ${foods.length}가지, 종류 ${groups.length}가지, 잘 먹는 ${foods.filter((f) => f.band === "well").length} · 남기는 ${foods.filter((f) => f.band === "leaves").length} · 거의 안 먹는 ${foods.filter((f) => f.band === "rarely").length})`);
}

// 7) 달력: 2026년 11월은 일요일에 시작해 5줄, 2월(2026)은 4줄, 모든 달의 날짜 수가 맞다.
assert.equal(I.monthGrid(2026, 10).length, 5);
assert.equal(I.monthGrid(2026, 10)[0][0].date, "2026-11-01");
assert.equal(I.monthGrid(2026, 1).length, 4);
for (let m = 0; m < 12; m++) assert.equal(I.monthGrid(2026, m).flat().filter((d) => d.inMonth).length, new Date(2026, m + 1, 0).getDate());
console.log(`insight: pass (이용자 ${ids.length}명, 음식 통계 ${foodsChecked}건, 추이 ${T.TRENDS.length}가지)`);
