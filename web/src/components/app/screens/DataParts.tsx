"use client";

import { useRouter } from "next/navigation";
import { useState, type ChangeEvent } from "react";
import { addSession, downloadKeys, downloadRecords, importBitesCsv, reset } from "@/lib/mealo/data";
import type { KeyTable, Ymd } from "@/lib/mealo/types";
import { Button, Card, Field, Modal, Note, Select, TextInput, useToast, type SelectOption } from "../ui";
import styles from "./DataScreen.module.css";

export function ExportCard() {
  return (
    <Card title="내보내기">
      <div className="app-stack app-stack--tight">
        <div className="app-row">
          <Button onClick={downloadRecords}>측정 기록 내려받기</Button>
          <span className="app-small app-muted">이름 없음 · 연구·분석용</span>
        </div>
        <div className="app-row">
          <Button onClick={downloadKeys}>식별 키 내려받기</Button>
          <span className="app-small app-muted">번호 ↔ 이름 · 따로 보관</span>
        </div>
        <Note>두 파일을 같은 곳에 두면 누구의 기록인지 다시 알 수 있게 됩니다. 반드시 따로 보관하세요.</Note>
      </div>
    </Card>
  );
}

/** 측정 앱의 `…_bites.csv` 를 이용자·날짜를 골라 넣는다. 넣으면 그 기록 화면으로 간다. */
export function ImportCard({ who, today }: { who: SelectOption[]; today: Ymd }) {
  const [clientId, setClientId] = useState(who[0]?.value ?? "");
  const [date, setDate] = useState<Ymd>(today);
  const router = useRouter();
  const toast = useToast();
  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      input.value = "";
      try {
        const s = importBitesCsv(String(reader.result), clientId, date);
        addSession(s);
        toast(`${s.bites.length}입을 가져왔어요`);
        router.push(`/app/records/${s.id}`);
      } catch (err) {
        toast(err instanceof Error ? err.message : "파일을 읽지 못했어요");
      }
    };
    reader.onerror = () => toast("파일을 읽지 못했어요");
    reader.readAsText(file, "utf-8");
  };
  return (
    <Card title="측정 앱 기록 가져오기">
      <p className={`app-small app-muted ${styles.text}`}>
        카메라 측정 앱이 만든 <span className="app-num">…_bites.csv</span> 파일을 이용자와 날짜를 골라 넣습니다.
      </p>
      <div className={`app-grid app-g2 ${styles.gap}`}>
        <Field label="이용자">
          <Select options={who} value={clientId} onChange={(e) => setClientId(e.target.value)} />
        </Field>
        <Field label="날짜">
          <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
      <div className={styles.gap}>
        <TextInput type="file" accept=".csv,text/csv" aria-label="측정 앱 기록 파일(_bites.csv)" className={styles.file} onChange={onFile} />
      </div>
    </Card>
  );
}

export function KeyTableCard({ keys, names }: { keys: KeyTable; names: boolean }) {
  return (
    <Card flush title="식별 키" hint="이 표는 측정 기록과 다른 저장 칸에 있습니다" className="app-mt">
      <div className="app-table-wrap">
        <table className="app-table">
          <thead>
            <tr>
              <th>식별 번호</th>
              <th>이름</th>
              <th>반</th>
              <th>보호자</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(keys).map(([id, k]) => (
              <tr key={id}>
                <td className="app-num app-strong">{id}</td>
                <td>{names ? k.name : "●●●"}</td>
                <td>{names ? k.room || "" : "●●"}</td>
                <td>{names ? k.guardian || "" : "●●●"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function DeviceCard({ mine, menuDays }: { mine: number; menuDays: number }) {
  const [asking, setAsking] = useState(false);
  const toast = useToast();
  const wipe = () => {
    setAsking(false);
    reset();
    toast("지웠어요");
  };
  return (
    <Card title="이 기기에 저장된 것" className="app-mt">
      <p className={styles.text}>
        이 브라우저에서 새로 만든 기록 <b className="app-num">{mine}</b>건, 고친 식단 <b className="app-num">{menuDays}</b>일. 나머지는 예시로 만든 가상 데이터입니다.
      </p>
      <div className={styles.gap}>
        <Button variant="warn" onClick={() => setAsking(true)}>
          이 기기에서 만든 것 모두 지우기
        </Button>
      </div>
      <p className={`app-small app-muted ${styles.gap}`}>
        이 화면은 설계안입니다. 실제 운영 전에 개인정보 보호법상 처리 방식(가명처리, 동의, 보관 기간, 파기)을 기관과 IRB에서 확인해야 합니다.
      </p>
      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title="모두 지울까요?"
        footer={
          <>
            <Button variant="warn" onClick={wipe}>
              모두 지우기
            </Button>
            <Button onClick={() => setAsking(false)} data-autofocus>
              그만두기
            </Button>
          </>
        }
      >
        <p className={styles.confirm}>이 기기에서 만든 기록·식단·메모를 모두 지울까요? 되돌릴 수 없어요.</p>
      </Modal>
    </Card>
  );
}
