"use client";

import { useRouter } from "next/navigation";
import { age, client, clients, label, note, today } from "@/lib/mealo/data";
import { buildReport, findings, type Report } from "@/lib/mealo/derive";
import { useMealo } from "@/lib/mealo/store";
import type { Client, Ymd } from "@/lib/mealo/types";
import { PageShell } from "../PageHeader";
import { Button, ButtonLink, Card, EmptyState, Segmented, Select, Skeleton, type SelectOption } from "../ui";
import { ReportBody } from "./ReportBody";
import styles from "./ReportScreen.module.css";

export type ReportWeeks = 2 | 4;
export const WEEK_OPTIONS: Array<{ value: "2" | "4"; label: string }> = [
  { value: "2", label: "최근 2주" },
  { value: "4", label: "최근 4주" },
];
export const reportHref = (id: string, weeks: ReportWeeks): string => `/app/report/${id}?weeks=${weeks}`;

type ReportData = {
  who: SelectOption[];
  person: { client: Client; name: string; age: number; memo: string; today: Ymd; report: Report; lines: string[] } | null;
};

function readReport(id: string, weeks: ReportWeeks): ReportData {
  const who = clients().map((c) => ({ value: c.id, label: label(c.id) }));
  const c = client(id);
  if (!c) return { who, person: null };
  const report = buildReport(c.id, weeks);
  return { who, person: { client: c, name: label(c.id), age: age(c), memo: note(c.id), today: today(), report, lines: findings(report) } };
}

/** 리포트: 한 이용자의 기간 요약(섭식 행동 양상 + 먹은 것·남긴 것 + 영양 섭취 추정). 인쇄 = PDF 저장. */
export function ReportScreen({ id, weeks }: { id: string; weeks: ReportWeeks }) {
  const router = useRouter();
  const data = useMealo(() => readReport(id, weeks));
  const person = data?.person ?? null;
  const hasRecords = !!person && person.report.sessions.length > 0;

  const actions =
    data && person ? (
      <>
        <Select auto aria-label="이용자" options={data.who} value={person.client.id} onChange={(e) => router.push(reportHref(e.target.value, weeks))} />
        <Segmented label="기간" options={WEEK_OPTIONS} value={weeks === 2 ? "2" : "4"} onChange={(v) => router.replace(reportHref(person.client.id, v === "2" ? 2 : 4), { scroll: false })} />
        {hasRecords ? (
          <Button variant="primary" onClick={() => window.print()}>
            인쇄 · PDF 저장
          </Button>
        ) : null}
      </>
    ) : undefined;

  return (
    <PageShell title="리포트" sub="기간 요약" back="/app/report" actions={actions}>
      {!data ? (
        <Skeleton height={640} />
      ) : !person ? (
        <Card>
          <EmptyState action={<ButtonLink href="/app/report">리포트 고르기로 돌아가기</ButtonLink>}>없는 이용자예요.</EmptyState>
        </Card>
      ) : !hasRecords ? (
        <Card>
          <EmptyState action={<ButtonLink href={`/app/meal/${person.client.id}`}>식사 시작하러 가기</ButtonLink>}>이 기간에는 기록이 없어요.</EmptyState>
        </Card>
      ) : (
        <>
          <p className={`app-no-print app-small app-muted ${styles.hint}`}>
            인쇄를 누르면 PDF로 저장할 수 있어요. 이름을 빼려면 위쪽의 이름 보이기 스위치를 끄세요(&lsquo;데이터 보관&rsquo;에서도 끌 수 있어요).
          </p>
          <ReportBody {...person} />
        </>
      )}
    </PageShell>
  );
}
