"use client";

import { useState } from "react";
import { oneLine, reachDelta, recent, type Recent } from "@/lib/mealo/derive";
import { age, clients, familyNote } from "@/lib/mealo/data";
import { pct } from "@/lib/mealo/format";
import { useMealo, useReal } from "@/lib/mealo/store";
import type { Client } from "@/lib/mealo/types";
import { PageShell } from "../PageHeader";
import { Avatar, Button, Card, Chip, ClientName, EmptyState, LinkRow, Meter, Skeleton } from "../ui";
import { ClientDialog } from "./ClientDialog";

type Row = { client: Client; age: number; recent: Recent; line: string; hasMessage: boolean };

const readClients = (): Row[] =>
  clients().map((c) => {
    const r = recent(c.id);
    return { client: c, age: age(c), recent: r, line: oneLine(r), hasMessage: !!familyNote(c.id) };
  });

/** 이용자 목록: 최근 5끼의 씹은 정도·먹은 양·한 줄 요약, 직전 5끼 대비 증감. */
export function ClientsScreen() {
  const rows = useMealo(readClients);
  const real = useReal();
  const [adding, setAdding] = useState(false);
  const add = real ? (
    <Button variant="primary" onClick={() => setAdding(true)}>
      이용자 등록
    </Button>
  ) : null;
  return (
    <PageShell title="이용자" sub={rows ? `${rows.length}명` : undefined} actions={add}>
      <ClientDialog open={adding} onClose={() => setAdding(false)} />
      {rows && !rows.length ? (
        <EmptyState action={add}>아직 등록한 이용자가 없어요. 식사를 측정할 분을 먼저 등록해 주세요.</EmptyState>
      ) : rows ? (
        <>
          <Card flush>
            <div className="app-table-wrap">
              <table className="app-table">
                <thead>
                  <tr>
                    <th>이용자</th>
                    <th>나이·성별</th>
                    <th>식사 형태</th>
                    <th>씹은 정도 (최근 5끼)</th>
                    <th>먹은 양</th>
                    <th>한 줄 요약</th>
                    <th scope="col">
                  <span className="mealo-sr">보기</span>
                </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <ClientRow key={row.client.id} row={row} />
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <p className="app-small app-muted app-mt">
            씹은 정도 = 음식별 기준 횟수에 견준 실제 저작 횟수. 기준은 건강한 성인의 평균이며 안전 기준으로 검증된 값이 아닙니다.
          </p>
        </>
      ) : (
        <Skeleton height={460} />
      )}
    </PageShell>
  );
}

function ClientRow({ row }: { row: Row }) {
  const { client: c, recent: r } = row;
  const delta = reachDelta(r);
  return (
    <LinkRow href={`/app/clients/${c.id}`}>
      <td className="is-nowrap">
        <div className="app-row">
          <Avatar id={c.id} size="sm" />
          <span className="app-strong">
            <ClientName id={c.id} />
          </span>
          <span className="app-small app-muted app-num">{c.id}</span>
          {row.hasMessage ? <Chip tone="info">보호자가 전하는 말</Chip> : null}
        </div>
      </td>
      <td className="is-nowrap app-num">
        {row.age}세 · {c.sex}
      </td>
      <td className="is-nowrap">{c.texture}</td>
      <td>
        <div className="app-row">
          <Meter value={r.reach} />
          <span className="app-num">{pct(r.reach)}%</span>
          {delta ? (
            <span className={`${delta.up ? "app-up" : "app-down"} app-small`} title="직전 5끼 대비">
              {delta.up ? "▲" : "▼"} {delta.points}
              <span className="sr-only"> (직전 5끼 대비 {delta.up ? "늘었어요" : "줄었어요"})</span>
            </span>
          ) : null}
        </div>
      </td>
      <td>
        <div className="app-row">
          <Meter value={r.intake} />
          <span className="app-num">{pct(r.intake)}%</span>
        </div>
      </td>
      <td className="app-small app-muted is-wide">{row.line}</td>
      <td className="app-table__go" aria-hidden="true">
        보기 →
      </td>
    </LinkRow>
  );
}
