"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { age, clients, familyClient, nameOf, setFamilyClient } from "@/lib/mealo/data";
import { useMealo } from "@/lib/mealo/store";
import type { Client, ClientId } from "@/lib/mealo/types";
import { Avatar, Card, ChevronIcon, Note, Skeleton } from "../ui";
import { FamilyBar, familyHref } from "./FamilyFrame";

type PickData = { last: ClientId | null; people: Array<{ client: Client; name: string; age: number }> };

const readPick = (): PickData => ({
  last: familyClient(),
  people: clients().map((c) => ({ client: c, name: nameOf(c.id), age: age(c) })),
});

/**
 * 보호자용 처음 화면(데모 전용): 누구의 보호자인지 고른다.
 * 고른 적이 있으면 바로 그분 화면으로 간다. `pick` 이면(다른 분 보기) 고르기 화면에 머문다.
 */
export function FamilyPickScreen({ pick }: { pick: boolean }) {
  const router = useRouter();
  const data = useMealo(readPick);
  const goTo = data && !pick ? data.last : null;

  useEffect(() => {
    if (goTo) router.replace(familyHref(goTo));
  }, [goTo, router]);

  const choose = (id: ClientId) => {
    setFamilyClient(id);
    router.push(familyHref(id));
  };

  return (
    <div className="app-fam">
      <FamilyBar />
      <main className="app-fam-col app-fam-main">
        {!data || goTo ? (
          <Skeleton height={360} />
        ) : (
          <div className="app-stack">
            <div>
              <h1 className="app-fam-title">누구의 보호자이신가요?</h1>
              <p className="app-fam-lead">가족 한 분의 식사 모습을 볼 수 있어요.</p>
            </div>
            <Note tone="info">
              실제 서비스에서는 보호자마다 로그인하고, 자기 가족 한 분의 기록만 볼 수 있어요. 이 고르기 화면은 데모에 로그인이 없어서 둔 것이에요.
            </Note>
            <Card flush title="가족 고르기" hint="데모 전용">
              <ul className="app-list app-fam-pick">
                {data.people.map(({ client: c, name, age: years }) => (
                  <li key={c.id}>
                    <button type="button" className="app-fam-pick__row" onClick={() => choose(c.id)}>
                      <Avatar id={c.id} named />
                      <span className="app-fam-pick__text">
                        <span className="app-fam-pick__name">{name} 님</span>
                        <span className="app-small app-muted">
                          {years}세 · {c.texture}
                        </span>
                      </span>
                      <ChevronIcon className="app-person__chev" width={16} height={16} />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
