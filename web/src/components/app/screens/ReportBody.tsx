"use client";

import { REACHED_RATIO } from "@/lib/mealo/core";
import type { FoodIntake, Report } from "@/lib/mealo/derive";
import { dateK, dateS, f1, pct } from "@/lib/mealo/format";
import { SERIES_COLOR } from "../ui/palette";
import type { Client, Ymd } from "@/lib/mealo/types";
import { BarRows, LineChart, Stat } from "../ui";
import styles from "./ReportScreen.module.css";

type Props = { client: Client; name: string; age: number; memo: string; today: Ymd; report: Report; lines: string[] };

const foodRows = (list: FoodIntake[]) => list.map((x) => ({ name: x.food, value: x.frac, text: `${pct(x.frac)}% · ${x.n}번` }));
const ratio = (a: number, b: number): number => (b ? a / b : 0);

export function ReportBody({ client: c, name, age, memo, today, report: R, lines }: Props) {
  const sm = R.summaries;
  const labels = R.sessions.map((s) => dateS(s.date));
  const kcal = R.avg("kcal");
  const kcalServed = R.avg("kcalServed");
  const protein = R.avg("protein");
  const proteinServed = R.avg("proteinServed");
  const best = R.foods.slice().sort((a, b) => b.frac - a.frac).slice(0, 4);
  const worst = R.foods.slice().sort((a, b) => a.frac - b.frac).slice(0, 4);
  const lowChew = R.chewFoods.slice(0, 3);

  return (
    <article className={styles.report}>
      <header className={styles.head}>
        <div>
          <div className="app-muted app-small">Mealo 식사 리포트</div>
          <h2 className={styles.name}>{name}</h2>
          <div className="app-muted">
            {c.id} · {age}세 · {c.sex} · {c.texture}
          </div>
        </div>
        <div className={styles.period}>
          <div className="app-strong">
            {dateK(R.from)} ~ {dateK(R.to)}
          </div>
          <div className="app-muted app-small">
            점심 {R.sessions.length}끼 · 만든 날 {dateK(today)}
          </div>
        </div>
      </header>

      <section>
        <h3 className={styles.h3}>한눈에</h3>
        <div className="app-grid app-g4 app-keep2">
          <Stat label="씹은 정도" value={pct(R.avg("reach"))} unit="%" desc="기준 횟수에 견준 정도" />
          <Stat label="먹은 양" value={pct(R.avg("intake"))} unit="%" desc="차린 양에 견준 정도" />
          <Stat label="식사 시간" value={Math.round(R.avg("minutes"))} unit="분" desc={`한 끼 평균 ${Math.round(R.avg("bites"))}입`} />
          <Stat label="열량 섭취" value={Math.round(kcal)} unit="kcal" desc={`차린 ${Math.round(kcalServed)} kcal 중`} />
        </div>
      </section>

      <section>
        <h3 className={styles.h3}>살펴본 내용</h3>
        <ul className={styles.findings}>
          {lines.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className={styles.h3}>씹는 모습</h3>
        <div className="app-grid app-g2">
          <div>
            <div className={styles.cap}>씹은 정도 (%) — 옅은 띠는 충분히 씹은 범위</div>
            <LineChart
              labels={labels}
              series={[{ name: "씹은 정도", color: SERIES_COLOR.reach, values: sm.map((s) => s.reach * 100) }]}
              min={0}
              max={100}
              band={[REACHED_RATIO * 100, 100]}
              bandName="충분히 씹은 범위"
              width={520}
              height={210}
              label="씹은 정도 추이"
            />
          </div>
          <div>
            <div className={styles.cap}>덜 씹고 삼킨 입 · 빨리 먹은 입 (%)</div>
            <LineChart
              labels={labels}
              series={[
                { name: "덜 씹고 삼킨 입", color: SERIES_COLOR.early, values: sm.map((s) => s.early * 100) },
                { name: "빨리 먹은 입", color: SERIES_COLOR.fast, values: sm.map((s) => s.fast * 100) },
              ]}
              min={0}
              max={100}
              width={520}
              height={210}
              label="덜 씹고 삼킨 입과 빨리 먹은 입의 추이"
            />
          </div>
        </div>
        {lowChew.length ? (
          <p className={styles.lowChew}>
            덜 씹는 음식: <b>{lowChew.map((x) => `${x.food} (${pct(Math.min(1, x.v))}%)`).join(", ")}</b>
          </p>
        ) : null}
      </section>

      <section>
        <h3 className={styles.h3}>먹은 것 · 남긴 것</h3>
        <div className="app-grid app-g2">
          <div>
            <div className={styles.cap}>음식 종류별 먹은 양</div>
            <BarRows rows={R.groups.map((g) => ({ name: g.group, value: g.frac, text: `${pct(g.frac)}%` }))} />
          </div>
          <div>
            <div className={styles.cap}>먹은 양 (%)</div>
            <LineChart labels={labels} series={[{ name: "먹은 양", color: SERIES_COLOR.intake, values: sm.map((s) => s.intake * 100) }]} min={0} max={100} width={520} height={190} label="먹은 양 추이" />
          </div>
        </div>
        <div className="app-grid app-g2 app-mt">
          <div>
            <div className={styles.cap}>잘 먹는 음식</div>
            <BarRows rows={foodRows(best)} />
          </div>
          <div>
            <div className={styles.cap}>남기는 음식</div>
            <BarRows rows={foodRows(worst)} />
          </div>
        </div>
      </section>

      <section>
        <h3 className={styles.h3}>영양 섭취 (점심 한 끼 평균, 추정)</h3>
        <div className="app-grid app-g2">
          <BarRows
            rows={[
              { name: "열량", value: ratio(kcal, kcalServed), text: `${Math.round(kcal)} / ${Math.round(kcalServed)} kcal` },
              { name: "단백질", value: ratio(protein, proteinServed), text: `${f1(protein)} / ${f1(proteinServed)} g` },
            ]}
          />
          <p className="app-small app-muted">차린 음식의 영양값에 먹은 비율을 곱한 값입니다. 먹은 양은 한 입 수와 보호자가 확인한 양으로 어림한 것이어서 실제와 다를 수 있습니다.</p>
        </div>
      </section>

      <section>
        <h3 className={styles.h3}>관리사 메모</h3>
        <p className={styles.memo}>{memo || "적어 둔 메모가 없습니다."}</p>
      </section>

      <footer className={`app-small app-muted ${styles.foot}`}>
        이 리포트의 수치는 예시로 만든 가상 데이터입니다. 저작 기준 횟수는 건강한 성인의 평균이며 안전 기준으로 검증된 값이 아닙니다. 진단이나 치료 판단에 쓰지 마세요.
      </footer>
    </article>
  );
}
