"use client";

import Link from "next/link";
import { chewPhrase, compareToday, intakePhrase, oneLine, recent, weekGlanceOf, type DailyMeans } from "@/lib/mealo/derive";
import { menu, nameOf, note, today } from "@/lib/mealo/data";
import { dateK, dateS, f1, pct } from "@/lib/mealo/format";
import { useMealo } from "@/lib/mealo/store";
import type { ClientId, Ymd } from "@/lib/mealo/types";
import { BarRows, BiteBars, Card, Chip, LineChart, Skeleton } from "../ui";
import { SERIES_COLOR } from "../ui/palette";
import { FamilyFrame, familyHref } from "./FamilyFrame";
import { CHEW_NOTE, CompareList, NUTRITION_NOTE, NumGrid } from "./FamilyParts";

type TodayData = {
  name: string;
  date: Ymd;
  menu: string[];
  meal: ReturnType<typeof compareToday>;
  line: string;
  meals: number;
  week: DailyMeans;
  note: string;
};

function readToday(id: ClientId): TodayData {
  const r = recent(id);
  return { name: nameOf(id), date: today(), menu: menu(today()), meal: compareToday(id), line: oneLine(r), meals: r.n, week: weekGlanceOf(id), note: note(id) };
}

/** 보호자용 오늘: 오늘 점심 자세히 · 지난 기록과 비교 · 요즘 먹는 모습 · 관리사가 남긴 메모. 주소의 한 사람 것만 읽는다. */
export function FamilyTodayScreen({ id }: { id: string }) {
  return (
    <FamilyFrame id={id} tab="today">
      <TodayBody id={id} />
    </FamilyFrame>
  );
}

function TodayBody({ id }: { id: ClientId }) {
  const data = useMealo(() => readToday(id));
  if (!data) return <Skeleton height={360} />;
  const { meal } = data;
  return (
    <div className="app-stack">
      <Card title="오늘 점심" hint={dateK(data.date)} action={meal ? <Chip tone="good">식사 마침</Chip> : <Chip tone="primary">식사 전</Chip>}>
        {meal ? (
          <MealToday id={id} name={data.name} meal={meal} />
        ) : (
          <>
            <p className="app-fam-say">아직 오늘 식사 기록이 없어요</p>
            <div className="app-fam-sub">오늘 식단</div>
            {data.menu.length ? (
              <ul className="app-menu-chips">
                {data.menu.map((f, i) => (
                  <li key={`${f}-${i}`}>{f}</li>
                ))}
              </ul>
            ) : (
              <p className="app-muted">오늘은 식단이 없어요.</p>
            )}
          </>
        )}
      </Card>

      <Card title="지난 기록과 비교" hint={meal?.usualMeals ? `앞선 ${meal.usualMeals}끼 평균과 견줌` : undefined}>
        {meal?.compare.length ? (
          <CompareList items={meal.compare} />
        ) : (
          <p className="app-muted">{meal ? "견줄 지난 기록이 아직 없어요." : "오늘 기록이 생기면 평소와 견주어 알려 드려요."}</p>
        )}
      </Card>

      <Card title="요즘은 이렇게 먹고 있어요" hint={data.meals ? "최근 5끼 기준" : undefined}>
        <p className="app-fam-say">{data.line}</p>
        <div className="app-fam-sub">이번 주</div>
        <LineChart
          labels={data.week.days.map(dateS)}
          series={[
            { name: "먹은 양(%)", color: SERIES_COLOR.intake, values: data.week.intake },
            { name: "씹은 정도(%)", color: SERIES_COLOR.reach, values: data.week.reach },
          ]}
          min={0}
          max={100}
          width={420}
          height={170}
          label={`${data.name} 님의 이번 주 먹은 양과 씹은 정도`}
        />
        <p className="app-fam-more">
          <Link href={familyHref(id, "/trends")}>추이 더 보기 →</Link>
        </p>
        <p className="app-small app-muted app-fam-foot">{CHEW_NOTE}</p>
      </Card>

      <Card title="관리사가 남긴 메모">{data.note ? <p className="app-fam-quote">{data.note}</p> : <p className="app-muted">아직 남긴 메모가 없어요.</p>}</Card>
    </div>
  );
}

function MealToday({ id, name, meal }: { id: ClientId; name: string; meal: NonNullable<TodayData["meal"]> }) {
  const { session: s, sum: m } = meal;
  return (
    <>
      <p className="app-fam-say">
        {name} 님은 오늘 점심을 {intakePhrase(m)}. {chewPhrase(m)}.
      </p>
      <NumGrid
        items={[
          { label: "먹은 양", value: pct(m.intake), unit: "%", desc: "차린 양에 견준 정도" },
          { label: "씹은 정도", value: pct(m.reach), unit: "%", desc: `한 입당 ${f1(m.chewsPerBite)}회` },
          { label: "식사 시간", value: Math.round(m.minutes), unit: "분", desc: `${s.start} 시작 · ${m.bites}입` },
          { label: "한 입 간격", value: Math.round(m.gapMedian), unit: "초", desc: `빨리 먹은 입 ${pct(m.fast)}%` },
          { label: "덜 씹고 삼킨 입", value: pct(m.early), unit: "%" },
          { label: "씹는 중 또 넣음", value: m.cram, unit: "번" },
        ]}
      />
      <div className="app-fam-sub">음식별 먹은 양</div>
      <BarRows rows={s.items.map((i) => ({ name: i.food, value: i.served ? i.eaten / i.served : 0, text: `${i.eaten} / ${i.served} g` }))} />
      <div className="app-fam-sub">열량 · 단백질 (추정)</div>
      <BarRows
        rows={[
          { name: "열량", value: m.kcalServed ? m.kcal / m.kcalServed : 0, text: `${Math.round(m.kcal)} / ${Math.round(m.kcalServed)} kcal` },
          { name: "단백질", value: m.proteinServed ? m.protein / m.proteinServed : 0, text: `${f1(m.protein)} / ${f1(m.proteinServed)} g` },
        ]}
      />
      <div className="app-fam-sub">한 입씩 보기 · 막대 높이 = 기준에 견준 저작 횟수</div>
      {s.bites.length ? <BiteBars bites={s.bites} /> : <p className="app-muted">한 입 기록이 없어요.</p>}
      <p className="app-fam-more">
        <Link href={familyHref(id, `/meals/${s.id}`)}>오늘 기록 자세히 보기 →</Link>
      </p>
      <p className="app-small app-muted app-fam-foot">{NUTRITION_NOTE}</p>
    </>
  );
}
