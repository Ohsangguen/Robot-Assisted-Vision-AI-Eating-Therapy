"use client";

import { clients, keys, label, namesVisible, setNamesVisible, storedMenus, storedSessions, today } from "@/lib/mealo/data";
import { useMealo, useReal } from "@/lib/mealo/store";
import type { KeyTable, Ymd } from "@/lib/mealo/types";
import { PageShell } from "../PageHeader";
import { SkeletonStill } from "../skeleton";
import { Card, Skeleton, Switch, type SelectOption } from "../ui";
import { DeviceCard, ExportCard, ImportCard, KeyTableCard } from "./DataParts";
import styles from "./DataScreen.module.css";

type DataState = { today: Ymd; names: boolean; keys: KeyTable; who: SelectOption[]; mine: number; menuDays: number };

const readData = (): DataState => ({
  today: today(),
  names: namesVisible(),
  keys: keys(),
  who: clients().map((c) => ({ value: c.id, label: label(c.id) })),
  mine: storedSessions().length,
  menuDays: Object.keys(storedMenus()).length,
});

/** 데이터 보관: 보관 방식 3가지, 이름 보이기, 내보내기, 측정 앱 기록 가져오기, 식별 키, 이 기기 데이터 지우기. */
export function DataScreen() {
  const data = useMealo(readData);
  return (
    <PageShell title="데이터 보관" sub="무엇을, 어떻게 보관하는지">
      {data ? (
        <DataBody {...data} />
      ) : (
        <div className="app-stack">
          <Skeleton height={360} />
          <Skeleton height={220} />
        </div>
      )}
    </PageShell>
  );
}

function DataBody({ today: now, names, keys: keyTable, who, mine, menuDays }: DataState) {
  const example = `{ "clientId": "M-0001",\n  "date": "${now}",\n  "bites": [ { "food": "쌀밥",\n      "chews": 14, "target": 18 } ] }`;
  const real = useReal(); // 앱 서버: 실제로 무엇이 이 컴퓨터에 남는지 그대로 적는다
  return (
    <>
      <div className="app-grid app-g3">
        <Card title={real ? "① 영상 대신 움직임의 좌표를 남겨요" : "① 영상은 남기지 않아요"}>
          <p className={styles.text}>
            {real ? (
              <>
                끼니마다 남는 것은 얼굴 메시 478점, 상체 관절, 손의 <b>좌표</b>와 저작 횟수 같은 숫자입니다. 기록 화면에서 이 좌표로 움직임을 다시 볼 수 있습니다. 식사 영상은 측정을 시작할 때
                &apos;식사 영상 녹화&apos;를 켠 끼니만 이 컴퓨터에 보관됩니다. 좌표에도 얼굴의 윤곽은 남으므로 이름과 따로 보관합니다.
              </>
            ) : (
              <>
                카메라 영상은 그 자리에서 숫자로 바뀌고 저장되지 않습니다. 남는 것은 얼굴 윤곽과 상체 관절의 <b>좌표(스켈레톤)</b>와 저작 횟수 같은 숫자뿐입니다.
              </>
            )}
          </p>
          <div className={styles.stage}>
            <SkeletonStill className={styles.figure} />
          </div>
          <p className={`app-small app-muted ${styles.caption}`}>{real ? "보관되는 모습의 예시" : "보관되는 모습의 예시(가상)"}</p>
        </Card>
        <Card title="② 기록에는 번호만 있어요">
          <p className={styles.text}>
            식사 기록에는 이름이 없고 <b>식별 번호</b>(예: M-0001)만 붙습니다. 기록 파일만 보아서는 누구의 것인지 알 수 없습니다.
          </p>
          <pre className={styles.code}>{example}</pre>
        </Card>
        <Card title="③ 번호 ↔ 이름 표는 따로">
          <p className={styles.text}>
            누가 어떤 번호인지 적힌 <b>키</b>는 기록과 다른 곳에 따로 보관하고, 권한이 있는 사람만 엽니다.
          </p>
          <div className={styles.switch}>
            <Switch checked={names} onChange={setNamesVisible} label="화면에 이름 보이기" />
          </div>
          <p className={`app-small app-muted ${styles.caption}`}>끄면 모든 화면이 번호로만 보입니다(다른 사람과 화면을 같이 볼 때).</p>
        </Card>
      </div>
      <div className="app-grid app-g2 app-mt">
        <ExportCard />
        <ImportCard who={who} today={now} />
      </div>
      <KeyTableCard keys={keyTable} names={names} />
      <DeviceCard mine={mine} menuDays={menuDays} />
    </>
  );
}
