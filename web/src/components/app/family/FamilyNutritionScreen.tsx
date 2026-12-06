"use client";

import { useState } from "react";
import { familyMeals, periodPhrase, type FamilyPeriod } from "@/lib/mealo/derive";
import { nameOf } from "@/lib/mealo/data";
import { dateK, dateS, f1, pct } from "@/lib/mealo/format";
import { nutritionAvg, nutritionByDay, type DayNutrition } from "@/lib/mealo/insight";
import { useMealo } from "@/lib/mealo/store";
import type { ClientId } from "@/lib/mealo/types";
import { BarRows, Card, EmptyState, LineChart, Skeleton } from "../ui";
import { SERIES_COLOR } from "../ui/palette";
import { FamilyFrame } from "./FamilyFrame";
import { NUTRITION_NOTE, NumGrid, PeriodPicker } from "./FamilyParts";

const SERVED_COLOR = "#8a93a3";
const ratio = (a: number, b: number): number => (b ? a / b : 0);
/** 그래프 세로축 끝: 눈금이 깔끔하게 떨어지도록 올림. */
const top = (values: number[], step: number): number => Math.max(step, Math.ceil(Math.max(0, ...values) / step) * step);

/** 그래프 한 문장 읽기: 가장 많이 · 적게 먹은 날. */
function spread(days: DayNutrition[], key: "kcal" | "protein", unit: string): string {
  const sorted = days.slice().sort((a, b) => a[key] - b[key]);
  const lo = sorted[0];
  const hi = sorted[sorted.length - 1];
  if (!lo || lo === hi) return "기록이 더 쌓이면 흐름을 알려 드릴게요.";
  return `가장 많이 먹은 날은 ${dateS(hi.date)}(${Math.round(hi[key])} ${unit}), 가장 적게 먹은 날은 ${dateS(lo.date)}(${Math.round(lo[key])} ${unit})이에요.`;
}

/** 보호자용 영양: 기간 동안 점심 한 끼의 열량·단백질(먹은 것 / 차린 것) 평균과 날짜별 흐름. 모두 어림값이다. */
export function FamilyNutritionScreen({ id }: { id: string }) {
  return (
    <FamilyFrame id={id} tab="nutrition">
      <NutritionBody id={id} />
    </FamilyFrame>
  );
}

function NutritionBody({ id }: { id: ClientId }) {
  const [period, setPeriod] = useState<FamilyPeriod>("2");
  const data = useMealo(() => ({ name: nameOf(id), days: nutritionByDay(familyMeals(id, period)) }));
  if (!data) return <Skeleton height={520} />;
  const { days } = data;
  const avg = nutritionAvg(days);
  const labels = days.map((d) => dateS(d.date));
  return (
    <div className="app-stack">
      <PeriodPicker value={period} onChange={setPeriod} />
      {days.length ? (
        <>
          <Card title="점심 한 끼 평균 (추정)" hint={`${days.length}일`}>
            <p className="app-fam-say">
              {periodPhrase(period)} 차린 열량의 {pct(ratio(avg.kcal, avg.kcalServed))}%, 단백질의 {pct(ratio(avg.protein, avg.proteinServed))}%를 먹었어요.
            </p>
            <NumGrid
              className="app-fam-nums--2"
              items={[
                { label: "열량", value: Math.round(avg.kcal), unit: "kcal", desc: `차린 ${Math.round(avg.kcalServed)} kcal 중` },
                { label: "단백질", value: f1(avg.protein), unit: "g", desc: `차린 ${f1(avg.proteinServed)} g 중` },
              ]}
            />
            <div className="app-fam-sub">먹은 것 / 차린 것</div>
            <BarRows
              rows={[
                { name: "열량", value: ratio(avg.kcal, avg.kcalServed), text: `${Math.round(avg.kcal)} / ${Math.round(avg.kcalServed)} kcal` },
                { name: "단백질", value: ratio(avg.protein, avg.proteinServed), text: `${f1(avg.protein)} / ${f1(avg.proteinServed)} g` },
              ]}
            />
          </Card>
          <div className="app-grid app-g2">
            <Card title="날짜별 열량" hint="kcal">
              <p className="app-fam-reading">
                <span>{spread(days, "kcal", "kcal")}</span>
              </p>
              <LineChart
                labels={labels}
                series={[
                  { name: "먹은 열량", color: SERIES_COLOR.intake, values: days.map((d) => d.kcal) },
                  { name: "차린 열량", color: SERVED_COLOR, values: days.map((d) => d.kcalServed) },
                ]}
                min={0}
                max={top(days.map((d) => d.kcalServed), 200)}
                width={420}
                height={180}
                format={(v) => String(Math.round(v))}
                label={`${data.name} 님의 날짜별 점심 열량(먹은 것과 차린 것, kcal)`}
              />
            </Card>
            <Card title="날짜별 단백질" hint="g">
              <p className="app-fam-reading">
                <span>{spread(days, "protein", "g")}</span>
              </p>
              <LineChart
                labels={labels}
                series={[
                  { name: "먹은 단백질", color: SERIES_COLOR.reach, values: days.map((d) => d.protein) },
                  { name: "차린 단백질", color: SERVED_COLOR, values: days.map((d) => d.proteinServed) },
                ]}
                min={0}
                max={top(days.map((d) => d.proteinServed), 20)}
                width={420}
                height={180}
                format={(v) => String(Math.round(v))}
                label={`${data.name} 님의 날짜별 점심 단백질(먹은 것과 차린 것, g)`}
              />
            </Card>
          </div>
          <DayTable days={days} />
          <p className="app-small app-muted">{NUTRITION_NOTE} 점심 한 끼만 센 값이며 하루 전체 섭취량이 아니에요.</p>
        </>
      ) : (
        <Card>
          <EmptyState>이 기간에는 기록이 없어요.</EmptyState>
        </Card>
      )}
    </div>
  );
}

function DayTable({ days }: { days: DayNutrition[] }) {
  return (
    <Card flush title="날짜별로 보기" hint="먹은 것 / 차린 것">
      <div className="app-table-wrap">
        <table className="app-table">
          <thead>
            <tr>
              <th scope="col">날짜</th>
              <th scope="col" className="is-right">
                열량 (kcal)
              </th>
              <th scope="col" className="is-right">
                단백질 (g)
              </th>
              <th scope="col" className="is-right">
                먹은 비율
              </th>
            </tr>
          </thead>
          <tbody>
            {days
              .slice()
              .reverse()
              .map((d) => (
                <tr key={d.date}>
                  <td className="is-nowrap">{dateK(d.date)}</td>
                  <td className="is-right app-num">
                    {Math.round(d.kcal)} / {Math.round(d.kcalServed)}
                  </td>
                  <td className="is-right app-num">
                    {f1(d.protein)} / {f1(d.proteinServed)}
                  </td>
                  <td className="is-right app-num is-total">{pct(ratio(d.kcal, d.kcalServed))}%</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
