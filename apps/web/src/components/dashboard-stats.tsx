"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { StatCard } from "@/components/workspace-ui";
import { apiFetch } from "@/lib/api";

type Summary = { waqfs: number; properties: number; activeContracts: number; arrears: number };

export function DashboardStats() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { apiFetch<Summary>("/api/v1/dashboard/summary").then(setSummary).catch(() => setFailed(true)); }, []);
  const value = (number: number | undefined) => number === undefined ? "—" : number.toLocaleString("ar-SA");
  return <div className="stats-grid" aria-live="polite"><StatCard label="إجمالي الأوقاف" value={value(summary?.waqfs)} note={failed ? "تعذر تحديث البيانات" : "مسجل في المنصة"} trend="+12%" /><StatCard label="الممتلكات الوقفية" value={value(summary?.properties)} note="أصلًا موثقًا" tone="blue" trend="+8%" /><StatCard label="العقود السارية" value={value(summary?.activeContracts)} note="عقد إيجار فعال" tone="gold" trend="+4.6%" /><StatCard label="المبالغ المتأخرة" value={summary ? `${summary.arrears.toLocaleString("ar-SA")} ر.س` : "—"} note="تحتاج متابعة" tone="orange" trend="-3.2%" /></div>;
}

export function DashboardChart() { return <div className="chart-visual" aria-label="الرسم البياني للإيرادات الشهرية"><svg viewBox="0 0 720 210" role="img" aria-label="اتجاه الإيرادات خلال الأشهر"><path className="chart-grid-line" d="M0 40H720M0 90H720M0 140H720M0 190H720" /><path className="chart-area" d="M0 166 L65 128 L130 145 L195 93 L260 112 L325 70 L390 92 L455 42 L520 78 L585 54 L650 66 L720 23 V210H0Z" /><path className="chart-line" d="M0 166 L65 128 L130 145 L195 93 L260 112 L325 70 L390 92 L455 42 L520 78 L585 54 L650 66 L720 23" /><circle cx="455" cy="42" r="5" className="chart-point" /><circle cx="720" cy="23" r="5" className="chart-point" /></svg><div className="chart-labels">{["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"].map((month) => <span key={month}>{month.slice(0, 3)}</span>)}</div></div>; }

export function Activity({ title, meta, icon, tone }: { title: string; meta: string; icon: string; tone: string }) { return <div className="activity-row"><span className={`activity-icon ${tone}`}>{icon}</span><div><strong>{title}</strong><small>{meta}</small></div><Icon name="arrow" size={14} /></div>; }
