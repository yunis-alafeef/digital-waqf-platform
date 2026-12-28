"use client";

import { useMemo, useState } from "react";
import { ReportHead } from "@/components/sheet";
import type { Tx } from "@/components/forms/transaction-modal";
import { Button, Card, EmptyState, Money, PageHeader, SelectField, SkeletonRows, TextField } from "@/components/ui";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { categoryLabel } from "@/lib/labels";
import { useLookups } from "@/lib/lookups";

const y = new Date().getFullYear();

export default function StatementPage() {
  const lookups = useLookups();
  const [f, setF] = useState({ waqf_id: "", from: `${y}-01-01`, to: new Date().toISOString().slice(0, 10) });
  const { data, loading } = useQuery<{ data: Tx[] }>(f.waqf_id ? `/transactions?waqf_id=${f.waqf_id}&to=${f.to}` : null);
  const waqf = lookups?.waqfs.find((w) => String(w.value) === f.waqf_id);
  const { opening, lines } = useMemo(() => {
    const all = [...(data?.data ?? [])].sort((a, b) => a.transaction_date.localeCompare(b.transaction_date) || a.transaction_id - b.transaction_id);
    const sign = (t: Tx) => (t.transaction_type === "revenue" ? 1 : -1) * Number(t.amount);
    const opening = all.filter((t) => t.transaction_date < f.from).reduce((s, t) => s + sign(t), 0);
    let bal = opening;
    return { opening, lines: all.filter((t) => t.transaction_date >= f.from).map((t) => ({ t, bal: (bal += sign(t)) })) };
  }, [data, f.from]);
  const rev = lines.filter((l) => l.t.transaction_type === "revenue").reduce((s, l) => s + Number(l.t.amount), 0);
  const exp = lines.filter((l) => l.t.transaction_type === "expense").reduce((s, l) => s + Number(l.t.amount), 0);
  return (
    <>
      <PageHeader eyebrow="المالية" title="كشف حساب وقف" description="الحركة المالية التفصيلية لوقف واحد مع الرصيد الافتتاحي والجاري — جاهز للطباعة." actions={<Button variant="primary" icon="print" disabled={!f.waqf_id} onClick={() => window.print()}>طباعة الكشف</Button>} />
      <Card className="mb-4 no-print"><div className="form-grid" style={{ gridTemplateColumns: "2fr 1fr 1fr" }}>
        <SelectField label="الوقف" placeholder="اختر الوقف" options={lookups?.waqfs ?? []} value={f.waqf_id} onChange={(e) => setF({ ...f, waqf_id: e.target.value })} />
        <TextField label="من" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} />
        <TextField label="إلى" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} />
      </div></Card>
      {!f.waqf_id ? <Card><EmptyState icon="scroll" title="اختر وقفًا لعرض كشف حسابه" /></Card> : loading && !data ? <Card><SkeletonRows /></Card> : (
        <div className="doc-sheet" style={{ maxWidth: "none" }}>
          <ReportHead title="كشف حساب وقف" subtitle={`${waqf?.label ?? ""} — من ${date(f.from)} إلى ${date(f.to)}`} />
          <div className="grid grid-4 mb-4" style={{ gap: 10 }}>
            <div><div className="xs muted">الرصيد الافتتاحي</div><b><Money value={opening} /></b></div>
            <div><div className="xs muted">الإيرادات</div><b style={{ color: "var(--success)" }}><Money value={rev} /></b></div>
            <div><div className="xs muted">المصروفات</div><b style={{ color: "var(--danger)" }}><Money value={exp} /></b></div>
            <div><div className="xs muted">الرصيد الختامي</div><b className="gold"><Money value={opening + rev - exp} /></b></div>
          </div>
          <div className="table-wrap"><table className="table"><thead><tr><th>التاريخ</th><th>المرجع</th><th>البيان</th><th>التصنيف</th><th style={{ textAlign: "end" }}>مدين</th><th style={{ textAlign: "end" }}>دائن</th><th style={{ textAlign: "end" }}>الرصيد</th></tr></thead>
            <tbody><tr><td colSpan={6}><b>رصيد افتتاحي</b></td><td style={{ textAlign: "end" }}><b><Money value={opening} /></b></td></tr>
              {lines.map(({ t, bal }) => <tr key={t.transaction_id}><td>{date(t.transaction_date)}</td><td className="mono xs">{t.reference}</td><td>{t.description}</td><td className="small">{categoryLabel(t.transaction_type, t.category)}</td><td style={{ textAlign: "end" }}>{t.transaction_type === "expense" ? <Money value={t.amount} /> : ""}</td><td style={{ textAlign: "end" }}>{t.transaction_type === "revenue" ? <Money value={t.amount} /> : ""}</td><td style={{ textAlign: "end" }}><Money value={bal} /></td></tr>)}</tbody>
            <tfoot><tr><th colSpan={4}>الإجمالي</th><th style={{ textAlign: "end" }}><Money value={exp} /></th><th style={{ textAlign: "end" }}><Money value={rev} /></th><th style={{ textAlign: "end" }}><Money value={opening + rev - exp} /></th></tr></tfoot></table></div>
          <div className="signatures"><div>المحاسب</div><div>الناظر</div><div>الختم</div></div>
        </div>
      )}
    </>
  );
}
