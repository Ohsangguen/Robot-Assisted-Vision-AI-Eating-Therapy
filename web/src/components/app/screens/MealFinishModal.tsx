"use client";

import { useState } from "react";
import { EATEN_LEVELS } from "@/lib/mealo/derive";
import { Button, Modal, Select } from "../ui";
import styles from "./MealScreen.module.css";

const OPTIONS = EATEN_LEVELS.map((l) => ({ value: String(l.value), label: l.label }));

type Props = {
  open: boolean;
  /** 오늘 식단 */
  foods: string[];
  /** 식단 순서대로 한 입 수로 어림한 단계 값 */
  initial: number[];
  onClose: () => void;
  onSave: (fractions: number[]) => void;
  onDiscard: () => void;
};

/** 식사를 끝낼 때: 음식별 먹은 양(5단계)을 확인하고 저장한다. */
export function MealFinishModal({ open, foods, initial, onClose, onSave, onDiscard }: Props) {
  return (
    <Modal open={open} onClose={onClose} title="먹은 양 확인">
      <FinishForm foods={foods} initial={initial} onSave={onSave} onDiscard={onDiscard} />
    </Modal>
  );
}

function FinishForm({ foods, initial, onSave, onDiscard }: Omit<Props, "open" | "onClose">) {
  const [values, setValues] = useState<number[]>(() => foods.map((_, i) => initial[i] ?? 0));
  return (
    <>
      <p className="app-small app-muted">한 입 수로 어림한 값이에요. 식판을 보고 실제와 다르면 고쳐 주세요.</p>
      <div className="app-stack app-stack--tight">
        {foods.map((f, i) => (
          <label key={`${f}-${i}`} className={styles.eatRow}>
            <span className="app-strong">{f}</span>
            <Select
              options={OPTIONS}
              value={String(values[i])}
              data-autofocus={i === 0 ? true : undefined}
              onChange={(e) => setValues((prev) => prev.map((v, j) => (j === i ? Number(e.target.value) : v)))}
            />
          </label>
        ))}
      </div>
      <div className="app-modal__foot">
        <Button variant="primary" onClick={() => onSave(values)}>
          저장하고 기록 보기
        </Button>
        <Button onClick={onDiscard}>저장하지 않기</Button>
      </div>
    </>
  );
}
