"use client";

import { useState, type FormEvent } from "react";
import { parseFoodList, parseWeekPaste } from "@/lib/mealo/derive";
import { GROUPS, menu, setCustomFood, setMenu } from "@/lib/mealo/data";
import { dateK, dateS } from "@/lib/mealo/format";
import type { FoodGroup, Ymd } from "@/lib/mealo/types";
import { Button, Field, Modal, Select, TextArea, TextInput, useToast } from "../ui";
import styles from "./MenuScreen.module.css";

type Close = { onClose: () => void };

/** 하루 고치기. `date` 가 null 이면 닫힘. */
export function EditDayDialog({ date, onClose }: { date: Ymd | null } & Close) {
  return (
    <Modal open={!!date} onClose={onClose} title={date ? `${dateK(date)} 점심` : ""}>
      {date ? <EditDayForm date={date} onClose={onClose} /> : null}
    </Modal>
  );
}

function EditDayForm({ date, onClose }: { date: Ymd } & Close) {
  const [text, setText] = useState(() => menu(date).join(", "));
  const toast = useToast();
  const save = (e: FormEvent) => {
    e.preventDefault();
    setMenu(date, parseFoodList(text));
    onClose();
    toast("식단을 저장했어요");
  };
  return (
    <form className={styles.dialog} onSubmit={save}>
      <Field label="음식 (쉼표나 줄바꿈으로 구분)">
        <TextArea value={text} onChange={(e) => setText(e.target.value)} data-autofocus />
      </Field>
      <p className="app-small app-muted">
        목록에 없는 음식은 &apos;기타&apos;로 들어가요. 식단표 아래 &apos;음식 추가&apos;에서 등록하면 기준 횟수와 영양값을 넣을 수 있어요.
      </p>
      <div className="app-modal__foot">
        <Button type="submit" variant="primary">
          저장
        </Button>
        <Button onClick={onClose}>닫기</Button>
      </div>
    </form>
  );
}

/** 한 주 붙여넣기: 한 줄에 하루, 음식은 쉼표로 구분. */
export function PasteWeekDialog({ open, days, onClose }: { open: boolean; days: Ymd[] } & Close) {
  return (
    <Modal open={open} onClose={onClose} title="한 주 식단 붙여넣기" wide>
      <PasteWeekForm days={days} onClose={onClose} />
    </Modal>
  );
}

function PasteWeekForm({ days, onClose }: { days: Ymd[] } & Close) {
  const [text, setText] = useState("");
  const toast = useToast();
  const save = (e: FormEvent) => {
    e.preventDefault();
    const lines = parseWeekPaste(text);
    if (!lines.length) {
      toast("붙여 넣은 내용이 없어요");
      return;
    }
    lines.forEach((foods, i) => setMenu(days[i], foods));
    onClose();
    toast(`${lines.length}일 치 식단을 넣었어요`);
  };
  return (
    <form className={styles.dialog} onSubmit={save}>
      <p className="app-small app-muted">
        월요일부터 금요일까지 한 줄에 하루씩, 음식은 쉼표로 구분해 붙여 넣으세요. 급식표를 복사해 그대로 붙여도 됩니다.
      </p>
      <TextArea
        className={styles.pasteArea}
        aria-label="한 주 식단"
        placeholder={"잡곡밥, 미역국, 제육볶음, 시금치나물, 배추김치\n쌀밥, 된장국, 생선구이, 콩나물무침, 깍두기, 사과\n..."}
        value={text}
        onChange={(e) => setText(e.target.value)}
        data-autofocus
      />
      <div className="app-modal__foot">
        <Button type="submit" variant="primary">
          {days.length ? dateS(days[0]) : ""} 주에 넣기
        </Button>
        <Button onClick={onClose}>닫기</Button>
      </div>
    </form>
  );
}

/** 음식 추가: 종류·1인분·열량·단백질·기준 저작 횟수. */
export function AddFoodDialog({ open, onClose }: { open: boolean } & Close) {
  return (
    <Modal open={open} onClose={onClose} title="음식 추가" wide>
      <AddFoodForm onClose={onClose} />
    </Modal>
  );
}

const GROUP_OPTIONS = GROUPS.map((g) => ({ value: g, label: g }));
const num = (v: string): number => Number(v) || 0;

function AddFoodForm({ onClose }: Close) {
  const [name, setName] = useState("");
  const [group, setGroup] = useState<FoodGroup>(GROUPS[0]);
  const [v, setV] = useState({ g: "80", kcal: "150", protein: "8", base: "24" });
  const toast = useToast();
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((cur) => ({ ...cur, [k]: e.target.value }));
  const save = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) {
      toast("이름을 넣어 주세요");
      return;
    }
    setCustomFood(n, { group, g: num(v.g), kcal: num(v.kcal), protein: num(v.protein), base: num(v.base), custom: true });
    onClose();
    toast(`${n} 을(를) 추가했어요`);
  };
  return (
    <form className={styles.dialog} onSubmit={save} noValidate>
      <div className="app-grid app-g2">
        <Field label="이름">
          <TextInput placeholder="예: 불고기" value={name} onChange={(e) => setName(e.target.value)} data-autofocus />
        </Field>
        <Field label="종류">
          <Select options={GROUP_OPTIONS} value={group} onChange={(e) => setGroup(e.target.value as FoodGroup)} />
        </Field>
        <Field label="1인분 (g)">
          <TextInput type="number" min={1} value={v.g} onChange={set("g")} />
        </Field>
        <Field label="열량 (kcal)">
          <TextInput type="number" min={0} value={v.kcal} onChange={set("kcal")} />
        </Field>
        <Field label="단백질 (g)">
          <TextInput type="number" min={0} value={v.protein} onChange={set("protein")} />
        </Field>
        <Field label="한 입 기준 저작 횟수">
          <TextInput type="number" min={0} value={v.base} onChange={set("base")} />
        </Field>
      </div>
      <div className="app-modal__foot">
        <Button type="submit" variant="primary">
          추가
        </Button>
        <Button onClick={onClose}>닫기</Button>
      </div>
    </form>
  );
}
