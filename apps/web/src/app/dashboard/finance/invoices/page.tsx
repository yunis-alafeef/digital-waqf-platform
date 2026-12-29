"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { ReceiptModal, type OpenInvoice } from "@/components/forms/receipt-modal";
import { Button, Money, PageHeader, StatusBadge, Switch, Tabs } from "@/components/ui";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { invoiceStatus } from "@/lib/labels";
import { useSession } from "@/lib/session";

type Row = OpenInvoice & { contract_id: number; contract_number: string; property_name: string; waqf_name: string; tenant_name: string; amount_due: string; amount_paid: string; status: string; days_overdue: number };

export default function InvoicesPage() {
  const { can } = useSession();
  const [status, setStatus] = useState("");
  const [upcoming, setUpcoming] = useState(false);
  const [pay, setPay] = useState<Row | null>(null);
  const { data, loading, error, refetch } = useQuery<{ data: Row[] }>(`/invoices?${status ? `status=${status}&` : ""}${upcoming ? "upcoming=1" : ""}`);
  return (
    <>
      <PageHeader eyebrow="المالية" title="المستحقات والفواتير" description="أقساط الإيجار المستحقة حتى اليوم وحالة سداد كل قسط." />
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.invoice_id} exportName="المستحقات"
        filters={<><Tabs value={status} onChange={setStatus} items={[{ value: "", label: "الكل" }, { value: "overdue", label: "متأخر" }, { value: "partial", label: "جزئي" }, { value: "due", label: "مستحق" }, { value: "paid", label: "مسدد" }]} /><Switch checked={upcoming} onChange={setUpcoming} label="إظهار الأقساط القادمة" /></>}
        mobileTitle={(r) => `${r.tenant_name} — ${r.property_name}`} mobileBadge={(r) => <StatusBadge map={invoiceStatus} value={r.status} />}
        empty={{ icon: "invoice", title: "لا توجد مستحقات بهذه الحالة" }}
        actions={can("finance.record") ? (r) => r.status !== "paid" ? <Button size="sm" variant={r.status === "overdue" ? "gold" : "default"} icon="receipt" onClick={() => setPay(r)}>تحصيل</Button> : null : undefined}
        columns={[
          { key: "invoice_number", label: "القسط", render: (r) => <span className="mono small">{r.invoice_number}</span> },
          { key: "tenant_name", label: "المستأجر", render: (r) => <div><b>{r.tenant_name}</b><div className="xs muted">{r.property_name}</div></div> },
          { key: "contract_number", label: "العقد", hideOnMobile: true, render: (r) => <Link className="mono small gold" href={`/dashboard/contracts/${r.contract_id}`}>{r.contract_number}</Link> },
          { key: "due_date", label: "الاستحقاق", sortable: true, value: (r) => r.due_date, render: (r) => <div>{date(r.due_date)}{r.days_overdue > 0 && <div className="xs" style={{ color: "var(--danger)" }}>{r.days_overdue} يوم تأخير</div>}</div> },
          { key: "amount_due", label: "المبلغ", align: "end", render: (r) => <Money value={r.amount_due} /> },
          { key: "remaining", label: "المتبقي", align: "end", sortable: true, value: (r) => Number(r.remaining), render: (r) => <b><Money value={r.remaining} /></b> },
          { key: "status", label: "الحالة", value: (r) => invoiceStatus[r.status]?.label, render: (r) => <StatusBadge map={invoiceStatus} value={r.status} /> },
        ]} />
      {pay && <ReceiptModal invoice={pay} onClose={() => setPay(null)} onSaved={refetch} />}
    </>
  );
}
