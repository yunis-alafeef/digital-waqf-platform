"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef } from "react";
import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { Choice, Money, SelectField, TextArea, TextField } from "@/components/ui";
import { post } from "@/lib/api";
import { date, money } from "@/lib/format";
import { useForm } from "@/lib/hooks";
import { invalidateLookups, useLookups } from "@/lib/lookups";
import { invoiceStatus } from "@/lib/labels";

export type OpenInvoice = { invoice_id: number; invoice_number: string; remaining: string; due_date: string; tenant_name?: string | null };

/** إصدار سند قبض: يختار القسط المستحق، يقترح المتبقي، ويمنع تجاوز الرصيد. */
export function ReceiptModal({ onClose, onSaved, invoice, invoices }: { onClose: () => void; onSaved?: () => void; invoice?: OpenInvoice; invoices?: OpenInvoice[] }) {
  const router = useRouter();
  const { toast } = useOverlay();
  const lookups = useLookups();
  const key = useRef(crypto.randomUUID());
  const options = useMemo(() => invoices ?? lookups?.open_invoices.map((i) => ({ invoice_id: Number(i.value), invoice_number: i.label.split(" — ")[0], remaining: i.remaining, due_date: i.due_date, tenant_name: i.tenant_name, status: i.status })) ?? [], [invoices, lookups]);
  const form = useForm({ invoice_id: invoice ? String(invoice.invoice_id) : "", amount: invoice ? String(Number(invoice.remaining)) : "", payment_method: "cash", payer_name: invoice?.tenant_name ?? "", notes: "" });
  const selected = invoice ?? options.find((o) => String(o.invoice_id) === form.values.invoice_id);
  const remaining = Number(selected?.remaining ?? 0);
  const after = Math.max(0, remaining - Number(form.values.amount || 0));

  const submit = () => form.submit(async (v) => {
    const res = await post<{ data: { payment_id: number; receipt_number: string }; remaining_after: string }>("/receipts", { ...v, invoice_id: Number(v.invoice_id), amount: Number(v.amount), idempotency_key: key.current });
    invalidateLookups();
    toast({ tone: "success", title: "تم إصدار سند القبض", description: Number(res.remaining_after) > 0 ? `المتبقي على القسط: ${money(res.remaining_after)}` : "تم سداد القسط بالكامل", reference: res.data.receipt_number });
    onSaved?.(); onClose();
    router.push(`/dashboard/finance/receipts/${res.data.payment_id}`);
  }, (x) => ({ invoice_id: !x.invoice_id ? "اختر القسط" : undefined, amount: !(Number(x.amount) > 0) ? "أدخل المبلغ" : Number(x.amount) > remaining ? `أكبر من المتبقي (${money(remaining)})` : undefined, payer_name: x.payer_name.trim().length < 3 ? "اسم الدافع مطلوب" : undefined }));

  return (
    <Modal open onClose={onClose} title="إصدار سند قبض" description="تحصيل قسط إيجار وتسجيله إيرادًا للوقف" icon="receipt" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel="إصدار السند" variant="gold" icon="receipt" />}>
      <div className="stack">
        {invoice ? (
          <div className="summary-box"><div className="row-between"><span className="muted">القسط</span><b className="mono">{invoice.invoice_number}</b></div><div className="row-between"><span className="muted">الاستحقاق</span><b>{date(invoice.due_date)}</b></div><div className="row-between"><span className="muted">المتبقي</span><b><Money value={invoice.remaining} /></b></div></div>
        ) : (
          <SelectField label="القسط المستحق" required placeholder="اختر القسط" options={options.map((o) => ({ value: o.invoice_id, label: `${o.invoice_number} — ${o.tenant_name ?? ""} — ${money(o.remaining)}${"status" in o ? ` (${invoiceStatus[String((o as { status: string }).status)]?.label ?? ""})` : ""}` }))} {...form.bind("invoice_id")} onChange={(e) => { const o = options.find((x) => String(x.invoice_id) === e.target.value); form.set("invoice_id", e.target.value); if (o) { form.set("amount", String(Number(o.remaining))); if (!form.values.payer_name) form.set("payer_name", o.tenant_name ?? ""); } }} />
        )}
        <div className="form-grid">
          <TextField label="المبلغ المستلم" required type="number" inputMode="decimal" min={0} addon="ر.ي" {...form.bind("amount")} hint={selected ? `المتبقي بعد السند: ${money(after)}` : undefined} />
          <TextField label="اسم الدافع" required {...form.bind("payer_name")} />
        </div>
        <div className="field"><span className="field-label">طريقة الدفع</span>
          <div className="choice-grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))" }}>
            <Choice name="pm" value="cash" checked={form.values.payment_method === "cash"} onChange={(x) => form.set("payment_method", x)} title="نقدًا" icon="coins" />
            <Choice name="pm" value="bank_transfer" checked={form.values.payment_method === "bank_transfer"} onChange={(x) => form.set("payment_method", x)} title="تحويل" icon="building" />
            <Choice name="pm" value="cheque" checked={form.values.payment_method === "cheque"} onChange={(x) => form.set("payment_method", x)} title="شيك" icon="document" />
            <Choice name="pm" value="mobile_wallet" checked={form.values.payment_method === "mobile_wallet"} onChange={(x) => form.set("payment_method", x)} title="محفظة" icon="phone" />
          </div>
        </div>
        <TextArea label="ملاحظات" rows={2} placeholder="رقم الحوالة أو الشيك…" {...form.bind("notes")} />
      </div>
    </Modal>
  );
}
