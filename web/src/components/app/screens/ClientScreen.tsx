"use client";

import { useState } from "react";
import { oneLine, recent, type Recent } from "@/lib/mealo/derive";
import { age, client, familyNote, note, sessionsOf, setNote, summary, visibleKey } from "@/lib/mealo/data";
import { dateK, dateS, f1, pct } from "@/lib/mealo/format";
import { SERIES_COLOR } from "../ui/palette";
import { useMealo, useReal } from "@/lib/mealo/store";
import type { Client, ClientId, Session, SessionSummary } from "@/lib/mealo/types";
import { PageShell } from "../PageHeader";
import { Button, ButtonLink, Card, Chip, ClientName, EmptyState, LineChart, LinkRow, Meter, Skeleton, Stat, TextArea, useToast } from "../ui";
import { ClientDialog } from "./ClientDialog";
import styles from "./ClientScreen.module.css";

type Meal = { session: Session; sum: SessionSummary };
type ClientData = { client: Client; age: number; recent: Recent; line: string; meals: Meal[]; note: string; familyNote: string; guardian: string | null };

function readClient(id: ClientId): ClientData | undefined {
  const c = client(id);
  if (!c) return undefined;
  const r = recent(id);
  return {
    client: c,
    age: age(c),
    recent: r,
    line: oneLine(r),
    meals: sessionsOf(id).map((s) => ({ session: s, sum: summary(s) })),
    note: note(id),
    familyNote: familyNote(id),
    guardian: visibleKey(id)?.guardian || null,
  };
}

/** 이용자 한 명: 요약 숫자 4개, 최근 12끼 추이, 한 줄 요약, 관리사 메모, 보호자가 전하는 말(읽기 전용), 식사 기록 목록. */
export function ClientScreen({ id }: { id: string }) {
  const data = useMealo(() => readClient(id));
  const real = useReal();
  const [editing, setEditing] = useState(false);
  if (data === null)
    return (
      <PageShell title="이용자" back="/app/clients">
        <div className="app-stack">
          <Skeleton height={110} />
          <Skeleton height={320} />
        </div>
      </PageShell>
    );
  if (!data)
    return (
      <PageShell title="이용자" back="/app/clients">
        <Card>
          <EmptyState action={<ButtonLink href="/app/clients">이용자 목록으로</ButtonLink>}>없는 이용자예요.</EmptyState>
        </Card>
      </PageShell>
    );
  const c = data.client;
  return (
    <PageShell
      title={<ClientName id={c.id} />}
      sub={`${c.id} · ${data.age}세 · ${c.sex} · ${c.texture}`}
      back="/app/clients"
      actions={
        <>
          {real ? <Button onClick={() => setEditing(true)}>정보 고치기</Button> : null}
          <ButtonLink href={`/app/report/${c.id}`}>리포트</ButtonLink>
          <ButtonLink href={real ? "/app/measure" : `/app/meal/${c.id}`} variant="primary">
            {real ? "식사 측정" : "식사 시작"}
          </ButtonLink>
        </>
      }
    >
      <ClientDialog open={editing} id={c.id} onClose={() => setEditing(false)} />
      <ClientBody {...data} />
    </PageShell>
  );
}

function ClientBody({ client: c, recent: r, line, meals, note: saved, familyNote: message, guardian }: ClientData) {
  const last = meals.slice(0, 12).reverse();
  return (
    <>
      <div className="app-grid app-g4 app-keep2">
        <Stat label="씹은 정도" value={pct(r.reach)} unit="%" desc="기준 횟수에 견준 정도" />
        <Stat label="한 입당 저작" value={f1(r.chews)} unit="회" desc="국·음료 제외" />
        <Stat label="먹은 양" value={pct(r.intake)} unit="%" desc="차린 양에 견준 정도" />
        <Stat label="식사 시간" value={Math.round(r.minutes)} unit="분" desc="최근 5끼 평균" />
      </div>
      <div className="app-grid app-g-main app-mt">
        <Card title="최근 식사" hint={`${last.length}끼`}>
          {last.length ? (
            <LineChart
              labels={last.map((m) => dateS(m.session.date))}
              series={[
                { name: "씹은 정도(%)", color: SERIES_COLOR.reach, values: last.map((m) => m.sum.reach * 100) },
                { name: "먹은 양(%)", color: SERIES_COLOR.intake, values: last.map((m) => m.sum.intake * 100) },
              ]}
              min={0}
              max={100}
              label="최근 식사의 씹은 정도와 먹은 양"
            />
          ) : (
            <EmptyState>아직 기록이 없어요.</EmptyState>
          )}
        </Card>
        <div className="app-stack">
          <Card title="한 줄 요약">
            <p className={styles.line}>{line}</p>
            <p className={`app-small app-muted ${styles.sub}`}>
              빨리 먹은 입 {pct(r.fast)}% · 덜 씹고 삼킨 입 {pct(r.early)}%
            </p>
          </Card>
          <NoteCard key={saved} id={c.id} saved={saved} guardian={guardian} />
          <Card title="보호자가 전하는 말" hint="보호자용에서 쓴 글">
            {message ? <p className="app-fam-quote">{message}</p> : <p className="app-muted">아직 전해 온 말이 없어요.</p>}
          </Card>
        </div>
      </div>
      <Card flush title="식사 기록" className="app-mt">
        <div className="app-table-wrap">
          <table className="app-table">
            <thead>
              <tr>
                <th>날짜</th>
                <th className="is-right">식사 시간</th>
                <th className="is-right">한 입당 저작</th>
                <th>씹은 정도</th>
                <th>먹은 양</th>
                <th>출처</th>
                <th scope="col">
                  <span className="mealo-sr">보기</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {meals.length ? (
                meals.slice(0, 8).map((m) => <MealRow key={m.session.id} meal={m} />)
              ) : (
                <tr>
                  <td colSpan={7} className="app-table__empty">
                    기록 없음
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}

function MealRow({ meal: { session: s, sum: m } }: { meal: Meal }) {
  return (
    <LinkRow href={`/app/records/${s.id}`}>
      <td className="is-nowrap">{dateK(s.date)}</td>
      <td className="is-right app-num">{Math.round(m.minutes)}분</td>
      <td className="is-right app-num">{f1(m.chewsPerBite)}회</td>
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

function NoteCard({ id, saved, guardian }: { id: ClientId; saved: string; guardian: string | null }) {
  const [text, setText] = useState(saved);
  const toast = useToast();
  return (
    <Card title="관리사 메모">
      <TextArea aria-label="관리사 메모" placeholder="예: 김치는 잘게 썰어 주면 잘 먹음" value={text} onChange={(e) => setText(e.target.value)} />
      <div className={`app-row ${styles.sub}`}>
        <Button
          size="sm"
          onClick={() => {
            setNote(id, text);
            toast("메모를 저장했어요");
          }}
        >
          메모 저장
        </Button>
        {guardian ? <span className="app-small app-muted">{guardian}</span> : null}
      </div>
    </Card>
  );
}
