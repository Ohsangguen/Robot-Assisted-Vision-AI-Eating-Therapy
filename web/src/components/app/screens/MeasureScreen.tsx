"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LiveScreens } from "@/app/contact/LiveScreens";
import { addSession, age, clients, days, foodInfo, importBitesCsv, label, menu, setMenu, summary, today } from "@/lib/mealo/data";
import { EATEN_LEVELS } from "@/lib/mealo/derive";
import { dateK } from "@/lib/mealo/format";
import { useMealo } from "@/lib/mealo/store";
import type { Client, Session, Ymd } from "@/lib/mealo/types";
import { PageShell } from "../PageHeader";
import { canUseCamera, usePhoneCamera } from "../usePhoneCamera";
import { ClientDialog } from "./ClientDialog";
import { Button, ButtonLink, Card, Chip, EmptyState, Field, Note, Select, Skeleton, Stat, Switch, TextInput, useToast } from "../ui";

type Info = {
  enabled: boolean;
  running: boolean;
  base: string;
  sources: string[];
};
type Phase = "warming" | "ready" | "loading" | "running" | "ended";
type Status = { phase: Phase; fps: number; log: string; elapsed: number; paused?: boolean };
/** One served food in the confirm step: grams served and eaten (typed, or set from a level). */
type EatRow = { food: string; served: number; eaten: number; bites: number };
type Data = {
  date: Ymd;
  foods: string[];
  people: { client: Client; name: string }[];
};

const read = (): Data => {
  const date = today();
  return {
    date,
    foods: menu(date),
    people: clients().map((client) => ({ client, name: label(client.id) })),
  };
};
const post = (body: object) => fetch("/api/analysis", { method: "POST", body: JSON.stringify(body) });
const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
const CUSTOM = "custom";
const LEVEL_OPTIONS = [...EATEN_LEVELS.map((l) => ({ value: String(l.value), label: l.label })), { value: CUSTOM, label: "직접 입력" }];

const NOT_FOOD = ["빈 숟가락", "빈 입"];

/** The foods to confirm: what the app saw being eaten (its own food names), then the menu foods it never saw. */
function eatRows(s: Session, foods: string[]): EatRow[] {
  // "빈 숟가락" and "빈 입" are the app's own labels for a bite with no food: nothing was served or eaten under them
  const seen: EatRow[] = s.items.filter((i) => !NOT_FOOD.includes(i.food)).map((i) => ({
    food: i.food,
    served: i.served,
    eaten: i.eaten,
    bites: s.bites.filter((b) => b.food === i.food).length,
  }));
  const same = (a: string, b: string) => a.includes(b) || b.includes(a);
  const rest = foods.filter((f) => !seen.some((r) => same(r.food, f))).map((f) => ({ food: f, served: foodInfo(f).g, eaten: 0, bites: 0 }));
  return [...seen, ...rest];
}

/** 식사 측정: 측정 앱 준비 → 이용자 · 식단 · 입력 → 측정(실시간 화면) → 끝나면 기록 저장과 리포트. */
export function MeasureScreen() {
  const data = useMealo(read);
  return (
    <PageShell title="식사 측정" sub={data ? `${dateK(data.date)} 점심` : undefined} back="/app">
      {data ? <Measure {...data} /> : <Skeleton height={420} />}
    </PageShell>
  );
}

const never = (): (() => void) => () => {};
const isHandheld = (): boolean => window.matchMedia("(pointer: coarse)").matches;

function Measure({ date, foods, people }: Data) {
  const toast = useToast();
  const [info, setInfo] = useState<Info | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [warmed, setWarmed] = useState(false);
  const [begun, setBegun] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clientId, setClientId] = useState("");
  const [picked, setSource] = useState<string | null>(null);
  const [menuText, setMenuText] = useState<string | null>(null);
  const [done, setDone] = useState<Session | null>(null);
  const [kept, setKept] = useState<{ folder: string; video: boolean } | null>(null);
  const [video, setVideo] = useState(true);
  const [pending, setPending] = useState<{
    session: Session;
    rows: EatRow[];
  } | null>(null);
  const finishing = useRef(false);
  const [adding, setAdding] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{
    url: string;
    state: "reading" | "done" | "failed";
    found: string[];
    unsure: string[];
  } | null>(null);
  const finishRef = useRef<() => Promise<void>>(async () => undefined);
  // "phone": this device's own camera is sent to the measurement app (the phone on the stand films the eater and shows the character)
  const canPhone = useSyncExternalStore(never, canUseCamera, () => false);
  const handheld = useSyncExternalStore(never, isHandheld, () => false);
  const source = picked ?? (canPhone && handheld ? "phone" : "camera");
  const phone = usePhoneCamera(source === "phone" && warmed && !done && !pending, info?.base ?? "");
  const preview = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (preview.current) preview.current.srcObject = phone.stream;
  }, [phone.stream, begun, warmed]);
  const camRestarts = phone.restarts;
  useEffect(() => {
    if (camRestarts > 0) toast("폰 카메라가 멈춰서 다시 켰어요. 측정 중에는 제어 센터를 열지 말아 주세요.");
  }, [camRestarts, toast]);
  const sideways =
    source === "phone" && phone.state === "on" && phone.portrait
      ? "폰 화면이 세로로 잡혀 있어요. 세로 방향 잠금을 끄고 폰을 가로로 돌려 주세요 (얼굴이 옆으로 누우면 분석이 느려지고 로봇팔이 잘못 따라가요)."
      : null;

  useEffect(() => {
    fetch("/api/analysis")
      .then((r) => r.json())
      .then((d: Info) => {
        setInfo(d);
        if (d.running) setWarmed(true);
      })
      .catch(() => setInfo({ enabled: false, running: false, base: "", sources: [] }));
  }, []);

  useEffect(() => {
    if (!warmed || !info) return;
    const id = window.setInterval(() => {
      fetch(`${info.base}/status`)
        .then((r) => r.json())
        .then((d: Status) => {
          setStatus(d);
          if (d.phase === "ended") void finishRef.current(); // the app ends the meal by itself after a long pause: save then too
        })
        .catch(() => undefined);
    }, 700);
    return () => window.clearInterval(id);
  }, [warmed, info]);

  const warm = async () => {
    setDone(null);
    setKept(null);
    setPending(null);
    setStatus(null);
    setBegun(false);
    await post({ action: "warm" });
    setWarmed(true);
  };

  const person = people.find((p) => p.client.id === clientId);
  const phase = status?.phase;
  // a session that was already measuring when this page opened belongs to no one here: it can only be stopped
  const foreign = warmed && !begun && (phase === "loading" || phase === "running");

  const begin = async () => {
    if (!person) return;
    const r = await post({
      action: "begin",
      source: source === "camera" ? undefined : source,
      age: age(person.client),
      sex: person.client.sex === "남" ? "M" : "F",
      menu: foods,
      date,
      video,
    });
    if (!r.ok) return toast("측정 앱이 아직 준비되지 않았어요");
    setBegun(true);
  };

  const paused = status?.paused === true;
  const [pausing, setPausing] = useState(false);
  /** People changing seats: the analysis gets no pictures and the arm goes back to its start pose. The same session goes on. */
  const togglePause = async () => {
    setPausing(true);
    const want = !paused;
    const r = (await post({ action: want ? "pause" : "resume" })
      .then((x) => x.json())
      .catch(() => null)) as { ok?: boolean } | null;
    setPausing(false);
    if (!r?.ok) return toast(want ? "지금은 멈출 수 없어요. 측정이 진행 중일 때 눌러 주세요." : "다시 시작하지 못했어요");
    setStatus((s) => (s ? { ...s, paused: want } : s));
    toast(want ? "잠깐 멈췄어요. 분석이 멈추고 로봇팔은 정면으로 돌아가요." : "다시 측정해요");
  };

  /** Stop the app, wait for it to close its files, and save the meal it measured. */
  const finish = useCallback(async () => {
    if (finishing.current) return;
    finishing.current = true;
    setSaving(true);
    await post({ action: "stop" }).catch(() => undefined);
    let csv: string | null = null;
    // the app closes its logs and the recording before it exits: seconds on a free PC, a minute or two on a busy one
    for (let i = 0; i < 300 && csv === null; i++) {
      await sleep(500);
      const r = (await fetch("/api/analysis?result=1")
        .then((x) => x.json())
        .catch(() => null)) as { running: boolean; csv: string | null } | null;
      if (r && !r.running) {
        csv = r.csv ?? "";
        break;
      }
    }
    setWarmed(false);
    setStatus(null);
    setSaving(false);
    finishing.current = false;
    if (!begun || !clientId) return;
    setBegun(false);
    try {
      const s = importBitesCsv(csv ?? "", clientId, date);
      if (!s.bites.length) {
        void post({ action: "discard" });
        return toast("기록된 한 입이 없어서 저장하지 않았어요");
      }
      setPending({ session: s, rows: eatRows(s, foods) });
    } catch {
      void post({ action: "discard" });
      toast("측정 기록을 읽지 못했어요");
    }
  }, [begun, clientId, date, foods, toast]);

  const setRow = (i: number, patch: Partial<EatRow>) =>
    setPending((p) =>
      p
        ? {
            ...p,
            rows: p.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)),
          }
        : p,
    );
  const save = async () => {
    if (!pending) return;
    const items = pending.rows
      .filter((r) => r.served > 0)
      .map((r) => ({
        food: r.food,
        served: Math.round(r.served),
        eaten: Math.round(Math.min(r.served, Math.max(0, r.eaten))),
      }));
    const measured: Session = { ...pending.session, items };
    const r = (await post({
      action: "keep",
      clientId: measured.clientId,
      date: measured.date,
      record: measured,
    })
      .then((x) => x.json())
      .catch(() => null)) as { folder?: string; video?: boolean } | null;
    // the record remembers where its original files were kept on the server PC
    const s: Session = r?.folder ? { ...measured, folder: r.folder } : measured;
    addSession(s);
    setKept(r?.folder ? { folder: r.folder, video: r.video === true } : null);
    setPending(null);
    setDone(s);
    toast(r?.folder ? "식사 기록과 원본 파일을 저장했어요" : "식사 기록을 저장했어요 (원본 파일은 보관하지 못했어요)");
  };
  const discard = () => {
    void post({ action: "discard" });
    setPending(null);
    toast("저장하지 않았어요");
  };

  useEffect(() => {
    finishRef.current = finish;
  });

  /** A photo of the table or lunch box: the dishes found on it fill the menu field, for the caregiver to correct. */
  const readPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (photo) URL.revokeObjectURL(photo.url);
    const url = URL.createObjectURL(file);
    setPhoto({ url, state: "reading", found: [], unsure: [] });
    const body = new FormData();
    body.append("photo", file);
    // the facility's own dish names (today's menu and the menu table) are the candidates the photo is read against
    body.append("labels", JSON.stringify([...new Set([...foods, ...days().flatMap((d) => menu(d))])]));
    const r = (await fetch("/api/analysis/photo", { method: "POST", body })
      .then((x) => x.json())
      .catch(() => null)) as {
      ok?: boolean;
      foods?: { name: string; sure?: boolean }[];
    } | null;
    const all = r?.ok ? (r.foods ?? []) : [];
    const found = [...new Set(all.filter((f) => f.sure !== false).map((f) => f.name))];
    const unsure = [...new Set(all.filter((f) => f.sure === false).map((f) => f.name))].filter((n) => !found.includes(n));
    setPhoto({ url, state: r?.ok ? "done" : "failed", found, unsure });
    if (found.length) setMenuText(found.join(", "));
    else if (menuText === null) setMenuText(foods.join(", "));
  };

  /** A dish the photo was not sure of: added to the menu field only when the caregiver says it is there. */
  const addUnsure = (name: string) => {
    setMenuText((t) =>
      [
        ...(t ?? "")
          .split(/[,\n]/)
          .map((f) => f.trim())
          .filter(Boolean),
        name,
      ].join(", "),
    );
    setPhoto((p) => (p ? { ...p, unsure: p.unsure.filter((n) => n !== name) } : p));
  };

  const saveMenu = () => {
    const list = (menuText ?? "")
      .split(/[,\n]/)
      .map((f) => f.trim())
      .filter(Boolean);
    if (!list.length) return toast("음식을 하나 이상 적어 주세요");
    setMenu(date, list);
    setMenuText(null);
    toast("오늘 식단을 저장했어요");
  };

  if (!info) return <Skeleton height={420} />;
  if (!info.enabled)
    return (
      <Card>
        <EmptyState action={<ButtonLink href="/app">오늘 화면으로 돌아가기</ButtonLink>}>
          식사 측정은 측정 앱이 설치된 컴퓨터에서 이 웹을 열었을 때만 쓸 수 있어요. 여기서는 오늘 화면의 가상 재생과 직접 세기를 쓸 수 있습니다.
        </EmptyState>
      </Card>
    );

  if (pending) {
    const { session, rows } = pending;
    return (
      <Card title="이 식사를 저장할까요?" hint={`${label(session.clientId)} 님 · 한 입 ${session.bites.length}번 · ${Math.max(1, Math.round(session.durationS / 60))}분`}>
        <p className="app-muted">
          저장하면 기록과 리포트에 들어가고, 측정 앱이 남긴 원본 파일
          {video ? "과 식사 영상" : ""}도 이 컴퓨터에 보관됩니다. 저장하지 않으면 모두 지웁니다. 먹은 양은 한 입 수로 어림한 값이니 식판을 보고 고쳐 주세요.
        </p>
        <div className="app-table-wrap app-mt">
          <table className="app-table">
            <thead>
              <tr>
                <th scope="col">음식</th>
                <th scope="col">한 입 수</th>
                <th scope="col">차린 양 (g)</th>
                <th scope="col">먹은 정도</th>
                <th scope="col">먹은 양 (g)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const level = EATEN_LEVELS.find((l) => r.served > 0 && Math.round(r.served * l.value) === Math.round(r.eaten));
                return (
                  <tr key={r.food}>
                    <th scope="row">{r.food}</th>
                    <td>{r.bites ? `${r.bites}입` : "–"}</td>
                    <td>
                      <TextInput
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label={`${r.food} 차린 양`}
                        value={r.served}
                        onChange={(e) =>
                          setRow(i, {
                            served: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                      />
                    </td>
                    <td>
                      <Select
                        aria-label={`${r.food} 먹은 정도`}
                        options={LEVEL_OPTIONS}
                        value={level ? String(level.value) : CUSTOM}
                        onChange={(e) => {
                          if (e.target.value !== CUSTOM)
                            setRow(i, {
                              eaten: Math.round(r.served * Number(e.target.value)),
                            });
                        }}
                      />
                    </td>
                    <td>
                      <TextInput
                        type="number"
                        min={0}
                        max={r.served}
                        inputMode="numeric"
                        aria-label={`${r.food} 먹은 양`}
                        value={r.eaten}
                        onChange={(e) =>
                          setRow(i, {
                            eaten: Math.max(0, Math.min(r.served, Number(e.target.value) || 0)),
                          })
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="app-row app-mt">
          <Button variant="primary" size="big" className="app-grow" onClick={save}>
            저장
          </Button>
          <Button size="big" onClick={discard}>
            저장하지 않기
          </Button>
        </div>
      </Card>
    );
  }

  if (done) {
    const sum = summary(done);
    return (
      <div className="app-stack">
        <Card title={`${label(done.clientId)} 님 식사 기록을 저장했어요`} hint={`${dateK(done.date)} · 측정 앱`}>
          <div className="app-grid app-g3">
            <Stat bare label="한 입 수" value={sum.bites} />
            <Stat bare label="씹은 정도" value={`${Math.round(sum.reach * 100)}%`} />
            <Stat bare label="식사 시간" value={sum.minutes.toFixed(1)} unit="분" />
          </div>
          <div className="app-row app-mt">
            <ButtonLink href={`/app/report/${done.clientId}`} variant="primary" size="big" className="app-grow">
              리포트 보기
            </ButtonLink>
            <ButtonLink href={`/app/records/${done.id}`} size="big">
              이 식사 기록 보기
            </ButtonLink>
            <Button size="big" onClick={warm}>
              다음 분 측정 준비
            </Button>
          </div>
        </Card>
        {kept ? (
          <Note tone="info">
            측정 기록 원본{kept.video ? "과 식사 영상" : ""}을 이 컴퓨터에 보관했어요: {kept.folder}
          </Note>
        ) : null}
        <Note tone="info">리포트는 이 기록을 포함해 최근 기록으로 바로 다시 계산됩니다. 왼쪽 메뉴의 기록 · 리포트에서 언제든 다시 볼 수 있어요.</Note>
      </div>
    );
  }

  if (begun || foreign) {
    return (
      <div className="app-stack">
        {sideways ? <Note>{sideways}</Note> : null}
        {paused ? (
          <Note>잠깐 멈춤 중이에요. 분석과 로봇팔이 멈춰 있어요. 다음 분이 자리에 앉으면 &lsquo;다시 시작&rsquo;을 눌러 주세요.</Note>
        ) : null}
        {phase === "running" ? (
          <LiveScreens base={info.base} first={source === "phone" ? 3 : 1}>
            <Button size="big" onClick={togglePause} disabled={saving || pausing}>
              {paused ? "다시 시작" : "잠깐 멈춤"}
            </Button>
            <Button size="big" variant="primary" onClick={finish} disabled={saving}>
              {saving ? "측정을 끝내는 중…" : begun ? "식사 끝내기" : "측정 끝내기"}
            </Button>
          </LiveScreens>
        ) : (
          <Card title={saving ? "측정을 끝내는 중" : "측정을 시작하는 중"}>
            <p className="app-muted">{status?.log ?? "카메라와 모델을 여는 중이에요."}</p>
            <div className="app-row app-mt">
              <Button onClick={finish} disabled={saving}>
                그만두기
              </Button>
            </div>
          </Card>
        )}
        {foreign ? (
          <Note>이 화면을 열기 전에 시작된 측정이에요. 누구의 식사인지 알 수 없어 기록으로는 저장하지 않습니다.</Note>
        ) : person ? (
          <p className="app-small app-muted">
            {person.name} 님 · {foods.join(", ")}
          </p>
        ) : null}
      </div>
    );
  }

  const ready = warmed && phase === "ready";
  return (
    <div className="app-stack">
      <Card
        title="1. 측정 준비"
        action={
          ready ? <Chip tone="good">준비됨</Chip> : warmed ? <Chip tone="info">모델을 불러오는 중 · {Math.round(status?.elapsed ?? 0)}초</Chip> : <Chip>꺼져 있음</Chip>
        }
      >
        <p className="app-muted">먼저 측정 앱을 켜 둡니다. 모델을 불러오는 동안 아래에서 이용자와 식단을 정하면 됩니다.</p>
        <div className="app-row app-mt">
          {warmed ? (
            <Button onClick={finish} disabled={saving}>
              준비 끄기
            </Button>
          ) : (
            <Button variant="primary" size="big" onClick={warm}>
              측정 준비 시작
            </Button>
          )}
        </div>
      </Card>

      <ClientDialog open={adding} onClose={() => setAdding(false)} />
      <Card
        title="2. 이용자"
        action={
          <Button size="sm" onClick={() => setAdding(true)}>
            이용자 등록
          </Button>
        }
      >
        {people.length ? null : <p className="app-muted">아직 등록한 이용자가 없어요. 식사할 분을 먼저 등록해 주세요.</p>}
        <Field label="누구의 식사인가요?">
          <Select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            options={[
              { value: "", label: "이용자를 골라 주세요" },
              ...people.map((p) => ({
                value: p.client.id,
                label: `${p.name} · ${age(p.client)}세 ${p.client.sex} · ${p.client.texture}`,
              })),
            ]}
          />
        </Field>
      </Card>

      <Card
        title="3. 오늘 식단"
        hint={dateK(date)}
        action={
          <div className="app-row">
            <Button size="sm" onClick={() => photoInput.current?.click()} disabled={photo?.state === "reading"}>
              식탁 사진으로 채우기
            </Button>
            {foods.length && menuText === null ? (
              <Button size="sm" onClick={() => setMenuText(foods.join(", "))}>
                고치기
              </Button>
            ) : null}
          </div>
        }
      >
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => {
            void readPhoto(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {photo ? (
          <div className="app-row" style={{ alignItems: "flex-start", marginBottom: 12 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt="방금 찍은 식탁 사진" style={{ width: 160, borderRadius: 8 }} />
            <div className="app-grow">
              <p className="app-small app-muted">
                {photo.state === "reading"
                  ? "사진에서 음식을 찾는 중이에요. 처음에는 20초쯤 걸릴 수 있어요."
                  : photo.state === "failed"
                    ? "사진을 읽지 못했어요. 음식 이름을 직접 적어 주세요."
                    : photo.found.length
                      ? `사진에서 찾은 음식 ${photo.found.length}가지를 아래에 넣었어요. 사진만으로는 틀릴 수 있으니 식판과 견주어 고친 뒤 저장해 주세요.`
                      : photo.unsure.length
                        ? "확실하게 읽힌 음식이 없어요. 아래에서 맞는 것을 고르거나 직접 적어 주세요."
                        : "사진에서 음식을 찾지 못했어요. 음식 이름을 직접 적어 주세요."}
              </p>
              {photo.state === "done" && photo.unsure.length ? (
                <>
                  <p className="app-small app-muted" style={{ marginTop: 8 }}>
                    확실하지 않은 음식이에요. 식판에 있으면 눌러서 넣어 주세요.
                  </p>
                  <div className="app-row" style={{ marginTop: 4 }}>
                    {photo.unsure.map((n) => (
                      <Button key={n} size="sm" onClick={() => addUnsure(n)}>
                        + {n}
                      </Button>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        ) : null}
        {foods.length && menuText === null ? (
          <div className="app-row">
            {foods.map((f) => (
              <Chip key={f} tone="primary">
                {f}
              </Chip>
            ))}
          </div>
        ) : (
          <>
            {foods.length ? null : <p className="app-muted">오늘 올려 둔 식단이 없어요. 차린 음식을 적어 주세요.</p>}
            <Field label="음식 이름 (쉼표로 나눠 적기)">
              <TextInput value={menuText ?? ""} onChange={(e) => setMenuText(e.target.value)} placeholder="잡곡밥, 미역국, 제육볶음, 배추김치" />
            </Field>
            <div className="app-row app-mt">
              <Button variant="primary" onClick={saveMenu}>
                식단 저장
              </Button>
              {foods.length ? <Button onClick={() => setMenuText(null)}>취소</Button> : null}
            </div>
          </>
        )}
      </Card>

      <Card title="4. 입력과 시작">
        <Field label="입력">
          <Select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            options={[
              ...(canPhone ? [{ value: "phone", label: "이 기기의 카메라 (폰을 거치대에 세워서)" }] : []),
              { value: "camera", label: "서버 컴퓨터의 카메라" },
              ...info.sources.map((n) => ({
                value: n,
                label: `시험 영상 · ${n}`,
              })),
            ]}
          />
        </Field>
        {source === "phone" ? (
          <div className="app-row app-mt" style={{ alignItems: "flex-start" }}>
            <video ref={preview} muted playsInline autoPlay style={{ width: 200, borderRadius: 8, background: "#000", transform: "scaleX(-1)" }} />
            <p className="app-small app-muted app-grow">
              {!warmed
                ? "1번에서 측정 준비를 시작하면 카메라가 켜져요."
                : phone.state === "asking"
                  ? "카메라를 써도 되는지 묻는 창에서 허용을 눌러 주세요."
                  : phone.state === "denied"
                    ? "카메라를 열지 못했어요. 브라우저 설정에서 카메라를 허용한 뒤 다시 열어 주세요."
                    : phone.state === "unavailable"
                      ? "이 주소에서는 카메라를 쓸 수 없어요. https 주소로 열어 주세요."
                      : `얼굴과 식판이 함께 보이게 폰을 가로로 세워 주세요. 보내는 중: 초당 ${phone.sent}장`}
            </p>
          </div>
        ) : null}
        {sideways ? (
          <div className="app-mt">
            <Note>{sideways}</Note>
          </div>
        ) : null}
        <div className="app-row app-mt">
          <Switch checked={video} onChange={setVideo} label="식사 영상 녹화 (저장할 때만 이 컴퓨터에 보관)" />
        </div>
        <div className="app-row app-mt">
          <Button variant="primary" size="big" className="app-grow" onClick={begin} disabled={!ready || !person || !foods.length || menuText !== null}>
            식사 측정 시작
          </Button>
        </div>
        <p className="app-small app-muted app-mt">
          {!warmed
            ? "먼저 1번에서 측정 준비를 시작해 주세요."
            : !ready
              ? "모델을 불러오고 있어요. 준비되면 시작할 수 있습니다."
              : !person
                ? "이용자를 골라 주세요."
                : !foods.length || menuText !== null
                  ? "오늘 식단을 저장해 주세요."
                  : "영상은 이 컴퓨터 안에서만 처리되고 밖으로 나가지 않습니다."}
        </p>
      </Card>
    </div>
  );
}
