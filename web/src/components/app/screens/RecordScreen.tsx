"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { chewByFood, type FoodChew } from "@/lib/mealo/derive";
import { isStoredSession, removeSession, session, summary } from "@/lib/mealo/data";
import { dateK, f1, pct } from "@/lib/mealo/format";
import { useMealo } from "@/lib/mealo/store";
import type { Session, SessionSummary } from "@/lib/mealo/types";
import { PageShell } from "../PageHeader";
import { MotionReplay } from "./MotionReplay";
import { BarRows, BiteBars, Button, ButtonLink, Card, ClientName, EmptyState, Meter, Modal, Skeleton, Stat, useToast } from "../ui";
import styles from "./RecordScreen.module.css";

export type RecordData = { session: Session; sum: SessionSummary; mine: boolean; byFood: FoodChew[] };

export function readRecord(id: string): RecordData | undefined {
  const s = session(id);
  return s ? { session: s, sum: summary(s), mine: isStoredSession(s.id), byFood: chewByFood(s) } : undefined;
}

/** 기록 한 끼: 요약 숫자 4개, 한 입씩 보기, 먹은 것·남긴 것, 음식별 저작, 내가 만든 기록 지우기. */
export function RecordScreen({ id }: { id: string }) {
  const data = useMealo(() => readRecord(id));
  const [asking, setAsking] = useState(false);
  const router = useRouter();
  const toast = useToast();

  if (data === null)
    return (
      <PageShell title="식사 기록" back="/app/records">
        <div className="app-stack">
          <Skeleton height={110} />
          <Skeleton height={220} />
        </div>
      </PageShell>
    );
  if (!data)
    return (
      <PageShell title="식사 기록" back="/app/records">
        <Card>
          <EmptyState action={<ButtonLink href="/app/records">기록 목록으로</ButtonLink>}>없는 기록이에요.</EmptyState>
        </Card>
      </PageShell>
    );

  const { session: s, sum: m } = data;
  const remove = () => {
    setAsking(false);
    removeSession(s.id);
    router.push("/app/records");
    toast("기록을 지웠어요");
  };
  return (
    <PageShell
      title={
        <>
          <ClientName id={s.clientId} /> · {dateK(s.date)}
        </>
      }
      sub={`${s.meal} ${s.start} 시작 · ${Math.round(m.minutes)}분 · 기록 번호 ${s.id}`}
      back="/app/records"
      actions={
        <>
          <ButtonLink href={`/app/report/${s.clientId}`}>리포트</ButtonLink>
          {data.mine ? (
            <Button variant="warn" onClick={() => setAsking(true)}>
              이 기록 지우기
            </Button>
          ) : null}
        </>
      }
    >
      <RecordBody {...data} />
      {s.folder ? (
        <div className="app-mt">
          <MotionReplay folder={s.folder.split(/[\\/]/).pop() ?? ""} />
        </div>
      ) : null}
      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title="이 기록을 지울까요?"
        footer={
          <>
            <Button variant="warn" onClick={remove}>
              지우기
            </Button>
            <Button onClick={() => setAsking(false)} data-autofocus>
              그만두기
            </Button>
          </>
        }
      >
        <p className={styles.confirm}>되돌릴 수 없어요.</p>
      </Modal>
    </PageShell>
  );
}

/** 기록 한 끼의 본문(요약 숫자 · 한 입씩 보기 · 먹은 것·남긴 것 · 음식별 저작). 보호자용 기록 화면도 이 본문을 쓴다. */
export function RecordBody({ session: s, sum: m, byFood }: RecordData) {
  return (
    <>
      <div className="app-grid app-g4 app-keep2">
        <Stat label="씹은 정도" value={pct(m.reach)} unit="%" desc={`한 입당 ${f1(m.chewsPerBite)}회`} />
        <Stat label="먹은 양" value={pct(m.intake)} unit="%" desc={`${Math.round(m.kcal)} / ${Math.round(m.kcalServed)} kcal`} />
        <Stat label="한 입 간격" value={Math.round(m.gapMedian)} unit="초" desc={`빨리 먹은 입 ${pct(m.fast)}%`} />
        <Stat label="덜 씹고 삼킴" value={pct(m.early)} unit="%" desc={`씹는 중 또 넣음 ${m.cram}번`} />
      </div>
      <Card title="한 입씩 보기" hint="막대 높이 = 기준에 견준 저작 횟수" className="app-mt">
        {s.bites.length ? <BiteBars bites={s.bites} /> : <EmptyState>한 입 기록이 없어요.</EmptyState>}
      </Card>
      <div className="app-grid app-g2 app-mt">
        <Card title="먹은 것 · 남긴 것">
          <BarRows rows={s.items.map((i) => ({ name: i.food, value: i.served ? i.eaten / i.served : 0, text: `${i.eaten} / ${i.served} g` }))} />
        </Card>
        <Card flush title="음식별 저작">
          <div className="app-table-wrap">
            <table className="app-table">
              <thead>
                <tr>
                  <th>음식</th>
                  <th className="is-right">한 입 수</th>
                  <th className="is-right">평균</th>
                  <th className="is-right">기준</th>
                  <th>씹은 정도</th>
                </tr>
              </thead>
              <tbody>
                {byFood.map((f) => (
                  <tr key={f.food}>
                    <td className={styles.food}>{f.food}</td>
                    <td className="is-right app-num">{f.bites}입</td>
                    <td className="is-right app-num">{f1(f.chews)}회</td>
                    <td className="is-right app-num">{f.target ? `${Math.round(f.target)}회` : "-"}</td>
                    <td>
                      {f.ratio !== null ? (
                        <div className="app-row">
                          <Meter value={f.ratio} />
                          <span className="app-num">{pct(Math.min(1, f.ratio))}%</span>
                        </div>
                      ) : (
                        <span className="app-muted app-small">씹지 않는 음식</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
      <p className="app-small app-muted app-mt">
        보관 형태: {s.stored} · 출처: {s.source} · 영상은 보관하지 않습니다.
      </p>
    </>
  );
}
