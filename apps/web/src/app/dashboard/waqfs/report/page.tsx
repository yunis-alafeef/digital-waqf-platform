"use client";

import { useState } from "react";
import { ReportHead } from "@/components/sheet";
import { Button, Card, ErrorState, Money, PageHeader, SkeletonRows } from "@/components/ui";
import { qs } from "@/lib/api";
import { num } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { recordStatus, waqfTypes } from "@/lib/labels";
import type { WaqfRow } from "../page";

export default function WaqfsReport() {
  const [type, setType] = useState("");
  const [status, setStatus] = useState("");
  const { data, loading, error, refetch } = useQuery<{ data: WaqfRow[] }>(`/waqfs${qs({ type, status })}`);
  const rows = data?.data ?? [];
  const sum = (f: (r: WaqfRow) => number) => rows.reduce((s, r) => s + f(r), 0);
  return (
    <>
      <PageHeader eyebrow="الأوقاف ← كشف" title="كشف الأوقاف" description="كشف إجمالي بالأوقاف وأصولها وريعها، جاهز للطباعة والتصدير." actions={<Button variant="primary" icon="print" onClick={() => window.print()}>طباعة الكشف</Button>} />
      <Card className="no-print mb-4"><div className="filter-bar">
        <label className="field"><span className="field-label">النوع</span><select className="select" value={type} onChange={(e) => setType(e.target.value)}><option value="">الكل</option>{Object.entries(waqfTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field"><span className="field-label">الحالة</span><select className="select" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">الكل</option>{Object.entries(recordStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
      </div></Card>
      <div className="doc-sheet" style={{ maxWidth: "none" }}>
        <ReportHead title="كشف الأوقاف المسجلة" subtitle={`${type ? waqfTypes[type] : "جميع الأنواع"} — ${status ? recordStatus[status]?.label : "جميع الحالات"}`} />
        {error ? <ErrorState error={error} onRetry={refetch} /> : loading ? <SkeletonRows /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>#</th><th>الرمز</th><th>الوقف</th><th>النوع</th><th>المديرية</th><th>الأصول</th><th>الوثائق</th><th>القيمة التقديرية</th><th>الإيرادات</th><th>المصروفات</th><th>الصافي</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={r.waqf_id}><td className="num">{i + 1}</td><td className="mono small">{r.code}</td><td><b>{r.waqf_name}</b></td><td>{waqfTypes[r.waqf_type]}</td><td>{r.district ?? "—"}</td><td className="num">{r.properties_count}</td><td className="num">{r.documents_count}</td><td><Money value={r.total_value} /></td><td><Money value={r.finance.revenue} /></td><td><Money value={r.finance.expense} /></td><td><b><Money value={r.finance.net} /></b></td></tr>)}</tbody>
            <tfoot><tr><th colSpan={5}>الإجمالي ({rows.length} وقف)</th><th className="num">{num(sum((r) => r.properties_count))}</th><th className="num">{num(sum((r) => r.documents_count))}</th><th><Money value={sum((r) => Number(r.total_value))} /></th><th><Money value={sum((r) => Number(r.finance.revenue))} /></th><th><Money value={sum((r) => Number(r.finance.expense))} /></th><th><Money value={sum((r) => Number(r.finance.net))} /></th></tr></tfoot>
          </table></div>
        )}
        <div className="signatures"><div>معد الكشف</div><div>مدير الأوقاف</div><div>الختم</div></div>
      </div>
    </>
  );
}
