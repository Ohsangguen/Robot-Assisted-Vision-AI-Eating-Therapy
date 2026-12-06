"use client";

import { useState } from "react";
import { REACHED_RATIO } from "@/lib/mealo/core";
import { familyMeals, mealToneOf, periodPhrase, type FamilyPeriod } from "@/lib/mealo/derive";
import { nameOf, today } from "@/lib/mealo/data";
import { dateS } from "@/lib/mealo/format";
import type { Meal } from "@/lib/mealo/insight";
import { TRENDS, trendOf, trendReading, trendText, trendValue, type TrendSpec } from "@/lib/mealo/insight-trends";
import { mean } from "@/lib/mealo/core";
import { useMealo } from "@/lib/mealo/store";
import type { ClientId } from "@/lib/mealo/types";
import { Card, EmptyState, LineChart, Skeleton } from "../ui";
import { TREND_COLOR } from "../ui/palette";
import { FamilyCalendar, type CalMeal } from "./FamilyCalendar";
import { FamilyFrame } from "./FamilyFrame";
import { CHEW_NOTE, PeriodPicker, Reading } from "./FamilyParts";

/** 보호자용 추이: 기간을 골라 일곱 가지 흐름을 그래프와 한 문장으로 보고, 달력에서 날마다 어땠는지 본다. */
export function FamilyTrendsScreen({ id }: { id: string }) {
  return (
    <FamilyFrame id={id} tab="trends">
      <TrendsBody id={id} />
    </FamilyFrame>
  );
}

function TrendsBody({ id }: { id: ClientId }) {
  const [period, setPeriod] = useState<FamilyPeriod>("2");
  const data = useMealo(() => ({
    name: nameOf(id),
    today: today(),
    meals: familyMeals(id, period),
    days: familyMeals(id, "all").map(({ session: s, sum }): CalMeal => ({ date: s.date, sessionId: s.id, tone: mealToneOf(sum) })),
  }));
  if (!data) return <Skeleton height={520} />;
  return (
    <div className="app-stack">
      <PeriodPicker value={period} onChange={setPeriod} />
      {data.meals.length ? (
        <div className="app-grid app-g2">
          {TRENDS.map((spec) => (
            <TrendCard key={spec.key} spec={spec} meals={data.meals} period={period} name={data.name} />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState>이 기간에는 기록이 없어요.</EmptyState>
        </Card>
      )}
      <FamilyCalendar id={id} today={data.today} meals={data.days} />
      <p className="app-small app-muted">
        {CHEW_NOTE} 흐름 문장은 기간의 앞 절반과 뒤 절반을 견주어 만든 것이에요.
      </p>
    </div>
  );
}

function TrendCard({ spec, meals, period, name }: { spec: TrendSpec; meals: Meal[]; period: FamilyPeriod; name: string }) {
  const sums = meals.map((m) => m.sum);
  const trend = trendOf(spec, sums);
  const isRatio = spec.unit === "%";
  const avg = trendText(spec, mean(sums.map((m) => m[spec.key])));
  return (
    <Card title={spec.label} hint={`평균 ${avg}`}>
      <Reading dir={trend.dir} tone={trend.tone}>
        {trendReading(spec, trend, periodPhrase(period))}
      </Reading>
      <LineChart
        labels={meals.map((m) => dateS(m.session.date))}
        series={[{ name: `${spec.label}(${spec.unit})`, color: TREND_COLOR[spec.key], values: sums.map((m) => trendValue(spec, m)) }]}
        min={0}
        max={isRatio ? 100 : undefined}
        band={spec.key === "reach" ? [REACHED_RATIO * 100, 100] : undefined}
        bandName={spec.key === "reach" ? "충분히 씹은 범위" : undefined}
        width={420}
        height={170}
        area
        label={`${name} 님의 ${spec.label} 추이(${spec.unit})`}
      />
    </Card>
  );
}
