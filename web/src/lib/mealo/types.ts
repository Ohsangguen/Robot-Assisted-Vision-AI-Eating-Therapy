export type FoodGroup = "밥" | "국" | "단백질 반찬" | "채소 반찬" | "김치" | "후식";

/** 음식 한 가지. g = 1인분(g), base = 한 입(약 10 g)의 기준 저작 수, sip = 떠먹는 국물·음료. */
export interface FoodInfo {
  group: FoodGroup | "기타";
  g: number;
  kcal: number;
  protein: number;
  base: number;
  sip?: boolean;
  custom?: boolean;
}

export type FoodTable = Record<string, FoodInfo>;
export type FoodLookup = (name: string) => FoodInfo;

export type ClientId = string;
export type SessionId = string;
/** "YYYY-MM-DD" */
export type Ymd = string;

/** 가상 데이터를 만들 때만 쓰는 성향. 화면에는 보이지 않는다. */
export interface ClientTrait {
  chew: number;
  fast: number;
  veg: number;
  improve: number;
}

/** 이용자(측정 쪽). 이름 없음. */
export interface Client {
  id: ClientId;
  birthYear: number;
  sex: "남" | "여";
  texture: "일반식" | "잘게 썬 식";
  since: string;
  trait: ClientTrait;
}

/** 식별 키 한 줄(번호 ↔ 이름). 측정 기록과 다른 저장 칸(mealo.keys)에 둔다. */
export interface ClientKey {
  name: string;
  guardian?: string;
  room?: string;
}
export type KeyTable = Record<ClientId, ClientKey>;

export type MenuTable = Record<Ymd, string[]>;
/** 즐겨 보는 영상(식사하면서 보는 유튜브 영상). */
export interface FavVideo {
  id: string;
  title: string;
  list?: string;
}
export type NoteTable = Record<ClientId, string>;

export interface SessionItem {
  food: string;
  /** 차린 양(g) */
  served: number;
  /** 먹은 양(g) */
  eaten: number;
}

export interface Bite {
  food: string;
  /** 식사 시작 뒤 초 */
  t: number;
  chews: number;
  target: number;
  /** 앞 입과의 간격(초) */
  gap: number;
  /** 덜 씹고 삼킴 */
  early: boolean;
  /** 씹는 중 또 넣음 */
  cram: boolean;
}

export type SessionSource = "가상" | "가상 재생" | "직접 세기" | "직접 입력" | "측정 앱";
export type SessionStored = "스켈레톤" | "숫자만";

export interface Session {
  id: SessionId;
  clientId: ClientId;
  date: Ymd;
  meal: string;
  /** "HH:MM" */
  start: string;
  durationS: number;
  items: SessionItem[];
  bites: Bite[];
  source: SessionSource;
  stored: SessionStored;
  /** 측정 원본 파일(기록·영상)을 보관한 서버 PC의 폴더. 측정 화면에서 저장한 기록에만 있다. */
  folder?: string;
}

/** 한 끼 요약. 비율 값은 0~1. */
export interface SessionSummary {
  bites: number;
  chewsPerBite: number;
  /** 씹은 정도: 한 입마다 min(1, 저작 수 ÷ 기준)의 평균 */
  reach: number;
  /** 충분히 씹은 입의 비율 (저작 수 ≥ 기준 × 0.78) */
  reached: number;
  /** 덜 씹고 삼킨 입의 비율 */
  early: number;
  /** 씹는 중 또 넣은 횟수 */
  cram: number;
  /** 빨리 먹은 입의 비율 (간격 15초 미만) */
  fast: number;
  /** 한 입 간격의 가운데값(초) */
  gapMedian: number;
  minutes: number;
  /** 먹은 양: Σ먹은 g ÷ Σ차린 g */
  intake: number;
  kcal: number;
  kcalServed: number;
  protein: number;
  proteinServed: number;
}

export type SummaryKey = keyof SessionSummary;

export interface RecordsExport {
  about: string;
  exported: string;
  clients: Array<Pick<Client, "id" | "birthYear" | "sex" | "texture">>;
  sessions: Array<Omit<Session, "start">>;
}

export interface KeysExport {
  about: string;
  exported: string;
  keys: KeyTable;
}
