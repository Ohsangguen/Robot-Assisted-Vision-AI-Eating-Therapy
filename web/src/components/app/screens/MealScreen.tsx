"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { addSession, client, label, menu, today } from "@/lib/mealo/data";
import { dateK } from "@/lib/mealo/format";
import { FAST_SPEED } from "@/lib/mealo/live";
import { useMealo } from "@/lib/mealo/store";
import type { Client, Ymd } from "@/lib/mealo/types";
import { PageShell } from "../PageHeader";
import { Button, ButtonLink, Card, EmptyState, Skeleton, Stat, Switch, useToast } from "../ui";
import { useLiveMeal } from "./LiveMealState";
import { MealFinishModal } from "./MealFinishModal";
import { CueCard, FoodPickCard, ManualPad, MealLog, MealStage } from "./MealParts";
import styles from "./MealScreen.module.css";

type MealData = { client: Client | undefined; name: string; date: Ymd };

/** 식사 중(보호자용): 스켈레톤 · 저작 고리 · 안내 문구 · 음식 고치기 · 직접 세기 · 끝내고 저장. */
export function MealScreen({ id }: { id: string }) {
  const data = useMealo((): MealData => ({ client: client(id), name: label(id), date: today() }));
  if (!data)
    return (
      <PageShell title="식사" back="/app">
        <div className={styles.meal}>
          <Skeleton height={420} />
          <Skeleton height={420} />
        </div>
      </PageShell>
    );
  if (!data.client)
    return (
      <PageShell title="식사" back="/app">
        <Card>
          <EmptyState action={<ButtonLink href="/app">오늘 화면으로 돌아가기</ButtonLink>}>없는 이용자예요.</EmptyState>
        </Card>
      </PageShell>
    );
  return (
    <PageShell title={`${data.name} 님 식사`} sub={`${dateK(data.date)} 점심 · ${data.client.texture}`} back="/app">
      <LiveMeal key={data.client.id} client={data.client} date={data.date} />
    </PageShell>
  );
}

function LiveMeal({ client: c, date }: { client: Client; date: Ymd }) {
  const router = useRouter();
  const toast = useToast();
  const [foods] = useState(() => menu(date));
  const live = useLiveMeal(c, foods);
  const { view } = live;
  const [confirm, setConfirm] = useState<{ open: boolean; initial: number[] }>({ open: false, initial: [] });

  const end = () => {
    if (view.ended) return;
    if (!view.started) {
      router.push("/app");
      return;
    }
    setConfirm({ open: true, initial: live.finish() });
  };
  const save = (fractions: number[]) => {
    const s = live.build(fractions, date);
    if (!s) return;
    addSession(s);
    toast("식사 기록을 저장했어요");
    router.push(`/app/records/${s.id}`);
  };

  return (
    <>
      <div className={styles.meal}>
        <MealStage getPose={live.getPose} />
        <div className="app-stack">
          <CueCard view={view} />
          <FoodPickCard view={view} onPick={live.pickFood} />
          {view.mode === "manual" ? <ManualPad disabled={!view.running} onIntake={live.intake} onChew={live.chew} onSwallow={live.swallow} /> : null}
          {view.ended ? (
            <div className="app-row">
              <Button size="big" variant="primary" className="app-grow" onClick={() => setConfirm((p) => ({ ...p, open: true }))}>
                먹은 양 확인하고 저장
              </Button>
              <ButtonLink href="/app" size="big">
                저장하지 않기
              </ButtonLink>
            </div>
          ) : (
            <div className="app-row">
              <Button size="big" variant="primary" className="app-grow" onClick={live.toggle} disabled={!foods.length}>
                {view.goLabel}
              </Button>
              <Button size="big" onClick={end}>
                식사 끝내기
              </Button>
            </div>
          )}
        </div>
      </div>

      <div className="app-grid app-g-main app-mt">
        <Card flush title="방금 먹은 입">
          <MealLog rows={view.log} />
        </Card>
        <Card title="이번 식사">
          <div className={`app-grid app-g3 ${styles.stats}`}>
            <Stat bare label="식사 시간" value={view.clock} />
            <Stat bare label="한 입 수" value={view.biteCount} />
            <Stat bare label="씹은 정도" value={view.reach === null ? "–" : `${Math.round(view.reach * 100)}%`} />
          </div>
          <div className="app-row app-mt">
            <Switch checked={view.mode === "manual"} onChange={(on) => live.setMode(on ? "manual" : "auto")} label="직접 세기" disabled={view.ended} />
            <Switch checked={view.fast} onChange={live.setFast} label={`빠르게 보기(${FAST_SPEED}배)`} disabled={view.ended} />
          </div>
          <p className={`app-small app-muted ${styles.note}`}>
            {view.mode === "manual"
              ? "지금은 보호자가 버튼으로 직접 세는 방식이에요. 카메라 측정 앱과 이으면 이 자리에 실제 측정이 들어옵니다."
              : "지금은 예시 식사를 흘려보내는 가상 재생이에요. 카메라 측정 앱과 이으면 이 자리에 실제 측정이 들어옵니다."}{" "}
            측정 앱과는 아직 실시간으로 이어져 있지 않아요.
          </p>
        </Card>
      </div>

      <MealFinishModal
        open={confirm.open}
        foods={foods}
        initial={confirm.initial}
        onClose={() => setConfirm((p) => ({ ...p, open: false }))}
        onSave={save}
        onDiscard={() => router.push("/app")}
      />
    </>
  );
}
