"use client";

import { useState } from "react";
import { clients } from "@/lib/mealo/data";
import { buildReport, oneLine, recent } from "@/lib/mealo/derive";
import { dateK } from "@/lib/mealo/format";
import { useMealo } from "@/lib/mealo/store";
import type { Client, Ymd } from "@/lib/mealo/types";
import { PageShell } from "../PageHeader";
import { Avatar, Card, ClientName, LinkRow, Segmented, Skeleton } from "../ui";
import { WEEK_OPTIONS, reportHref, type ReportWeeks } from "./ReportScreen";

type PickRow = { client: Client; line: string; meals: number };
type PickData = { from: Ymd; to: Ymd; rows: PickRow[] };

function readPick(weeks: ReportWeeks): PickData {
  const rows = clients().map((c) => {
    const r = buildReport(c.id, weeks);
    return { client: c, line: oneLine(recent(c.id)), meals: r.sessions.length, from: r.from, to: r.to };
  });
  return { from: rows[0]?.from ?? "", to: rows[0]?.to ?? "", rows };
}

/** 리포트 고르기: 기간(2주 · 4주)과 이용자를 골라 리포트로 간다. */
export function ReportPickScreen() {
  const [weeks, setWeeks] = useState<ReportWeeks>(4);
  const data = useMealo(() => readPick(weeks));
  return (
    <PageShell title="리포트" sub="기간 요약">
      <div className="app-stack">
        <Card title="기간" hint={data && data.from ? `${dateK(data.from)} ~ ${dateK(data.to)}` : undefined}>
          <div className="app-row">
            <Segmented label="기간" options={WEEK_OPTIONS} value={weeks === 2 ? "2" : "4"} onChange={(v) => setWeeks(v === "2" ? 2 : 4)} />
            <span className="app-small app-muted">평일 점심 기록을 모아 한 장으로 정리해요. 리포트는 인쇄하거나 PDF로 저장할 수 있어요.</span>
          </div>
        </Card>
        {data ? (
          <Card flush title="이용자" hint="누구의 리포트를 볼까요?">
            <div className="app-table-wrap">
              <table className="app-table">
                <thead>
                  <tr>
                    <th scope="col">이용자</th>
                    <th scope="col">식사 형태</th>
                    <th scope="col">한 줄 요약</th>
                    <th scope="col" className="is-right">
                      기록
                    </th>
                    <th scope="col">
                      <span className="mealo-sr">보기</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map(({ client, line, meals }) => (
                    <LinkRow key={client.id} href={reportHref(client.id, weeks)}>
                      <td className="is-nowrap">
                        <div className="app-row">
                          <Avatar id={client.id} size="sm" />
                          <span className="app-strong">
                            <ClientName id={client.id} />
                          </span>
                        </div>
                      </td>
                      <td className="is-nowrap">{client.texture}</td>
                      <td className="app-small app-muted is-wide">{line}</td>
                      <td className="is-right is-nowrap app-num">{meals ? `점심 ${meals}끼` : "기록 없음"}</td>
                      <td className="app-table__go" aria-hidden="true">
                        보기 →
                      </td>
                    </LinkRow>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <Skeleton height={460} />
        )}
        <p className="app-small app-muted">
          리포트의 수치는 예시로 만든 가상 데이터입니다. 저작 기준 횟수는 건강한 성인의 평균이며 안전 기준으로 검증된 값이 아닙니다.
        </p>
      </div>
    </PageShell>
  );
}
