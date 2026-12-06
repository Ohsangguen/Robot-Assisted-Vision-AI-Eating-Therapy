"use client";

import { LOG_TAG_LABEL, type CueKind, type LiveView, type LogRow } from "@/lib/mealo/live";
import { SkeletonLive, type SkeletonPose } from "../skeleton";
import { Button, Card, Chip, Ring, type ChipTone } from "../ui";
import styles from "./MealScreen.module.css";

/** 무대: 영상이 아니라 스켈레톤(얼굴 윤곽 + 상체 관절)만 보인다. */
export function MealStage({ getPose }: { getPose: () => SkeletonPose }) {
  return (
    <div className={styles.stage}>
      <SkeletonLive getPose={getPose} className={styles.figure} />
      <span className={styles.tag}>영상 대신 스켈레톤만 보여요 · 영상은 저장하지 않아요</span>
      <span className={styles.tagFoot}>스켈레톤 그림은 예시 도형이에요 · 실제 좌표를 재생한 것이 아니에요</span>
    </div>
  );
}

const RING_COLOR: Record<CueKind, string> = {
  idle: "var(--app-primary)",
  chew: "var(--app-primary)",
  ok: "var(--app-good)",
  done: "var(--app-good)",
  warn: "var(--app-warn)",
};

/** 지금 입의 저작 수 · 기준 고리와 안내 문구. */
export function CueCard({ view }: { view: LiveView }) {
  const { cue, chews, target } = view;
  const ringLabel = chews === null ? "지금 씹는 입 없음" : target ? `지금 입 ${chews}번 씹음, 기준 ${target}회` : `지금 입 ${chews}번`;
  return (
    <Card>
      <div className={styles.ringWrap}>
        <Ring size="lg" value={view.ring} text={chews === null ? "–" : String(chews)} sub={chews !== null && target ? `기준 ${target}회` : undefined} color={RING_COLOR[cue.kind]} label={ringLabel} />
        <div>
          <div className={styles.cue} aria-live="polite">
            {cue.title}
          </div>
          <div className={styles.cueSub}>{cue.sub}</div>
        </div>
      </div>
      <p className={`app-small app-muted ${styles.note}`}>기준 저작 횟수는 건강한 성인의 평균이며 안전 기준으로 검증된 값이 아니에요.</p>
    </Card>
  );
}

/** 지금 먹는 음식 고치기. */
export function FoodPickCard({ view, onPick }: { view: LiveView; onPick: (food: string) => void }) {
  return (
    <Card title="지금 먹는 음식" hint="다르면 눌러서 고쳐 주세요">
      {view.foods.length ? (
        <div className={styles.foodPick}>
          {view.foods.map((f, i) => (
            <button key={`${f}-${i}`} type="button" className={styles.food} aria-pressed={f === view.food} disabled={view.ended} onClick={() => onPick(f)}>
              {f}
            </button>
          ))}
        </div>
      ) : (
        <span className="app-muted">식단 없음</span>
      )}
    </Card>
  );
}

/** 직접 세기: 보호자가 버튼으로 센다. */
export function ManualPad({ disabled, onIntake, onChew, onSwallow }: { disabled: boolean; onIntake: () => void; onChew: () => void; onSwallow: () => void }) {
  return (
    <Card title="직접 세기" hint={disabled ? "식사를 시작하면 셀 수 있어요" : undefined}>
      <div className={styles.pad}>
        <Button size="big" onClick={onIntake} disabled={disabled}>
          한 입 넣음
        </Button>
        <Button size="big" variant="primary" onClick={onChew} disabled={disabled}>
          씹음 +1
        </Button>
        <Button size="big" onClick={onSwallow} disabled={disabled}>
          삼킴
        </Button>
      </div>
    </Card>
  );
}

const TAG_TONE: Record<keyof typeof LOG_TAG_LABEL, ChipTone> = { cram: "warn", early: "caution", ok: "good" };

/** 방금 먹은 입(최근 6입, 새것이 위). */
export function MealLog({ rows }: { rows: LogRow[] }) {
  return (
    <div className={styles.log}>
      <table className="app-table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">음식</th>
            <th scope="col" className="is-right">
              저작 / 기준
            </th>
            <th scope="col">
              <span className={styles.srOnly}>상태</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((r) => (
              <tr key={r.n}>
                <td className="app-num">{r.n}</td>
                <td>{r.food}</td>
                <td className="is-right app-num">
                  {r.chews}
                  {r.target ? ` / ${r.target}` : ""}
                </td>
                <td>{r.tag ? <Chip tone={TAG_TONE[r.tag]}>{LOG_TAG_LABEL[r.tag]}</Chip> : null}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={4} className="app-muted">
                아직 없어요
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
