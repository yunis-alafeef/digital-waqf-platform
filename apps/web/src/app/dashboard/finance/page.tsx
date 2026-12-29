"use client";

import { useState } from "react";
import { BarsChart, Donut, HBar } from "@/components/charts";
import { TransactionModal } from "@/components/forms/transaction-modal";
import { ReceiptModal } from "@/components/forms/receipt-modal";
import { Button, Card, EmptyState, ErrorState, PageHeader, PageSkeleton, Progress, Ring, SelectField, Stat, TextField } from "@/components/ui";
import { compact, money } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { categoryLabel } from "@/lib/labels";
import { useLookups } from "@/lib/lookups";
import { useSession } from "@/lib/session";
import type { Summary } from "../contracts/page";

type Fin = { range: { from: string; to: string }; totals: { revenue: string; expense: string; net: string }; collection: Summary; monthly: { month: string; revenue: string; expense: string; net: string }[]; by_category: { type: string; category: string; amount: string }[]; by_waqf: { waqf_id: number; waqf_name: string; revenue: string; expense: string; net: string }[] };
const y = new Date().getFullYear();
const palette = ["#0f2a4a", "#c6a04f", "#0f7a55", "#1d5fa8", "#b4532a", "#6b5b95", "#8a8f98"];

export default function FinancePage() {
  const { can } = useSession();
  const lookups = useLookups();
  const [f, setF] = useState({ from: `${y}-01-01`, to: new Date().toISOString().slice(0, 10), waqf_id: "" });
  const [modal, setModal] = useState<null | "revenue" | "expense" | "receipt">(null);
  const { data, loading, error, refetch } = useQuery<{ data: Fin }>(`/finance/summary?from=${f.from}&to=${f.to}${f.waqf_id ? `&waqf_id=${f.waqf_id}` : ""}`);
  const d = data?.data;
  const exp = d?.by_category.filter((c) => c.type === "expense") ?? [];
  const rev = d?.by_category.filter((c) => c.type === "revenue") ?? [];
  return (
    <>
      <PageHeader eyebrow="المالية" title="الملخص المالي" description="إيرادات ومصروفات الأوقاف وموقف التحصيل للفترة المحددة." actions={can("finance.record") && <>
        <Button icon="receipt" variant="gold" onClick={() => setModal("receipt")}>سند قبض</Button>
        <Button icon="plus" onClick={() => setModal("revenue")}>إيراد</Button>
        <Button icon="plus" onClick={() => setModal("expense")}>مصروف</Button>
      </>} />
      <Card className="mb-4"><div className="form-grid" style={{ gridTemplateColumns: "repeat(3,minmax(0,1fr))" }}>
        <SelectField label="الوقف" placeholder="كل الأوقاف" options={lookups?.waqfs ?? []} value={f.waqf_id} onChange={(e) => setF({ ...f, waqf_id: e.target.value })} />
        <TextField label="من" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <TextField label="إلى" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
      </div></Card>
      {loading && !d ? <PageSkeleton /> : error || !d ? <ErrorState error={error} onRetry={refetch} /> : <>
        <div className="grid grid-4 stagger mb-4">
          <Stat label="الإيرادات" value={compact(d.totals.revenue)} unit="ر.ي" icon="trend" />
          <Stat label="المصروفات" value={compact(d.totals.expense)} unit="ر.ي" icon="wallet" />
          <Stat label="صافي الريع" value={compact(d.totals.net)} unit="ر.ي" icon="coins" dark />
          <Stat label="متأخرات الإيجار" value={compact(d.collection.overdue)} unit="ر.ي" icon="alert" meta={<>{d.collection.overdue_count} قسط متأخر</>} href="/dashboard/finance/arrears" />
        </div>
        <div className="grid split-side mb-4" style={{ gridTemplateColumns: "minmax(0,1fr) 340px", alignItems: "start" }}>
          <Card title="الحركة الشهرية" description="آخر 12 شهرًا"><BarsChart data={d.monthly} height={260} /></Card>
          <Card title="موقف التحصيل" description="المستحق حتى اليوم">
            <div className="row gap-3 mb-4"><Ring value={d.collection.collection_rate} size={84} /><div className="stack-sm small"><div className="row-between"><span className="muted">المستحق</span><b>{money(d.collection.total_due)}</b></div><div className="row-between"><span className="muted">المحصل</span><b>{money(d.collection.collected)}</b></div><div className="row-between"><span className="muted">المتبقي</span><b style={{ color: "var(--danger)" }}>{money(d.collection.remaining)}</b></div></div></div>
            <Progress value={d.collection.collection_rate} tone="success" />
          </Card>
        </div>
        <div className="grid grid-3">
          <Card title="الإيرادات حسب المصدر">{rev.length ? <Donut segments={rev.map((c, i) => ({ label: categoryLabel(c.type, c.category), value: Number(c.amount), color: palette[i % palette.length] }))} center={<div className="donut-center">{compact(d.totals.revenue)}</div>} /> : <EmptyState icon="trend" title="لا إيرادات" />}</Card>
          <Card title="المصروفات حسب البند">{exp.length ? <HBar items={exp.map((c) => ({ label: categoryLabel(c.type, c.category), value: Number(c.amount), display: compact(c.amount) }))} /> : <EmptyState icon="wallet" title="لا مصروفات" />}</Card>
          <Card title="صافي الريع حسب الوقف">{d.by_waqf.length ? <HBar items={d.by_waqf.map((w) => ({ label: w.waqf_name, value: Math.max(0, Number(w.net)), display: compact(w.net) }))} /> : <EmptyState icon="waqf" title="لا حركة" />}</Card>
        </div>
      </>}
      {modal === "receipt" && <ReceiptModal onClose={() => setModal(null)} onSaved={refetch} />}
      {(modal === "revenue" || modal === "expense") && <TransactionModal defaultType={modal} onClose={() => setModal(null)} onSaved={refetch} />}
    </>
  );
}
