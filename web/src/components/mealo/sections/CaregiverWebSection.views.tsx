"use client";

import { REACHED_RATIO } from "@/lib/mealo/core";
import type { DailyMeans, Report, WatchEntry } from "@/lib/mealo/derive";
import { SERIES_COLOR, dateK, dateS, pct } from "@/lib/mealo/format";
import type { ClientId, Session, SessionSummary, Ymd } from "@/lib/mealo/types";
import { Avatar, BiteBars, Card, Chip, ClientName, LineChart, Stat } from "@/components/app/ui";
import type { CaregiverView } from "./CaregiverWebSection";
import styles from "./CaregiverWebSection.preview.module.css";

export type PreviewData = {
  date: Ymd;
  /** 오늘 점심 식단 */
  menu: string[];
  /** 이용자 수 */
  total: number;
  watch: WatchEntry[];
  week: DailyMeans;
  /** 한 끼 기록 · 리포트에서 보여 줄 이용자(살펴볼 분의 첫 사람) */
  focusId: ClientId;
  focusName: string;
  session: Session | null;
  sum: SessionSummary | null;
  report: Report;
  lines: string[];
};

export const VIEW_TITLE: Record<CaregiverView, string> = { today: "오늘", meal: "기록 한 끼", report: "리포트" };

type ViewProps = { data: PreviewData; narrow: boolean };

export function PreviewView({ view, ...rest }: ViewProps & { view: CaregiverView }) {
  if (view === "meal") return <MealView {...rest} />;
  if (view === "report") return <ReportView {...rest} />;
  return <TodayView {...rest} />;
}

/** 오늘: 살펴볼 분 + 이번 주 한눈에 */
function TodayView({ data, narrow }: ViewProps) {
  const watch = data.watch.slice(0, narrow ? 3 : 4);
  return (
    <div className={styles.cols}>
      {!narrow && data.menu.length ? (
        <Card title="오늘 점심" hint={`이용자 ${data.total}명`} className={styles.wide}>
          <ul className="app-menu-chips">
            {data.menu.map((f, i) => (
              <li key={`${f}-${i}`}>{f}</li>
            ))}
          </ul>
        </Card>
      ) : null}
      <Card title="살펴볼 분" hint="최근 5끼 기준">
        {watch.length ? (
          <ul className="app-list">
            {watch.map(({ client, line }) => (
              <li key={client.id}>
                <div className="app-person app-person--link">
                  <Avatar id={client.id} />
                  <div>
                    <div className="app-person__name app-person__name--sm">
                      <ClientName id={client.id} />
                    </div>
                    <div className="app-small app-muted">{line}</div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="app-muted">지금은 특별히 살펴볼 분이 없어요.</p>
        )}
      </Card>
      <Card title="이번 주 한눈에" hint={dateK(data.date)}>
        <LineChart
          labels={data.week.days.map(dateS)}
          series={[
            { name: "먹은 양(%)", color: SERIES_COLOR.intake, values: data.week.intake },
            { name: "씹은 정도(%)", color: SERIES_COLOR.reach, values: data.week.reach },
          ]}
          min={0}
          max={100}
          width={narrow ? 380 : 320}
          height={narrow ? 150 : 200}
          label="이번 주 먹은 양과 씹은 정도"
        />
      </Card>
    </div>
  );
}

/** 기록 한 끼: 요약 숫자 + 한 입씩 보기 */
function MealView({ data, narrow }: ViewProps) {
  const { session, sum } = data;
  if (!session || !sum) return <Card>아직 기록이 없어요</Card>;
  return (
    <div className={styles.stack}>
      <div className={styles.who}>
        <Avatar id={data.focusId} size="sm" />
        <span className={styles.whoName}>
          <ClientName id={data.focusId} />
        </span>
        <span className="app-muted app-small">
          {dateK(session.date)} {session.meal} · {Math.round(sum.minutes)}분 · {sum.bites}입
        </span>
      </div>
      <div className={styles.stats}>
        <Stat label="씹은 정도" value={pct(sum.reach)} unit="%" desc={narrow ? undefined : "기준 횟수에 견준 정도"} />
        <Stat label="먹은 양" value={pct(sum.intake)} unit="%" desc={narrow ? undefined : "차린 양에 견준 정도"} />
        <Stat label="덜 씹고 삼킨 입" value={pct(sum.early)} unit="%" desc={narrow ? undefined : `씹는 중 또 넣음 ${sum.cram}번`} />
      </div>
      <Card title="한 입씩 보기" hint="막대 = 기준에 견준 저작 횟수">
        <BiteBars bites={session.bites} />
      </Card>
    </div>
  );
}

/** 리포트: 자동 문장 + 씹은 정도 추이 */
function ReportView({ data, narrow }: ViewProps) {
  const R = data.report;
  const lines = data.lines.slice(0, narrow ? 3 : 4);
  return (
    <Card as="article" className={styles.reportCard}>
      <div className={styles.reportHead}>
        <div>
          <div className="app-muted app-small">Mealo 식사 리포트</div>
          <div className={styles.reportName}>{data.focusName}</div>
        </div>
        <div className={styles.reportPeriod}>
          <div className="app-strong">
            {dateK(R.from)} ~ {dateK(R.to)}
          </div>
          <div className="app-muted app-small">점심 {R.sessions.length}끼</div>
        </div>
      </div>
      <div className={styles.cols}>
        <div>
          <div className={styles.reportH}>살펴본 내용</div>
          <ul className={styles.findings}>
            {lines.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <div>
          <div className={styles.reportH}>
            씹는 모습 <Chip>씹은 정도 %</Chip>
          </div>
          <LineChart
            labels={R.sessions.map((s) => dateS(s.date))}
            series={[{ name: "씹은 정도", color: SERIES_COLOR.reach, values: R.summaries.map((s) => s.reach * 100) }]}
            min={0}
            max={100}
            band={[REACHED_RATIO * 100, 100]}
            bandName="충분히 씹은 범위"
            width={narrow ? 380 : 320}
            height={narrow ? 150 : 220}
            label="씹은 정도 추이"
          />
        </div>
      </div>
    </Card>
  );
}
