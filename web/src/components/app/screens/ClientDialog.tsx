"use client";

import { useState, type FormEvent } from "react";
import { client, keys, nextClientId, removeClient, saveClient } from "@/lib/mealo/data";
import type { Client, ClientId } from "@/lib/mealo/types";
import { Button, Field, Modal, Select, TextInput, useToast } from "../ui";

type Props = { open: boolean; id?: ClientId; onClose: () => void; onRemoved?: () => void };

/** 이용자 등록·고치기(실제 모드). `id` 가 없으면 새 번호로 등록한다. */
export function ClientDialog({ open, id, onClose, onRemoved }: Props) {
  return (
    <Modal open={open} onClose={onClose} title={id ? "이용자 정보 고치기" : "이용자 등록"}>
      {open ? <ClientForm id={id} onClose={onClose} onRemoved={onRemoved} /> : null}
    </Modal>
  );
}

function ClientForm({ id, onClose, onRemoved }: Omit<Props, "open">) {
  const toast = useToast();
  const [old] = useState(() => (id ? client(id) : undefined));
  const [key] = useState(() => (id ? keys()[id] : undefined));
  const [name, setName] = useState(key?.name ?? "");
  const [birthYear, setBirthYear] = useState(old ? String(old.birthYear) : "");
  const [sex, setSex] = useState<Client["sex"]>(old?.sex ?? "남");
  const [texture, setTexture] = useState<Client["texture"]>(old?.texture ?? "일반식");
  const [room, setRoom] = useState(key?.room ?? "");
  const [guardian, setGuardian] = useState(key?.guardian ?? "");
  const [asking, setAsking] = useState(false);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const year = Number(birthYear);
    if (!name.trim()) return toast("이름을 적어 주세요");
    if (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear()) return toast("태어난 해를 네 자리로 적어 주세요");
    const cid = id ?? nextClientId();
    saveClient({ id: cid, birthYear: year, sex, texture }, { name: name.trim(), ...(room.trim() ? { room: room.trim() } : {}), ...(guardian.trim() ? { guardian: guardian.trim() } : {}) });
    onClose();
    toast(id ? "이용자 정보를 고쳤어요" : `${name.trim()} 님을 ${cid} 번호로 등록했어요`);
  };

  return (
    <form onSubmit={save} style={{ display: "grid", gap: 12 }}>
      <Field label="이름">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} data-autofocus />
      </Field>
      <div className="app-row" style={{ alignItems: "flex-end" }}>
        <Field label="태어난 해" className="app-grow">
          <TextInput value={birthYear} onChange={(e) => setBirthYear(e.target.value)} inputMode="numeric" maxLength={4} placeholder="2009" />
        </Field>
        <Field label="성별" className="app-grow">
          <Select value={sex} onChange={(e) => setSex(e.target.value as Client["sex"])} options={[{ value: "남", label: "남" }, { value: "여", label: "여" }]} />
        </Field>
      </div>
      <Field label="식사 형태">
        <Select
          value={texture}
          onChange={(e) => setTexture(e.target.value as Client["texture"])}
          options={[{ value: "일반식", label: "일반식" }, { value: "잘게 썬 식", label: "잘게 썬 식" }]}
        />
      </Field>
      <Field label="반 (없으면 비워 두기)">
        <TextInput value={room} onChange={(e) => setRoom(e.target.value)} />
      </Field>
      <Field label="보호자 (없으면 비워 두기)">
        <TextInput value={guardian} onChange={(e) => setGuardian(e.target.value)} />
      </Field>
      <p className="app-small app-muted">측정 기록에는 번호만 들어가고, 이름·반·보호자는 따로 보관됩니다.</p>
      <div className="app-modal__foot">
        <Button type="submit" variant="primary">
          {id ? "저장" : "등록"}
        </Button>
        <Button onClick={onClose}>닫기</Button>
        {id && !asking ? <Button onClick={() => setAsking(true)}>이용자 지우기</Button> : null}
      </div>
      {id && asking ? (
        <div className="app-row">
          <p className="app-small app-grow">이 이용자와 이름을 지울까요? 식사 기록은 번호만 가진 채 남습니다.</p>
          <Button
            onClick={() => {
              removeClient(id);
              onClose();
              onRemoved?.();
              toast("이용자를 지웠어요");
            }}
          >
            지우기
          </Button>
          <Button onClick={() => setAsking(false)}>취소</Button>
        </div>
      ) : null}
    </form>
  );
}
