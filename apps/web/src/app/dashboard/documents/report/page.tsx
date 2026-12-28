"use client";

import { useState } from "react";
import { ReportHead } from "@/components/sheet";
import { Button, Card, ErrorState, PageHeader, SkeletonRows } from "@/components/ui";
import { qs } from "@/lib/api";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { useLookups } from "@/lib/lookups";
import { docStatus, docTypes } from "@/lib/labels";
import type { DocRow } from "../page";

export default function DocumentsReport() {
  const lookups = useLookups();
  const [f, setF] = useState({ waqf_id: "", doc_type: "", from: "", to: "" });
  const { data, loading, error, refetch } = useQuery<{ data: DocRow[] }>(`/documents${qs(f)}`);
  const rows = data?.data ?? [];
  const byType = Object.entries(docTypes).map(([k, l]) => [l, rows.filter((r) => r.doc_type === k).length] as const).filter(([, n]) => n);
  return (
    <>
      <PageHeader eyebrow="الوثائق ← كشف" title="كشف الوثائق" description="كشف بالوثائق المؤرشفة حسب الوقف والنوع والفترة." actions={<Button variant="primary" icon="print" onClick={() => window.print()}>طباعة</Button>} />
      <Card className="no-print mb-4"><div className="filter-bar">
        <label className="field"><span className="field-label">الوقف</span><select className="select" value={f.waqf_id} onChange={(e) => setF({ ...f, waqf_id: e.target.value })}><option value="">الكل</option>{lookups?.waqfs.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}</select></label>
        <label className="field"><span className="field-label">النوع</span><select className="select" value={f.doc_type} onChange={(e) => setF({ ...f, doc_type: e.target.value })}><option value="">الكل</option>{Object.entries(docTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field"><span className="field-label">من تاريخ</span><input className="input" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
        <label className="field"><span className="field-label">إلى تاريخ</span><input className="input" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></label>
      </div></Card>
      <div className="doc-sheet" style={{ maxWidth: "none" }}>
        <ReportHead title="كشف الوثائق المؤرشفة" subtitle={`${rows.length} وثيقة${f.from || f.to ? ` — الفترة ${f.from || "…"} إلى ${f.to || "…"}` : ""}`} />
        <div className="row wrap gap-2 mb-4">{byType.map(([l, n]) => <span key={l} className="chip">{l}: <b className="num">{n}</b></span>)}</div>
        {error ? <ErrorState error={error} onRetry={refetch} /> : loading ? <SkeletonRows /> : (
          <div className="table-wrap"><table className="table"><thead><tr><th>#</th><th>العنوان</th><th>النوع</th><th>الوقف / الأصل</th><th>تاريخ الوثيقة</th><th>تاريخ الرفع</th><th>الحالة</th><th>البصمة</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={r.document_id}><td className="num">{i + 1}</td><td><b>{r.title}</b></td><td>{docTypes[r.doc_type]}</td><td className="small">{r.waqf_name}{r.property_name ? ` / ${r.property_name}` : ""}</td><td>{date(r.doc_date)}</td><td>{date(r.created_at)}</td><td>{docStatus[r.status]?.label}</td><td className="mono xs">{r.sha256_hash.slice(0, 12)}…</td></tr>)}</tbody></table></div>
        )}
        <div className="signatures"><div>أمين الأرشيف</div><div>مدير الأوقاف</div><div>الختم</div></div>
      </div>
    </>
  );
}
