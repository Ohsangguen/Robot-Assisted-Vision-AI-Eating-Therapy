"use client";

import Link from "next/link";
import { chewPhrase, intakePhrase } from "@/lib/mealo/derive";
import { nameOf, sessionsOf, summary } from "@/lib/mealo/data";
import { dateK, pct } from "@/lib/mealo/format";
import { useMealo } from "@/lib/mealo/store";
import type { ClientId, Session, SessionSummary } from "@/lib/mealo/types";
import { RecordBody, readRecord } from "../screens/RecordScreen";
import { BackIcon, Card, EmptyState, LinkRow, Meter, Skeleton } from "../ui";
import { FamilyFrame, FamilyNotFound, familyHref } from "./FamilyFrame";

const SHOWN = 30;

type Meal = { session: Session; sum: SessionSummary };

/** 보호자용 식사 기록: 주소의 한 사람의 끼니만(최근 30끼). */
export function FamilyMealsScreen({ id }: { id: string }) {
  return (
    <FamilyFrame id={id} tab="meals">
      <MealsBody id={id} />
    </FamilyFrame>
  );
}

function MealsBody({ id }: { id: ClientId }) {
  const meals = useMealo((): Meal[] =>
    sessionsOf(id)
      .slice(0, SHOWN)
      .map((s) => ({ session: s, sum: summary(s) })),
  );
  if (!meals) return <Skeleton height={420} />;
  if (!meals.length)
    return (
      <Card>
        <EmptyState>아직 식사 기록이 없어요.</EmptyState>
      </Card>
    );
  return (
    <div className="app-stack">
      <Card flush title="식사 기록" hint={`최근 ${meals.length}끼`}>
        <div className="app-table-wrap">
          <table className="app-table">
            <thead>
              <tr>
                <th scope="col">날짜</th>
                <th scope="col">먹은 양</th>
                <th scope="col">씹은 정도</th>
                <th scope="col">한마디</th>
                <th scope="col">
                  <span className="mealo-sr">보기</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {meals.map(({ session: s, sum: m }) => (
                <LinkRow key={s.id} href={familyHref(id, `/meals/${s.id}`)}>
                  <td className="is-nowrap">{dateK(s.date)}</td>
                  <td>
                    <div className="app-row">
                      <Meter value={m.intake} />
                      <span className="app-num">{pct(m.intake)}%</span>
                    </div>
                  </td>
                  <td>
                    <div className="app-row">
                      <Meter value={m.reach} />
                      <span className="app-num">{pct(m.reach)}%</span>
                    </div>
                  </td>
                  <td className="app-small app-muted is-nowrap">{chewPhrase(m)}</td>
                  <td className="app-table__go" aria-hidden="true">
                    보기 →
                  </td>
                </LinkRow>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="app-small app-muted">
        씹은 정도 = 음식별 기준 횟수에 견준 실제 저작 횟수예요. 기준은 건강한 성인의 평균이며 안전 기준으로 검증된 값이 아니에요.
      </p>
    </div>
  );
}

/** 보호자용 기록 한 끼(읽기 전용). 주소의 사람 것이 아닌 기록 번호는 보여 주지 않는다. */
export function FamilyMealScreen({ id, sessionId }: { id: string; sessionId: string }) {
  return (
    <FamilyFrame id={id} tab="meals">
      <MealBody id={id} sessionId={sessionId} />
    </FamilyFrame>
  );
}

function MealBody({ id, sessionId }: { id: ClientId; sessionId: string }) {
  const data = useMealo(() => {
    const rec = readRecord(sessionId);
    // 남의 기록 번호를 주소에 넣어도 열리지 않게: 이 사람의 기록일 때만 돌려준다.
    return rec && rec.session.clientId === id ? { rec, name: nameOf(id) } : undefined;
  });
  if (data === null) return <Skeleton height={420} />;
  if (!data) return <FamilyNotFound backHref={familyHref(id, "/meals")}>찾을 수 없는 기록이에요.</FamilyNotFound>;
  const { session: s, sum: m } = data.rec;
  return (
    <div className="app-stack">
      <div>
        <Link href={familyHref(id, "/meals")} className="app-top__back">
          <BackIcon width={15} height={15} />
          식사 기록
        </Link>
      </div>
      <div>
        <h2 className="app-fam-title">
          {dateK(s.date)} {s.meal}
        </h2>
        <p className="app-fam-lead">
          {data.name} 님은 이날 {s.meal}을 {intakePhrase(m)}. {chewPhrase(m)}.
        </p>
        <p className="app-small app-muted">
          {s.start} 시작 · {Math.round(m.minutes)}분 · {m.bites}입
        </p>
      </div>
      <div>
        <RecordBody {...data.rec} />
      </div>
      <p className="app-small app-muted">
        기준 저작 횟수는 건강한 성인의 평균이며 안전 기준으로 검증된 값이 아니에요. 먹은 양은 한 입 수와 관리사가 확인한 양으로 어림한 값이에요.
      </p>
    </div>
  );
}
