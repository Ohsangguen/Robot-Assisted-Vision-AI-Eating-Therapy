"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { age, client, familyNote, keys, nameOf, note, setFamilyNote, today } from "@/lib/mealo/data";
import { buildReport, findings } from "@/lib/mealo/derive";
import { useMealo } from "@/lib/mealo/store";
import type { ClientId } from "@/lib/mealo/types";
import { ReportBody } from "../screens/ReportBody";
import { WEEK_OPTIONS, type ReportWeeks } from "../screens/ReportScreen";
import { Button, Card, EmptyState, Segmented, Skeleton, TextArea, useToast } from "../ui";
import { FamilyFrame, familyHref } from "./FamilyFrame";

/** 보호자용 리포트: 관리사용과 같은 기간 요약(ReportBody)을 주소의 한 사람 것으로만 만든다. 인쇄 = PDF 저장. */
export function FamilyReportScreen({ id, weeks }: { id: string; weeks: ReportWeeks }) {
  return (
    <FamilyFrame id={id} tab="report">
      <ReportPart id={id} weeks={weeks} />
    </FamilyFrame>
  );
}

function ReportPart({ id, weeks }: { id: ClientId; weeks: ReportWeeks }) {
  const router = useRouter();
  const data = useMealo(() => {
    const c = client(id);
    if (!c) return undefined;
    const report = buildReport(c.id, weeks);
    return { client: c, name: nameOf(c.id), age: age(c), memo: note(c.id), today: today(), report, lines: findings(report) };
  });
  if (!data) return <Skeleton height={640} />;
  const hasRecords = data.report.sessions.length > 0;
  return (
    <div className="app-stack">
      <div className="app-row app-no-print">
        <Segmented label="기간" options={WEEK_OPTIONS} value={weeks === 2 ? "2" : "4"} onChange={(v) => router.replace(familyHref(id, `/report?weeks=${v}`), { scroll: false })} />
        <span className="app-grow" />
        {hasRecords ? (
          <Button variant="primary" onClick={() => window.print()}>
            인쇄 · PDF 저장
          </Button>
        ) : null}
      </div>
      {hasRecords ? (
        <>
          <p className="app-no-print app-small app-muted">평일 점심 기록을 모아 한 장으로 정리했어요. 인쇄를 누르면 PDF로 저장할 수 있어요.</p>
          <div className="app-fam-report">
            <ReportBody {...data} />
          </div>
        </>
      ) : (
        <Card>
          <EmptyState>이 기간에는 기록이 없어요.</EmptyState>
        </Card>
      )}
    </div>
  );
}

/** 보호자용 전하는 말: 관리사가 남긴 메모(읽기 전용) + 보호자가 관리사에게 전하는 말(쓰기). */
export function FamilyNotesScreen({ id }: { id: string }) {
  return (
    <FamilyFrame id={id} tab="notes">
      <NotesPart id={id} />
    </FamilyFrame>
  );
}

function NotesPart({ id }: { id: ClientId }) {
  const data = useMealo(() => ({ staff: note(id), family: familyNote(id), client: client(id), room: keys()[id]?.room || "", age: client(id) ? age(client(id)!) : 0 }));
  if (!data) return <Skeleton height={320} />;
  return (
    <div className="app-stack">
      <Card title="관리사가 남긴 메모">
        {data.staff ? <p className="app-fam-quote">{data.staff}</p> : <p className="app-muted">아직 남긴 메모가 없어요.</p>}
      </Card>
      <MessageCard key={data.family} id={id} saved={data.family} />
      {data.client ? (
        <Card title="기본 정보">
          <dl className="app-fam-info">
            <div>
              <dt>식사 형태</dt>
              <dd>{data.client.texture}</dd>
            </div>
            <div>
              <dt>이용 시작</dt>
              <dd>{sinceText(data.client.since)}</dd>
            </div>
            <div>
              <dt>반</dt>
              <dd>{data.room || "-"}</dd>
            </div>
            <div>
              <dt>나이 · 성별</dt>
              <dd>
                {data.age}세 · {data.client.sex}
              </dd>
            </div>
          </dl>
        </Card>
      ) : null}
    </div>
  );
}

/** "2026-03" → "2026년 3월부터" */
const sinceText = (since: string): string => {
  const [y, m] = since.split("-");
  return y && m ? `${y}년 ${Number(m)}월부터` : since;
};

function MessageCard({ id, saved }: { id: ClientId; saved: string }) {
  const [text, setText] = useState(saved);
  const toast = useToast();
  return (
    <Card title="보호자가 전하는 말" hint="관리사에게 전해져요">
      <TextArea aria-label="보호자가 전하는 말" placeholder="예: 김치는 잘게 썰어 주세요" maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="app-row app-fam-foot">
        <Button
          variant="primary"
          onClick={() => {
            setFamilyNote(id, text.trim());
            toast("전하는 말을 저장했어요");
          }}
        >
          전하기
        </Button>
        <span className="app-small app-muted">{saved ? "전한 말이 관리사 화면에 보여요." : "아직 전한 말이 없어요."}</span>
      </div>
      <p className="app-small app-muted app-fam-foot">데모에서는 이 기기에만 저장돼요. 급한 일은 기관에 직접 연락해 주세요.</p>
    </Card>
  );
}
