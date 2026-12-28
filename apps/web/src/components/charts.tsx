"use client";

import { useState } from "react";
import { compact, money, shortMonth } from "@/lib/format";

/** رسم أعمدة مزدوج (إيرادات/مصروفات) بمحاور وتلميح — SVG خالص بلا مكتبات. */
export function BarsChart({ data, height = 240 }: { data: { month: string; revenue: string | number; expense: string | number }[]; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const w = 720, h = height, pad = { t: 16, r: 8, b: 28, l: 52 };
  const max = Math.max(1, ...data.flatMap((d) => [Number(d.revenue), Number(d.expense)]));
  const nice = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / nice) * nice;
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const slot = iw / Math.max(1, data.length);
  const bw = Math.min(16, slot / 3.2);
  const y = (v: number) => pad.t + ih - (v / top) * ih;
  return (
    <div style={{ position: "relative" }}>
      <svg className="chart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="الإيرادات والمصروفات الشهرية">
        {[0, .25, .5, .75, 1].map((f) => (
          <g key={f}><line className="grid-line" x1={pad.l} x2={w - pad.r} y1={y(top * f)} y2={y(top * f)} /><text className="axis" x={pad.l - 10} y={y(top * f) + 4} textAnchor="end">{compact(top * f)}</text></g>
        ))}
        {data.map((d, i) => {
          const cx = pad.l + slot * i + slot / 2;
          const rv = Number(d.revenue), ex = Number(d.expense);
          return (
            <g key={d.month} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + slot * i} y={pad.t} width={slot} height={ih} fill={hover === i ? "rgba(198,160,79,.07)" : "transparent"} rx={6} />
              <rect className="bar" x={cx - bw - 1.5} y={y(rv)} width={bw} height={Math.max(0, pad.t + ih - y(rv))} rx={4} fill="url(#gRev)" style={{ animationDelay: `${i * 35}ms` }} />
              <rect className="bar" x={cx + 1.5} y={y(ex)} width={bw} height={Math.max(0, pad.t + ih - y(ex))} rx={4} fill="#c9bfa8" style={{ animationDelay: `${i * 35 + 60}ms` }} />
              <text className="axis" x={cx} y={h - 8} textAnchor="middle">{shortMonth(d.month).slice(0, 3)}</text>
            </g>
          );
        })}
        <defs><linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a4769" /><stop offset="1" stopColor="#0c1a2e" /></linearGradient></defs>
      </svg>
      {hover !== null && data[hover] && (
        <div className="chart-tip" style={{ right: `${((pad.r + slot * (data.length - hover - 1) + slot / 2) / w) * 100}%`, top: `${(y(Math.max(Number(data[hover].revenue), Number(data[hover].expense))) / h) * 100}%` }}>
          <b>{shortMonth(data[hover].month)}</b><br />إيرادات: {money(data[hover].revenue)}<br />مصروفات: {money(data[hover].expense)}
        </div>
      )}
    </div>
  );
}

export function Donut({ segments, size = 150, thickness = 20, center }: { segments: { label: string; value: number; color: string }[]; size?: number; thickness?: number; center?: React.ReactNode }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = (size - thickness) / 2, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="donut-wrap">
      <div style={{ position: "relative", width: size, height: size, flex: "none" }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }} role="img" aria-label={segments.map((s) => `${s.label}: ${s.value}`).join("، ")}>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1ece1" strokeWidth={thickness} />
          {segments.map((s, i) => {
            const len = (s.value / total) * c;
            const el = <circle key={s.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={thickness} strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-offset} strokeLinecap="butt" style={{ transition: "stroke-dasharray .9s cubic-bezier(.16,1,.3,1)", animation: `fade-in .6s ${i * 90}ms both` }} />;
            offset += len;
            return el;
          })}
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>{center}</div>
      </div>
      <div className="chart-legend" style={{ display: "grid", gap: 8 }}>
        {segments.map((s) => <span key={s.label}><i style={{ background: s.color }} />{s.label}<b className="num" style={{ color: "var(--ink)", marginInlineStart: 4 }}>{s.value}</b></span>)}
      </div>
    </div>
  );
}

export function Sparkline({ values, color = "#c6a04f", height = 40 }: { values: number[]; color?: string; height?: number }) {
  const w = 120, max = Math.max(1, ...values), min = Math.min(0, ...values);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${height - ((v - min) / (max - min || 1)) * (height - 4) - 2}`).join(" ");
  return <svg viewBox={`0 0 ${w} ${height}`} width="100%" height={height} preserveAspectRatio="none" aria-hidden><polyline className="line" points={pts} stroke={color} style={{ ["--len" as string]: 400 }} /></svg>;
}

export function HBar({ items }: { items: { label: string; value: number; display?: string }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {items.map((i, idx) => (
        <div key={i.label} style={{ display: "grid", gap: 6 }}>
          <div className="row-between small"><span className="semibold">{i.label}</span><span className="num muted">{i.display ?? i.value}</span></div>
          <div className="progress navy"><span style={{ width: `${(i.value / max) * 100}%`, animationDelay: `${idx * 70}ms` }} /></div>
        </div>
      ))}
    </div>
  );
}
