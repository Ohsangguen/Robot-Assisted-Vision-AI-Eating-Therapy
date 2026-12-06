"use client";

import { useState } from "react";
import { clients, label, sessions, summary } from "@/lib/mealo/data";
import { dateK, pct } from "@/lib/mealo/format";
import { useMealo } from "@/lib/mealo/store";
import type { Session, SessionSummary } from "@/lib/mealo/types";
import { PageShell } from "../PageHeader";
import { Avatar, Button, Card, Chip, ClientName, LinkRow, Meter, Select, Skeleton, type SelectOption } from "../ui";
import { ManualEntryDialog } from "./RecordsManualDialog";
import styles from "./RecordsScreen.module.css";

const ALL = "all";
const SHOWN = 60;

type Row = { session: Session; sum: SessionSummary };
type RecordsData = { rows: Row[]; who: SelectOption[] };

const readRecords = (filter: string): RecordsData => ({
  rows: sessions()
    .filter((s) => filter === ALL || s.clientId === filter)
    .slice(0, SHOWN)
    .map((s) => ({ session: s, sum: summary(s) })),
  who: [{ value: ALL, label: "모든 이용자" }, ...clients().map((c) => ({ value: c.id, label: label(c.id) }))],
});

/** 기록 목록: 이용자별 거르기, 기록 직접 넣기. */
export function RecordsScreen() {
  const [filter, setFilter] = useState(ALL);
  const [manual, setManual] = useState(false);
  const data = useMealo(() => readRecords(filter));
  return (
    <PageShell
      title="식사 기록"
      sub="한 끼씩 보기"
      actions={
        <>
          <Select
            auto
            aria-label="이용자 고르기"
            options={data ? data.who : [{ value: ALL, label: "모든 이용자" }]}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          <Button variant="primary" disabled={!data} onClick={() => setManual(true)}>
            기록 직접 넣기
          </Button>
        </>
      }
    >
      {data ? (
        <Card flush>
          <div className="app-table-wrap">
            <table className="app-table">
              <thead>
                <tr>
                  <th>날짜</th>
                  <th>이용자</th>
                  <th className="is-right">식사 시간</th>
                  <th className="is-right">한 입 수</th>
                  <th>씹은 정도</th>
                  <th>먹은 양</th>
                  <th>출처</th>
                  <th scope="col">
                    <span className="mealo-sr">보기</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.rows.length ? (
                  data.rows.map((r) => <RecordRow key={r.session.id} row={r} />)
                ) : (
                  <tr>
                    <td colSpan={8} className="app-table__empty">
                      기록 없음
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Skeleton height={520} />
      )}
      <ManualEntryDialog open={manual} onClose={() => setManual(false)} />
    </PageShell>
  );
}

function RecordRow({ row: { session: s, sum: m } }: { row: Row }) {
  return (
    <LinkRow href={`/app/records/${s.id}`}>
      <td className="is-nowrap">{dateK(s.date)}</td>
      <td className="is-nowrap">
        <div className="app-row">
          <Avatar id={s.clientId} size="sm" />
          <span className={styles.who}>
            <ClientName id={s.clientId} />
          </span>
        </div>
      </td>
      <td className="is-right app-num">{Math.round(m.minutes)}분</td>
      <td className="is-right app-num">{m.bites}입</td>
      <td>
        <div className="app-row">
          <Meter value={m.reach} />
          <span className="app-num">{pct(m.reach)}%</span>
        </div>
      </td>
      <td>
        <div className="app-row">
          <Meter value={m.intake} />
          <span className="app-num">{pct(m.intake)}%</span>
        </div>
      </td>
      <td>
        <Chip tone={s.source === "가상" ? "neutral" : "info"}>{s.source}</Chip>
      </td>
      <td className="app-table__go" aria-hidden="true">
        보기 →
      </td>
    </LinkRow>
  );
}
