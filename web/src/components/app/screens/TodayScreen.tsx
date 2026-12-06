"use client";

import Link from "next/link";
import { todayView, watchList, weekGlance, type DailyMeans, type TodayRow, type TodayView, type WatchEntry } from "@/lib/mealo/derive";
import { clients, visibleKey } from "@/lib/mealo/data";
import { dateK, dateS } from "@/lib/mealo/format";
import { SERIES_COLOR } from "../ui/palette";
import { useMealo } from "@/lib/mealo/store";
import { PageShell } from "../PageHeader";
import { Avatar, ButtonLink, Card, ChevronIcon, Chip, ClientName, LineChart, Skeleton } from "../ui";

type TodayData = { view: TodayView; watch: WatchEntry[]; week: DailyMeans; total: number };

const readToday = (): TodayData => ({ view: todayView(), watch: watchList(), week: weekGlance(), total: clients().length });

/** 오늘: 오늘 식단 / 이용자별 상태와 식사 시작 / 살펴볼 분 / 이번 주 추이. */
export function TodayScreen() {
  const data = useMealo(readToday);
  return (
    <PageShell
      title="오늘"
      sub={data ? dateK(data.view.date) : undefined}
      actions={
        <ButtonLink href="/app/measure" variant="primary">
          식사 측정
        </ButtonLink>
      }
    >
      {data ? <TodayBody {...data} /> : <TodayPlaceholder />}
    </PageShell>
  );
}

function TodayPlaceholder() {
  return (
    <div className="app-grid app-g-main">
      <div className="app-stack">
        <Skeleton height={120} />
        <Skeleton height={420} />
      </div>
      <div className="app-stack">
        <Skeleton height={200} />
        <Skeleton height={260} />
      </div>
    </div>
  );
}

function TodayBody({ view, watch, week, total }: TodayData) {
  return (
    <div className="app-grid app-g-main">
      <div className="app-stack">
        <MenuCard menu={view.menu} />
        <Card flush title="이용자" hint={`${view.doneCount} / ${total}명 식사 마침`}>
          <div className="app-table-wrap">
            <table className="app-table">
              <thead>
                <tr>
                  <th scope="col">이용자</th>
                  <th scope="col">식사 형태</th>
                  <th scope="col">상태</th>
                  <th scope="col">한 줄 요약</th>
                  <th scope="col" className="app-table__go--stick">
                    <span className="mealo-sr">바로 가기</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {view.rows.map((row) => (
                  <PersonRow key={row.client.id} row={row} />
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      <div className="app-stack">
        <WatchCard watch={watch} />
        <Card title="이번 주 한눈에">
          <LineChart
            labels={week.days.map(dateS)}
            series={[
              { name: "먹은 양(%)", color: SERIES_COLOR.intake, values: week.intake },
              { name: "씹은 정도(%)", color: SERIES_COLOR.reach, values: week.reach },
            ]}
            min={0}
            max={100}
            width={420}
            height={190}
            label="이번 주 먹은 양과 씹은 정도"
          />
        </Card>
      </div>
    </div>
  );
}

function MenuCard({ menu }: { menu: string[] }) {
  return (
    <Card
      title="오늘 점심"
      action={
        <ButtonLink href="/app/menu" size="sm">
          식단표 고치기
        </ButtonLink>
      }
    >
      {menu.length ? (
        <ul className="app-menu-chips">
          {menu.map((f, i) => (
            <li key={`${f}-${i}`}>{f}</li>
          ))}
        </ul>
      ) : (
        <p className="app-muted">오늘은 식단이 없어요. 식단표에서 넣어 주세요.</p>
      )}
    </Card>
  );
}

function PersonRow({ row }: { row: TodayRow }) {
  const { client, session, line } = row;
  const room = visibleKey(client.id)?.room;
  return (
    <tr>
      <td className="is-nowrap">
        <div className="app-row">
          <Avatar id={client.id} size="sm" />
          <span className="app-strong">
            <ClientName id={client.id} />
          </span>
          {room ? <span className="app-muted app-small">{room}</span> : null}
        </div>
      </td>
      <td className="is-nowrap">{client.texture}</td>
      <td className="is-nowrap">{session ? <Chip tone="good">식사 마침</Chip> : <Chip tone="primary">식사 전</Chip>}</td>
      <td className="app-small app-muted is-wide">{line}</td>
      <td className="app-table__go app-table__go--stick">
        {session ? (
          <Link href={`/app/records/${session.id}`}>오늘 기록 보기 →</Link>
        ) : (
          <ButtonLink href={`/app/meal/${client.id}`} variant="primary" size="sm">
            식사 시작
          </ButtonLink>
        )}
      </td>
    </tr>
  );
}

function WatchCard({ watch }: { watch: WatchEntry[] }) {
  return (
    <Card title="살펴볼 분" hint="최근 5끼 기준">
      {watch.length ? (
        <ul className="app-list">
          {watch.map(({ client, line }) => (
            <li key={client.id}>
              <Link href={`/app/clients/${client.id}`} className="app-person app-person--link">
                <Avatar id={client.id} size="sm" />
                <div>
                  <div className="app-person__name app-person__name--sm">
                    <ClientName id={client.id} />
                  </div>
                  <div className="app-small app-muted">{line}</div>
                </div>
                <ChevronIcon className="app-person__chev" width={16} height={16} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="app-muted">지금은 특별히 살펴볼 분이 없어요.</p>
      )}
    </Card>
  );
}
