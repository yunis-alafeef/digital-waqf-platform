"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { useOverlay } from "@/components/overlay";
import { Button, Money, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { ApiError, post } from "@/lib/api";
import { compact, date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { disbursementStatus } from "@/lib/labels";
import { useSession } from "@/lib/session";

type Row = { disbursement_id: number; run_id: number; run_number: string; beneficiary_name: string; waqf_name: string; amount: string; status: string; disbursement_date?: string | null };

export default function DisbursementsPage() {
  const { can } = useSession();
  const { toast, confirm } = useOverlay();
  const [status, setStatus] = useState("");
  const { data, loading, error, refetch } = useQuery<{ data: Row[] }>("/disbursements");
  const all = data?.data ?? [];
  const rows = status ? all.filter((r) => r.status === status) : all;
  const pay = async (r: Row) => {
    const c = await confirm({ title: "تأكيد الصرف", description: <>صرف <b><Money value={r.amount} /></b> للمستفيد <b>{r.beneficiary_name}</b>؟ يُسجل كمصروف على الوقف ويُشعر المستفيد.</>, confirmLabel: "تأكيد الصرف", icon: "coins" });
    if (!c.confirmed) return;
    try { await post(`/disbursements/${r.disbursement_id}/pay`); toast({ tone: "success", title: "تم الصرف" }); refetch(); } catch (e) { toast({ tone: "error", title: "تعذر الصرف", description: e instanceof ApiError ? e.message : undefined }); }
  };
  return (
    <>
      <PageHeader eyebrow="المصارف والاستحقاق" title="سجل الصرف" description="أوامر الصرف الصادرة عن كشوف التوزيع المعتمدة." />
      <div className="grid grid-3 stagger mb-4">
        <Stat label="بانتظار الصرف" value={compact(all.filter((r) => r.status === "pending").reduce((s, r) => s + Number(r.amount), 0))} unit="ر.ي" icon="clock" meta={<>{all.filter((r) => r.status === "pending").length} أمر صرف</>} />
        <Stat label="تم صرفه" value={compact(all.filter((r) => r.status === "paid").reduce((s, r) => s + Number(r.amount), 0))} unit="ر.ي" icon="checkCircle" />
        <Stat label="عدد الأوامر" value={all.length} icon="list" />
      </div>
      <DataTable rows={rows} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.disbursement_id} exportName="سجل-الصرف"
        filters={<select className="select" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">الكل</option>{Object.entries(disbursementStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>}
        mobileTitle={(r) => r.beneficiary_name} mobileBadge={(r) => <StatusBadge map={disbursementStatus} value={r.status} />}
        empty={{ icon: "coins", title: "لا توجد أوامر صرف" }}
        actions={(r) => r.status === "pending" && can("distribution.approve", "finance.record") ? <Button size="sm" variant="primary" onClick={() => pay(r)}>صرف</Button> : null}
        columns={[
          { key: "beneficiary_name", label: "المستفيد", render: (r) => <b>{r.beneficiary_name}</b> },
          { key: "waqf_name", label: "الوقف" },
          { key: "run_number", label: "الكشف", render: (r) => <Link href={`/dashboard/beneficiaries/runs/${r.run_id}`} className="mono small gold">{r.run_number}</Link> },
          { key: "amount", label: "المبلغ", align: "end", sortable: true, value: (r) => Number(r.amount), render: (r) => <Money value={r.amount} /> },
          { key: "disbursement_date", label: "تاريخ الصرف", value: (r) => date(r.disbursement_date) },
          { key: "status", label: "الحالة", value: (r) => disbursementStatus[r.status]?.label, render: (r) => <StatusBadge map={disbursementStatus} value={r.status} /> },
        ]} />
    </>
  );
}
