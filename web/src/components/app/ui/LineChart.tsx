"use client";

import { useState, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import { f1 } from "@/lib/mealo/format";
import { Legend } from "./basics";

export type LineSeries = { name: string; color: string; values: Array<number | null> };

export type LineChartProps = {
  /** x축 글자(날짜 등). series[].values 와 길이가 같아야 한다. */
  labels: string[];
  series: LineSeries[];
  /** 그래프가 무엇인지 한 문장(화면 읽기 프로그램용). */
  label: string;
  min?: number;
  max?: number;
  /** viewBox 크기. 실제 폭은 항상 100%. */
  width?: number;
  height?: number;
  /** [아래, 위] 값 범위에 옅은 띠(예: 충분히 씹은 범위 [78, 100]) */
  band?: [number, number];
  bandName?: string;
  /** 눈금·말풍선 숫자 꼴. 기본은 눈금 정수, 말풍선 소수 한 자리. */
  format?: (v: number) => string;
  /** 첫 계열 아래를 옅게 채운다 */
  area?: boolean;
  className?: string;
};

const L = 40;
const R = 14;
const T = 14;
const B = 30;

/** 꺾은선 그래프(원본의 U.line). 값이 null 인 날은 선을 끊는다. 가리키면 그날 값을 보여 주고, 표 형태의 대체 글이 함께 들어간다. */
export function LineChart({ labels, series, label, min, max, width: W = 640, height: H = 220, band, bandName, format, area, className }: LineChartProps) {
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  let lo = min ?? Math.min(...all);
  let hi = max ?? Math.max(...all);
  if (!isFinite(lo) || !isFinite(hi)) {
    lo = 0;
    hi = 1;
  }
  if (hi - lo < 1e-6) hi = lo + 1;
  const x = (i: number): number => L + (labels.length < 2 ? 0 : (i * (W - L - R)) / (labels.length - 1));
  const y = (v: number): number => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const tick = (v: number): string => (format ? format(v) : String(Math.round(v)));
  const tip = (v: number): string => (format ? format(v) : f1(v));
  const step = Math.max(1, Math.ceil(labels.length / 8));

  const path = (values: Array<number | null>): string => {
    let d = "";
    let pen = false;
    values.forEach((v, i) => {
      if (v == null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
      pen = true;
    });
    return d;
  };
  const areaPath = (values: Array<number | null>): string => {
    const pts = values.map((v, i) => (v == null ? null : [x(i), y(v)])).filter((p): p is number[] => p !== null);
    if (pts.length < 2) return "";
    return `M${pts[0][0].toFixed(1)} ${y(lo).toFixed(1)} ${pts.map((p) => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ")} L${pts[pts.length - 1][0].toFixed(1)} ${y(lo).toFixed(1)} Z`;
  };

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    if (!box.width || !labels.length) return;
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = labels.length < 2 ? 0 : Math.round(((px - L) / (W - L - R)) * (labels.length - 1));
    setHover(Math.max(0, Math.min(labels.length - 1, i)));
  };

  const legend = [...series.map((s) => ({ name: s.name, color: s.color })), ...(band && bandName ? [{ name: bandName, color: "var(--chart-band)" }] : [])];
  const showLegend = series.length > 1 || !!band;

  return (
    <figure className={cn("app-chart", className)} style={{ margin: 0 }}>
      <div className="app-chart__plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          {band ? <rect x={L} y={y(band[1])} width={W - L - R} height={y(band[0]) - y(band[1])} fill="var(--chart-band)" opacity={0.6} /> : null}
          {[0, 1, 2, 3, 4].map((k) => {
            const v = lo + ((hi - lo) * k) / 4;
            return (
              <g key={k}>
                <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--chart-grid)" />
                <text x={L - 6} y={y(v) + 4} fontSize={10.5} fill="var(--chart-text)" textAnchor="end">
                  {tick(v)}
                </text>
              </g>
            );
          })}
          {labels.map((l, i) =>
            i % step === 0 || i === labels.length - 1 ? (
              <text key={i} x={x(i)} y={H - 9} fontSize={10.5} fill="var(--chart-text)" textAnchor="middle">
                {l}
              </text>
            ) : null,
          )}
          {hover !== null ? <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--chart-text)" strokeDasharray="3 3" /> : null}
          {area && series[0] ? <path d={areaPath(series[0].values)} fill={series[0].color} opacity={0.1} /> : null}
          {series.map((s) => (
            <g key={s.name}>
              <path d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {s.values.map((v, i) => (v == null ? null : <circle key={i} cx={x(i)} cy={y(v)} r={hover === i ? 4.5 : 3} fill="#fff" stroke={s.color} strokeWidth={1.75} />))}
            </g>
          ))}
        </svg>
        {hover !== null ? (
          <div className="app-chart__tip" style={{ left: `${Math.max(12, Math.min(88, (x(hover) / W) * 100))}%` }} aria-hidden="true">
            <div>{labels[hover]}</div>
            {series.map((s) => {
              const v = s.values[hover];
              return (
                <div key={s.name}>
                  <i style={{ background: s.color }} />
                  {s.name} <b>{v == null ? "기록 없음" : tip(v)}</b>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
      {showLegend ? <Legend items={legend} /> : null}
      <table className="mealo-sr">
        <caption>{label}</caption>
        <thead>
          <tr>
            <th scope="col">날짜</th>
            {series.map((s) => (
              <th key={s.name} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((l, i) => (
            <tr key={i}>
              <th scope="row">{l}</th>
              {series.map((s) => {
                const v = s.values[i];
                return <td key={s.name}>{v == null ? "기록 없음" : tip(v)}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
