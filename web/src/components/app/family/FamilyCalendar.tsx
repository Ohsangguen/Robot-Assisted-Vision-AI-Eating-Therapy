"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { dateK } from "@/lib/mealo/format";
import { DAY_TONE_LABEL, monthGrid, type DayTone } from "@/lib/mealo/insight";
import type { Ymd } from "@/lib/mealo/types";
import { Button, Card } from "../ui";
import { familyHref } from "./FamilyFrame";

export type CalMeal = { date: Ymd; sessionId: string; tone: DayTone };

const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const ym = (d: Ymd): number => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1;

/** 한 달 달력: 날마다 그날 식사가 어땠는지 색과 글자로 보여 준다. 기록이 있는 날을 누르면 그 끼니로 간다. */
export function FamilyCalendar({ id, today, meals }: { id: string; today: Ymd; meals: CalMeal[] }) {
  const last = ym(today);
  const first = meals.length ? Math.min(ym(meals[0].date), last) : last;
  const [month, setMonth] = useState(last);
  const year = Math.floor(month / 12);
  const month0 = month % 12;
  const byDate = new Map<Ymd, CalMeal>();
  // 같은 날 기록이 여럿이면 가장 늦은 것을 연다(오래된 것부터 들어온다).
  meals.forEach((m) => byDate.set(m.date, m));
  const inMonth = meals.filter((m) => ym(m.date) === month);
  const good = new Set(inMonth.filter((m) => m.tone === "good").map((m) => m.date)).size;
  const watch = new Set(inMonth.filter((m) => m.tone === "watch").map((m) => m.date)).size;

  return (
    <Card
      title="달력으로 보기"
      hint={`${year}년 ${month0 + 1}월`}
      action={
        <>
          <Button size="sm" disabled={month <= first} onClick={() => setMonth((v) => v - 1)} aria-label="이전 달">
            ‹
          </Button>
          <Button size="sm" disabled={month >= last} onClick={() => setMonth((v) => v + 1)} aria-label="다음 달">
            ›
          </Button>
        </>
      }
    >
      <p className="app-fam-reading">
        <span>{inMonth.length ? `이 달에는 잘 먹은 날이 ${good}일, 살펴볼 점이 있던 날이 ${watch}일이에요.` : "이 달에는 기록이 없어요."}</span>
      </p>
      <div className="app-fam-cal" role="grid" aria-label={`${year}년 ${month0 + 1}월 식사 달력`}>
        <div className="app-fam-cal__row" role="row">
          {DOW.map((d) => (
            <span key={d} role="columnheader" className="app-fam-cal__dow">
              {d}
            </span>
          ))}
        </div>
        {monthGrid(year, month0).map((week) => (
          <div key={week[0].date} className="app-fam-cal__row" role="row">
            {week.map((c) => {
              const meal = c.inMonth ? byDate.get(c.date) : undefined;
              const cls = cn("app-fam-cal__day", !c.inMonth && "is-out", meal && `is-${meal.tone}`, c.date === today && "is-today");
              if (!c.inMonth) return <span key={c.date} role="gridcell" className={cls} aria-hidden="true" />;
              return meal ? (
                <Link key={c.date} role="gridcell" href={familyHref(id, `/meals/${meal.sessionId}`)} className={cls} aria-label={`${dateK(c.date)} ${DAY_TONE_LABEL[meal.tone]}, 기록 보기`}>
                  <span>{c.day}</span>
                  <i aria-hidden="true">{meal.tone === "good" ? "●" : "▲"}</i>
                </Link>
              ) : (
                <span key={c.date} role="gridcell" className={cls} aria-label={`${dateK(c.date)} ${DAY_TONE_LABEL.none}`}>
                  <span>{c.day}</span>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="app-legend app-fam-cal__legend">
        <span>
          <i className="app-fam-cal__key is-good" />● {DAY_TONE_LABEL.good}
        </span>
        <span>
          <i className="app-fam-cal__key is-watch" />▲ {DAY_TONE_LABEL.watch}
        </span>
        <span>
          <i className="app-fam-cal__key" />
          {DAY_TONE_LABEL.none}
        </span>
      </div>
      <p className="app-small app-muted app-fam-foot">살펴볼 점 = 덜 씹었거나, 빨리 먹었거나, 많이 남긴 날이에요. 기록이 있는 날을 누르면 그날 식사를 볼 수 있어요.</p>
    </Card>
  );
}
