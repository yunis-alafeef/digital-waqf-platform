"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { ReceiptModal } from "@/components/forms/receipt-modal";
import { Badge, Button, Money, PageHeader } from "@/components/ui";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { paymentMethods } from "@/lib/labels";
import { useSession } from "@/lib/session";

type Row = { payment_id: number; receipt_number: string; invoice_number: string; amount_paid: string; payment_date: string; payment_method: string; payer_name: string; contract_number: string; property_name: string; tenant_name: string; waqf_name: string; collector_name: string };

export default function ReceiptsPage() {
  const router = useRouter();
  const { can } = useSession();
  const [open, setOpen] = useState(false);
  const { data, loading, error, refetch } = useQuery<{ data: Row[] }>("/receipts");
  const total = (data?.data ?? []).reduce((s, r) => s + Number(r.amount_paid), 0);
  return (
    <>
      <PageHeader eyebrow="المالية" title="سندات القبض" description="كل سند يُسجل تلقائيًا كإيراد للوقف ويُشعر المستأجر." actions={can("finance.record") && <Button variant="gold" icon="receipt" onClick={() => setOpen(true)}>إصدار سند قبض</Button>} />
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.payment_id} exportName="سندات-القبض"
        onRowClick={(r) => router.push(`/dashboard/finance/receipts/${r.payment_id}`)}
        mobileTitle={(r) => r.payer_name} mobileBadge={(r) => <b><Money value={r.amount_paid} /></b>}
        empty={{ icon: "receipt", title: "لا توجد سندات قبض" }}
        footer={<span className="small">إجمالي المعروض: <b><Money value={total} /></b></span>}
        columns={[
          { key: "receipt_number", label: "رقم السند", render: (r) => <span className="mono small">{r.receipt_number}</span> },
          { key: "payment_date", label: "التاريخ", sortable: true, value: (r) => r.payment_date, render: (r) => date(r.payment_date) },
          { key: "payer_name", label: "الدافع", render: (r) => <div><b>{r.payer_name}</b><div className="xs muted">{r.property_name}</div></div> },
          { key: "invoice_number", label: "القسط", hideOnMobile: true, render: (r) => <span className="mono xs">{r.invoice_number}</span> },
          { key: "payment_method", label: "الطريقة", value: (r) => paymentMethods[r.payment_method], render: (r) => <Badge>{paymentMethods[r.payment_method]}</Badge> },
          { key: "collector_name", label: "المحصّل", hideOnMobile: true },
          { key: "amount_paid", label: "المبلغ", align: "end", sortable: true, value: (r) => Number(r.amount_paid), render: (r) => <b><Money value={r.amount_paid} /></b> },
        ]} />
      {open && <ReceiptModal onClose={() => setOpen(false)} onSaved={refetch} />}
    </>
  );
}
