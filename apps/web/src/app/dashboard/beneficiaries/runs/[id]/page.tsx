"use client";

import { useParams } from "next/navigation";
import { ReportHead } from "@/components/sheet";
import { useOverlay } from "@/components/overlay";
import { Alert, Button, ErrorState, Money, PageHeader, PageSkeleton, StatusBadge } from "@/components/ui";
import { ApiError, post } from "@/lib/api";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { disbursementStatus, runStatus } from "@/lib/labels";
import { useSession } from "@/lib/session";
import type { Run } from "../page";

type Detail = Run & { lines: { entitlement_id: number; beneficiary_name: string; condition_title: string; amount: string; iban?: string | null; disbursement: { disbursement_id: number; status: string; disbursement_date?: string | null } | null }[] };

export default function RunDetail() {
  const { id } = useParams<{ id: string }>();
  const { user, can } = useSession();
  const { toast, confirm } = useOverlay();
  const { data, loading, error, refetch } = useQuery<{ data: Detail }>(`/distribution/runs/${id}`);
  if (loading && !data) return <PageSkeleton />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const r = data.data;
  const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast({ tone: "success", title: ok }); refetch(); } catch (e) { toast({ tone: "error", title: "تعذر التنفيذ", description: e instanceof ApiError ? e.message : undefined }); } };
  const approve = async () => { const c = await confirm({ title: "اعتماد كشف التوزيع؟", description: "ستصدر أوامر صرف لكل مستفيد بالمبالغ المحددة، ولا يمكن تعديل الكشف بعد الاعتماد.", confirmLabel: "اعتماد", icon: "check" }); if (c.confirmed) await act(() => post(`/distribution/runs/${r.run_id}/approve`), "تم اعتماد الكشف وإصدار أوامر الصرف"); };
  const selfComputed = r.computed_by === user?.user_id;
  return (
    <>
      <PageHeader eyebrow="كشوف التوزيع" title={`كشف ${r.run_number}`} description={r.waqf_name} actions={<>
        <Button icon="print" onClick={() => window.print()}>طباعة</Button>
        {r.status === "draft" && can("distribution.approve") && <Button variant="gold" icon="check" onClick={approve} disabled={selfComputed}>اعتماد الكشف</Button>}
      </>} />
      {r.status === "draft" && selfComputed && can("distribution.approve") && <div className="mb-4 no-print"><Alert tone="info">فصل المهام: لا يمكنك اعتماد كشف احتسبته بنفسك.</Alert></div>}
      <div className="doc-sheet" style={{ maxWidth: "none" }}>
        <ReportHead title="كشف توزيع ريع وقف" subtitle={`${r.waqf_name} — الفترة ${date(r.period_start)} إلى ${date(r.period_end)}`} reference={r.run_number} />
        <div className="grid grid-4 mb-4" style={{ gap: 10 }}>
          <div><div className="xs muted">المتاح</div><b><Money value={r.available_amount} /></b></div>
          <div><div className="xs muted">الموزع</div><b><Money value={r.allocated_amount} /></b></div>
          <div><div className="xs muted">الحالة</div><StatusBadge map={runStatus} value={r.status} /></div>
          <div><div className="xs muted">الاعتماد</div><b className="small">{r.approved_by_name ? `${r.approved_by_name} — ${date(r.approved_at)}` : "—"}</b></div>
        </div>
        <div className="table-wrap"><table className="table"><thead><tr><th>#</th><th>المستفيد</th><th>المصرف</th><th>الحساب</th><th style={{ textAlign: "end" }}>المبلغ</th><th>الصرف</th><th className="no-print" /></tr></thead>
          <tbody>{r.lines.map((l, i) => <tr key={l.entitlement_id}><td className="num">{i + 1}</td><td><b>{l.beneficiary_name}</b></td><td className="small">{l.condition_title || "—"}</td><td className="mono xs">{l.iban ?? "—"}</td><td style={{ textAlign: "end" }}><Money value={l.amount} /></td><td>{l.disbursement ? <StatusBadge map={disbursementStatus} value={l.disbursement.status} /> : <span className="subtle small">—</span>}</td>
            <td className="no-print">{l.disbursement?.status === "pending" && can("distribution.approve", "finance.record") && <Button size="sm" variant="primary" onClick={() => act(() => post(`/disbursements/${l.disbursement!.disbursement_id}/pay`), `تم صرف استحقاق ${l.beneficiary_name}`)}>صرف</Button>}</td></tr>)}</tbody>
          <tfoot><tr><th colSpan={4}>الإجمالي</th><th style={{ textAlign: "end" }}><Money value={r.allocated_amount} /></th><th colSpan={2} /></tr></tfoot></table></div>
        <div className="signatures"><div>المحتسب: {r.computed_by_name}</div><div>الناظر: {r.approved_by_name ?? "………"}</div><div>الختم</div></div>
      </div>
    </>
  );
}
