"use client";

import { useParams } from "next/navigation";
import { ReportHead } from "@/components/sheet";
import { Button, ButtonLink, ErrorState, Money, PageHeader, PageSkeleton } from "@/components/ui";
import { amountInWords, date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { paymentMethods } from "@/lib/labels";

type R = { payment_id: number; receipt_number: string; amount_paid: string; payment_date: string; payment_method: string; payer_name: string; notes?: string | null; invoice: { invoice_number: string; due_date: string; contract_id: number }; balance: { amount_due: string; remaining: string }; contract_number: string; property_name: string; waqf_name: string; tenant_name: string; collector_name: string };

export default function ReceiptDetail() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, refetch } = useQuery<{ data: R }>(`/receipts/${id}`);
  if (loading && !data) return <PageSkeleton />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const r = data.data;
  return (
    <>
      <PageHeader eyebrow="سندات القبض" title={`سند قبض ${r.receipt_number}`} actions={<><ButtonLink href={`/dashboard/contracts/${r.invoice.contract_id}`} icon="contract">العقد</ButtonLink><Button variant="primary" icon="print" onClick={() => window.print()}>طباعة السند</Button></>} />
      <div className="doc-sheet receipt-sheet">
        <ReportHead title="سند قبض" subtitle={r.waqf_name} reference={r.receipt_number} />
        <div className="receipt-amount"><span>المبلغ</span><strong><Money value={r.amount_paid} decimals /></strong><em>{amountInWords(r.amount_paid)}</em></div>
        <div className="receipt-lines">
          <div><span>استلمنا من</span><b>{r.payer_name}</b></div>
          <div><span>وذلك عن</span><b>قسط إيجار {r.invoice.invoice_number} المستحق في {date(r.invoice.due_date)} — {r.property_name}</b></div>
          <div><span>العقد</span><b className="mono">{r.contract_number}</b></div>
          <div><span>طريقة الدفع</span><b>{paymentMethods[r.payment_method]}</b></div>
          <div><span>التاريخ</span><b>{date(r.payment_date, true)}</b></div>
          <div><span>المتبقي على القسط</span><b><Money value={r.balance?.remaining ?? 0} /></b></div>
          {r.notes && <div><span>ملاحظات</span><b>{r.notes}</b></div>}
        </div>
        <div className="signatures"><div>المستلم: {r.collector_name}</div><div>المحاسب</div><div>الختم</div></div>
      </div>
    </>
  );
}
