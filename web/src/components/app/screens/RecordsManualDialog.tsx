"use client";

import { useState, type FormEvent } from "react";
import { EATEN_LEVELS, buildManualSession } from "@/lib/mealo/derive";
import { addSession, clients, foodInfo, label, menu, today } from "@/lib/mealo/data";
import type { Ymd } from "@/lib/mealo/types";
import { Button, Field, Modal, Select, TextInput, useToast } from "../ui";
import styles from "./RecordsScreen.module.css";

type Close = { onClose: () => void };
type Edit = { frac?: string; chews?: string };

const EATEN_OPTIONS = EATEN_LEVELS.map((l) => ({ value: String(l.value), label: l.label }));
const foodsOf = (date: Ymd): string[] => (date ? menu(date) : []);

/** 기록 직접 넣기: 측정 없이 보호자가 음식별 먹은 양·한 입당 저작 수·식사 시간을 적는다. */
export function ManualEntryDialog({ open, onClose }: { open: boolean } & Close) {
  return (
    <Modal open={open} onClose={onClose} title="기록 직접 넣기" wide>
      <ManualEntryForm onClose={onClose} />
    </Modal>
  );
}

function ManualEntryForm({ onClose }: Close) {
  const now = today();
  const people = clients();
  const [clientId, setClientId] = useState(people[0]?.id ?? "");
  const [date, setDate] = useState<Ymd>(now);
  const [minutes, setMinutes] = useState("25");
  const [edits, setEdits] = useState<Record<number, Edit>>({});
  const toast = useToast();
  const foods = foodsOf(date);

  const edit = (i: number, patch: Edit) => setEdits((cur) => ({ ...cur, [i]: { ...cur[i], ...patch } }));
  const fracOf = (i: number): string => edits[i]?.frac ?? "1";
  const chewsOf = (i: number, food: string): string => edits[i]?.chews ?? String(foodInfo(food).base);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!foods.length) {
      toast("식단이 없는 날짜예요");
      return;
    }
    addSession(
      buildManualSession({
        clientId,
        date,
        minutes: Number(minutes) || 0,
        foods: foods.map((food, i) => ({ food, frac: Number(fracOf(i)), chews: Number(chewsOf(i, food)) || 0 })),
      }),
    );
    onClose();
    toast("기록을 저장했어요");
  };

  return (
    <form className={styles.dialog} onSubmit={save} noValidate>
      <div className="app-grid app-g2">
        <Field label="이용자">
          <Select options={people.map((c) => ({ value: c.id, label: label(c.id) }))} value={clientId} onChange={(e) => setClientId(e.target.value)} data-autofocus />
        </Field>
        <Field label="날짜">
          <TextInput
            type="date"
            value={date}
            max={now}
            onChange={(e) => {
              setDate(e.target.value);
              setEdits({});
            }}
          />
        </Field>
        <Field label="식사 시간 (분)">
          <TextInput type="number" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </Field>
      </div>
      {foods.length ? (
        <ul className={`app-list ${styles.items}`}>
          {foods.map((food, i) => (
            <li key={`${date}-${i}`} className={styles.item}>
              <span className={styles.itemName}>{food}</span>
              <label className={styles.itemField}>
                먹은 양
                <Select options={EATEN_OPTIONS} value={fracOf(i)} onChange={(e) => edit(i, { frac: e.target.value })} aria-label={`${food} 먹은 양`} />
              </label>
              <label className={styles.itemField}>
                한 입당 저작
                <TextInput type="number" min={0} value={chewsOf(i, food)} onChange={(e) => edit(i, { chews: e.target.value })} aria-label={`${food} 한 입당 저작 수`} />
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="app-muted">이 날짜에는 식단이 없어요.</p>
      )}
      <div className="app-modal__foot">
        <Button type="submit" variant="primary">
          저장
        </Button>
        <Button onClick={onClose}>닫기</Button>
      </div>
    </form>
  );
}
