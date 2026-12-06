import { NextResponse } from "next/server";
import { TABLES, dbEnabled, read, write, type Op, type Table } from "@/lib/server/db";

/** The caregiver web's data on the owner's PC (src/lib/server/db.ts). On a deployed site: { enabled: false }, and the web keeps its demo data. */
export const dynamic = "force-dynamic";

const MAX_ROW = 2_000_000;

export async function GET(request: Request) {
  if (!dbEnabled()) return NextResponse.json({ enabled: false });
  const since = Number(new URL(request.url).searchParams.get("since") ?? 0);
  return NextResponse.json({ enabled: true, ...read(Number.isFinite(since) && since > 0 ? Math.floor(since) : 0) });
}

export async function POST(request: Request) {
  if (!dbEnabled()) return NextResponse.json({ ok: false, reason: "not-available" }, { status: 503 });
  const body = (await request.json().catch(() => null)) as { ops?: unknown } | null;
  const ops = Array.isArray(body?.ops) ? (body.ops as Partial<Op>[]) : [];
  const good = ops.filter(
    (o): o is Op =>
      !!o && TABLES.includes(o.t as Table) && typeof o.k === "string" && o.k.length > 0 && o.k.length <= 80 && o.v !== undefined && (o.v === null || JSON.stringify(o.v).length <= MAX_ROW),
  );
  if (!good.length || good.length !== ops.length) return NextResponse.json({ ok: false, reason: "bad-rows" }, { status: 400 });
  return NextResponse.json({ ok: true, rev: write(good) });
}
