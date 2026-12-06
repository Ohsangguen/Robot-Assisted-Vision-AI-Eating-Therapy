// 식사 중 화면의 상태 기계(src/lib/mealo/live.ts)를 손으로 세는 식사 한 끼로 몰아 보고, 저장될 기록의 표시와 요약을 확인한다.
//   node --experimental-strip-types scripts/verify-live.mjs
import assert from "node:assert/strict";
import "./ts-resolve.mjs";

const core = await import("../src/lib/mealo/core.ts");
const L = await import("../src/lib/mealo/live.ts");

const { CLIENTS, FOODS, UNKNOWN_FOOD, rng, summarize } = core;
const foodInfo = (name) => FOODS[name] ?? UNKNOWN_FOOD;
const deps = { foodInfo, rnd: rng(7) };
const client = CLIENTS[0];
const foods = ["쌀밥", "미역국", "제육볶음"];

const seen = new Set();
const cueOf = (st) => {
  const c = L.cue(st);
  seen.add(c.title);
  seen.add(c.sub);
  return c;
};
const wait = (st, seconds) => {
  for (let i = 0; i < Math.round(seconds / 0.05); i++) L.tick(st, 0.05, deps);
};
const chews = (st, n) => {
  for (let i = 0; i < n; i++) L.manualChew(st, deps);
};

// ---- 1) 직접 세기 ----
const st = L.createLive(client, foods);
assert.equal(cueOf(st).title, "식사를 시작해 주세요");
assert.equal(L.viewOf(st).goLabel, "식사 시작");
L.manualChew(st, deps);
assert.equal(st.cur, null, "시작 전에는 세지 않는다");

L.setMode(st, "manual");
L.toggleRun(st);
wait(st, 2.2);
assert.equal(cueOf(st).title, "다음 한 입을 기다려요");

L.manualIntake(st, deps); // 1입: 쌀밥 18번 = 충분
chews(st, 10);
assert.deepEqual(cueOf(st), { title: "씹는 중이에요", sub: "쌀밥 · 8번 더 씹으면 좋아요", kind: "chew" });
chews(st, 8);
assert.deepEqual(cueOf(st), { title: "충분히 씹었어요", sub: "쌀밥 · 기준 18번을 채웠어요", kind: "ok" });
wait(st, 4);
L.manualSwallow(st, deps);
assert.equal(cueOf(st).title, "다음 한 입을 기다려요");

L.toggleRun(st); // 멈춤
assert.equal(cueOf(st).title, "잠시 멈췄어요");
assert.equal(L.viewOf(st).goLabel, "다시 시작");
const frozen = st.t;
wait(st, 3);
assert.equal(st.t, frozen, "멈춘 동안 시간이 흐르지 않는다");
L.toggleRun(st);

wait(st, 20);
L.manualIntake(st, deps); // 2입: 쌀밥 8번 = 덜 씹고 삼킴
chews(st, 8);
wait(st, 3);
L.manualSwallow(st, deps);
assert.deepEqual(cueOf(st), { title: "덜 씹고 삼켰어요", sub: "다음 한 입은 조금 더 천천히 씹도록 도와주세요", kind: "warn" });
wait(st, 4);
assert.equal(cueOf(st).kind, "warn", "안내는 5초 동안 보인다");
wait(st, 1.5);
assert.equal(cueOf(st).title, "다음 한 입을 기다려요");

L.pickFood(st, "제육볶음", deps);
L.manualIntake(st, deps); // 3입: 제육볶음 3번 씹다가 또 넣음
chews(st, 3);
wait(st, 4);
L.manualIntake(st, deps); // 4입: 제육볶음 30번 = 충분 (앞 입과 4초 간격)
assert.equal(cueOf(st).title, "씹는 중이에요");
chews(st, 30);
L.manualSwallow(st, deps);
assert.deepEqual(cueOf(st), { title: "씹는 중에 또 넣었어요", sub: "입 안의 것을 먼저 삼키도록 도와주세요", kind: "warn" });

wait(st, 18);
L.pickFood(st, "미역국", deps);
chews(st, 2); // 5입: 미역국(국). 입이 비어 있어도 '씹음 +1'로 시작된다
L.pickFood(st, "쌀밥", deps);
assert.equal(st.cur.target, 18, "음식을 고치면 씹는 입의 기준도 바뀐다");
L.pickFood(st, "미역국", deps);
wait(st, 2.2);
L.manualSwallow(st, deps);

const view = L.viewOf(st);
assert.equal(view.biteCount, 5);
assert.deepEqual(view.log.map((r) => r.tag), ["ok", "ok", "cram", "early", "ok"]);
assert.equal(view.reach.toFixed(4), ((1 + 8 / 18 + 3 / 30 + 1 + 2 / 6) / 5).toFixed(4));

L.finish(st, deps);
assert.equal(cueOf(st).title, "식사를 마쳤어요");
L.toggleRun(st);
assert.equal(st.running, false, "끝난 뒤에는 다시 시작되지 않는다");

const levels = [1, 0.75, 0.5, 0.25, 0];
const est = foods.map((f) => L.nearestLevel(L.estimateEaten(st, f, deps), levels));
assert.deepEqual(est, [0, 0, 0.25], "한 입 수로 어림한 먹은 양의 단계");
const s = L.buildLiveSession(st, { date: "2026-11-19", start: "12:10", nowMs: 1234567, fractions: [0.75, 0.5, 1] }, deps);
assert.equal(s.id, "S-20261119-0001-L34567");
assert.equal(s.source, "직접 세기");
assert.equal(s.stored, "스켈레톤");
assert.deepEqual(s.items, [
  { food: "쌀밥", served: 210, eaten: 158 },
  { food: "미역국", served: 250, eaten: 125 },
  { food: "제육볶음", served: 100, eaten: 100 },
]);
assert.deepEqual(s.bites.map((b) => [b.food, b.chews, b.target, b.early, b.cram]), [
  ["쌀밥", 18, 18, false, false],
  ["쌀밥", 8, 18, true, false],
  ["제육볶음", 3, 30, false, true],
  ["제육볶음", 30, 30, false, false],
  ["미역국", 2, 6, false, false],
]);
assert.equal(s.bites[0].gap, 0);
assert.equal(s.bites[3].gap, 4);

const m = summarize(s, foodInfo);
assert.equal(m.bites, 5);
assert.equal(m.cram, 1);
assert.equal(m.early, 1 / 4);
assert.equal(m.reached, 2 / 4);
assert.equal(m.reach.toFixed(4), ((1 + 8 / 18 + 3 / 30 + 1) / 4).toFixed(4));
assert.deepEqual(s.bites.map((b) => b.gap), [0, 24, 9, 4, 18]);
assert.equal(m.fast, 2 / 4, "간격 15초 미만은 셋째·넷째 입");
assert.equal(m.intake.toFixed(4), ((158 + 125 + 100) / 560).toFixed(4));
assert.equal(m.minutes, s.durationS / 60);
console.log(`manual meal: pass (${m.bites}입, 덜 씹고 삼킴 ${m.early * 100}%, 또 넣음 ${m.cram}번, 씹은 정도 ${Math.round(m.reach * 100)}%)`);

// ---- 2) 가상 재생 ----
const auto = L.createLive(CLIENTS[2], ["잡곡밥", "된장국", "닭갈비", "요구르트"]);
L.setFast(auto, true);
assert.equal(auto.speed, L.FAST_SPEED);
L.toggleRun(auto);
for (let i = 0; i < 20 * 60 * 20; i++) {
  L.tick(auto, 0.05, deps);
  if (i % 7 === 0) cueOf(auto);
}
L.finish(auto, deps);
assert.ok(auto.bites.length >= 30, `가상 재생 20분에 ${auto.bites.length}입`);
for (const b of auto.bites) {
  assert.ok(!(b.early && b.cram));
  if (foodInfo(b.food).sip) assert.ok(!b.early && !b.cram, "국·음료는 저작 표시가 없다");
  else assert.equal(b.early, b.chews < b.target * core.REACHED_RATIO);
}
assert.ok(seen.has("마시는 중이에요"), "기준이 0인 음료는 '마시는 중'");
const a = L.buildLiveSession(auto, { date: "2026-11-19", start: "12:00", nowMs: 1, fractions: [1, 1, 1, 1] }, deps);
assert.equal(a.source, "가상 재생");
console.log(`auto replay: pass (${auto.bites.length}입, 씹은 정도 ${Math.round(summarize(a, foodInfo).reach * 100)}%)`);

// ---- 3) 문구 ----
for (const text of seen) assert.ok(!/삼켜도|삼키세요/.test(text), `삼킴 권유 문구: ${text}`);
const empty = L.createLive(client, []);
assert.equal(L.cue(empty).sub, "오늘 식단이 없어요. 식단표에서 먼저 넣어 주세요");
L.toggleRun(empty);
assert.equal(empty.running, false);
console.log(`cues: pass (${seen.size}가지 문구, 삼킴 권유 없음)`);
