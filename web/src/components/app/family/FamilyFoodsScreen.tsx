"use client";

import { useState } from "react";
import { familyMeals, minFoodCount, periodPhrase, type FamilyPeriod } from "@/lib/mealo/derive";
import { foodInfo } from "@/lib/mealo/data";
import { f1, pct } from "@/lib/mealo/format";
import { FOOD_BAND_LABEL, MIN_CHEW_BITES, foodStats, groupStats, type FoodBand, type FoodStat, type GroupStat } from "@/lib/mealo/insight";
import { useMealo } from "@/lib/mealo/store";
import type { ClientId } from "@/lib/mealo/types";
import { BarRows, Card, EmptyState, Meter, Skeleton } from "../ui";
import { FamilyFrame } from "./FamilyFrame";
import { CHEW_NOTE, PeriodPicker } from "./FamilyParts";

const EMPTY: Record<FoodBand, string> = { well: "아직 없어요.", ok: "", leaves: "남기는 음식이 따로 없어요.", rarely: "거의 먹지 않는 음식은 없어요." };

/** 보호자용 음식: 잘 먹는 음식 · 남기는 음식 · 거의 먹지 않는 음식, 음식 종류별 먹은 양, 음식별 씹는 모습. */
export function FamilyFoodsScreen({ id }: { id: string }) {
  return (
    <FamilyFrame id={id} tab="foods">
      <FoodsBody id={id} />
    </FamilyFrame>
  );
}

function FoodsBody({ id }: { id: ClientId }) {
  const [period, setPeriod] = useState<FamilyPeriod>("4");
  const data = useMealo(() => {
    const sessions = familyMeals(id, period).map((m) => m.session);
    return { meals: sessions.length, foods: foodStats(sessions, foodInfo), groups: groupStats(sessions, foodInfo) };
  });
  if (!data) return <Skeleton height={520} />;
  const ranked = data.foods.filter((f) => f.n >= minFoodCount(period));
  return (
    <div className="app-stack">
      <PeriodPicker value={period} onChange={setPeriod} />
      {data.meals ? (
        <>
          <div className="app-grid app-g2">
            <BandCard band="well" foods={ranked} />
            <BandCard band="leaves" foods={ranked} />
          </div>
          <BandCard band="rarely" foods={ranked} />
          <GroupCard groups={data.groups} period={period} />
          <ChewCard foods={data.foods} />
          <p className="app-small app-muted">
            먹은 양은 한 입 수와 관리사가 확인한 양으로 어림한 값이에요. 순위에는 {minFoodCount(period)}번 이상 나온 음식만 넣었어요. {CHEW_NOTE}
          </p>
        </>
      ) : (
        <Card>
          <EmptyState>이 기간에는 기록이 없어요.</EmptyState>
        </Card>
      )}
    </div>
  );
}

function BandCard({ band, foods }: { band: FoodBand; foods: FoodStat[] }) {
  const list = foods.filter((f) => f.band === band);
  const rows = (band === "well" ? list : list.slice().reverse()).slice(0, 8);
  return (
    <Card title={FOOD_BAND_LABEL[band]} hint={list.length ? `${list.length}가지` : undefined}>
      {rows.length ? <BarRows rows={rows.map((f) => ({ name: f.food, value: f.frac, text: `${pct(f.frac)}% · ${f.n}번` }))} /> : <p className="app-muted">{EMPTY[band]}</p>}
    </Card>
  );
}

function GroupCard({ groups, period }: { groups: GroupStat[]; period: FamilyPeriod }) {
  const sorted = groups.slice().sort((a, b) => b.frac - a.frac);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  return (
    <Card title="음식 종류별 먹은 양">
      {best && worst && best !== worst ? (
        <p className="app-fam-reading">
          <span>
            {periodPhrase(period)} 가장 잘 먹은 종류는 {best.group}({pct(best.frac)}%), 가장 많이 남긴 종류는 {worst.group}({pct(worst.frac)}%)예요.
          </span>
        </p>
      ) : null}
      <BarRows rows={groups.map((g) => ({ name: g.group, value: g.frac, text: `${pct(g.frac)}%` }))} />
    </Card>
  );
}

function ChewCard({ foods }: { foods: FoodStat[] }) {
  const list = foods.filter((f) => f.chewRatio !== null && f.bites >= MIN_CHEW_BITES).sort((a, b) => (a.chewRatio ?? 0) - (b.chewRatio ?? 0));
  const low = list.slice(0, 3);
  return (
    <Card flush title="음식별 씹는 모습" hint={`${MIN_CHEW_BITES}입 이상 먹은 음식 · 덜 씹는 것부터`}>
      {list.length ? (
        <>
          <p className="app-fam-reading app-fam-reading--pad">
            <span>가장 덜 씹는 음식은 {low.map((f) => `${f.food}(${pct(Math.min(1, f.chewRatio ?? 0))}%)`).join(", ")}예요.</span>
          </p>
          <div className="app-table-wrap">
            <table className="app-table">
              <thead>
                <tr>
                  <th scope="col">음식</th>
                  <th scope="col" className="is-right">
                    한 입 수
                  </th>
                  <th scope="col" className="is-right">
                    평균 저작
                  </th>
                  <th scope="col" className="is-right">
                    기준
                  </th>
                  <th scope="col">씹은 정도</th>
                  <th scope="col" className="is-right">
                    덜 씹고 삼킨 입
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((f) => (
                  <tr key={f.food}>
                    <td className="is-nowrap app-strong">{f.food}</td>
                    <td className="is-right app-num">{f.bites}입</td>
                    <td className="is-right app-num">{f1(f.chews)}회</td>
                    <td className="is-right app-num">{Math.round(f.target)}회</td>
                    <td>
                      <div className="app-row">
                        <Meter value={Math.min(1, f.chewRatio ?? 0)} />
                        <span className="app-num">{pct(Math.min(1, f.chewRatio ?? 0))}%</span>
                      </div>
                    </td>
                    <td className="is-right app-num">{pct(f.early)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="app-muted app-fam-reading--pad">씹는 모습을 말하기에는 아직 기록이 적어요.</p>
      )}
    </Card>
  );
}
