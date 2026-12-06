"use client";

import { useState } from "react";
import { menuKcal, weekDays } from "@/lib/mealo/derive";
import { allFoods, foodInfo, menu, today } from "@/lib/mealo/data";
import { dateK, dateS } from "@/lib/mealo/format";
import { useMealo } from "@/lib/mealo/store";
import type { FoodInfo, Ymd } from "@/lib/mealo/types";
import { PageShell } from "../PageHeader";
import { Button, Card, Chip, Skeleton } from "../ui";
import { AddFoodDialog, EditDayDialog, PasteWeekDialog } from "./MenuDialogs";
import styles from "./MenuScreen.module.css";

type Day = { date: Ymd; foods: Array<{ name: string; base: number }>; kcal: number; isToday: boolean };
type MenuData = { days: Day[]; foods: Array<[string, FoodInfo]> };
type Dialog = { kind: "edit"; date: Ymd } | { kind: "paste" } | { kind: "food" } | null;

function readMenu(offset: number): MenuData {
  const now = today();
  return {
    days: weekDays(offset).map((date) => {
      const foods = menu(date);
      return { date, foods: foods.map((name) => ({ name, base: foodInfo(name).base })), kcal: menuKcal(foods), isToday: date === now };
    }),
    foods: Object.entries(allFoods()),
  };
}

const chews = (base: number): string => (base ? `${base}회` : "-");

/** 식단표: 주 단위(월~금) 보기·이동, 하루 고치기, 한 주 붙여넣기, 음식 추가, 음식 목록. */
export function MenuScreen() {
  const [offset, setOffset] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const data = useMealo(() => readMenu(offset));
  const close = () => setDialog(null);
  const weekDates = data ? data.days.map((d) => d.date) : [];
  return (
    <PageShell
      title="식단표"
      sub={data ? `${dateS(weekDates[0])} ~ ${dateS(weekDates[4])} 점심` : undefined}
      actions={
        <>
          <Button size="sm" onClick={() => setOffset((v) => v - 1)}>
            ‹ 지난주
          </Button>
          <Button size="sm" onClick={() => setOffset(0)}>
            이번 주
          </Button>
          <Button size="sm" onClick={() => setOffset((v) => v + 1)}>
            다음 주 ›
          </Button>
          <Button variant="primary" disabled={!data} onClick={() => setDialog({ kind: "paste" })}>
            한 주 붙여넣기
          </Button>
        </>
      }
    >
      {data ? (
        <>
          <ul className={styles.week}>
            {data.days.map((d) => (
              <DayCard key={d.date} day={d} onEdit={() => setDialog({ kind: "edit", date: d.date })} />
            ))}
          </ul>
          <p className="app-small app-muted app-mt">
            음식 옆 숫자는 한 입(약 10 g)의 기준 저작 횟수예요. 식사 중 화면의 목표가 이 값에서 시작합니다. 영양값과 기준 횟수는 예시 값입니다.
          </p>
          <FoodTable foods={data.foods} onAdd={() => setDialog({ kind: "food" })} />
          <EditDayDialog date={dialog?.kind === "edit" ? dialog.date : null} onClose={close} />
          <PasteWeekDialog open={dialog?.kind === "paste"} days={weekDates} onClose={close} />
          <AddFoodDialog open={dialog?.kind === "food"} onClose={close} />
        </>
      ) : (
        <div className="app-stack">
          <Skeleton height={260} />
          <Skeleton height={420} />
        </div>
      )}
    </PageShell>
  );
}

function DayCard({ day, onEdit }: { day: Day; onEdit: () => void }) {
  return (
    <li className={`${styles.day} ${day.isToday ? styles.today : ""}`} aria-current={day.isToday ? "date" : undefined}>
      <h2 className={styles.dayTitle}>
        <span>{dateK(day.date)}</span>
        {day.isToday ? <Chip tone="primary">오늘</Chip> : null}
      </h2>
      <ul className={styles.foods}>
        {day.foods.length ? (
          day.foods.map((f, i) => (
            <li key={`${f.name}-${i}`}>
              <span>{f.name}</span>
              <span className="app-num">{chews(f.base)}</span>
            </li>
          ))
        ) : (
          <li className="app-muted">비어 있음</li>
        )}
      </ul>
      <div className={styles.dayFoot}>
        <span className="app-small app-muted app-num">{day.kcal} kcal</span>
        <Button size="sm" onClick={onEdit} aria-label={`${dateK(day.date)} 식단 고치기`}>
          고치기
        </Button>
      </div>
    </li>
  );
}

function FoodTable({ foods, onAdd }: { foods: Array<[string, FoodInfo]>; onAdd: () => void }) {
  return (
    <Card
      flush
      title="음식 목록"
      hint={`식단에 쓸 수 있는 음식 ${foods.length}가지`}
      className="app-mt"
      action={
        <Button size="sm" onClick={onAdd}>
          음식 추가
        </Button>
      }
    >
      <div className={`app-table-wrap ${styles.nowrap}`}>
        <table className="app-table">
          <thead>
            <tr>
              <th>음식</th>
              <th>종류</th>
              <th className="is-right">1인분</th>
              <th className="is-right">열량</th>
              <th className="is-right">단백질</th>
              <th className="is-right">기준 저작</th>
            </tr>
          </thead>
          <tbody>
            {foods.map(([name, f]) => (
              <tr key={name}>
                <td>
                  <span className={styles.foodName}>{name}</span> {f.custom ? <Chip tone="info">추가함</Chip> : null}
                </td>
                <td>{f.group}</td>
                <td className="is-right app-num">{f.g} g</td>
                <td className="is-right app-num">{f.kcal} kcal</td>
                <td className="is-right app-num">{f.protein} g</td>
                <td className="is-right app-num">{chews(f.base)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
