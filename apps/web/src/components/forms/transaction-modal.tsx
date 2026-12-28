"use client";

import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { Choice, SelectField, TextArea, TextField } from "@/components/ui";
import { patch, post } from "@/lib/api";
import { today } from "@/lib/format";
import { useForm } from "@/lib/hooks";
import { useLookups } from "@/lib/lookups";
import { txCategories } from "@/lib/labels";

export type Tx = { transaction_id: number; reference: string; transaction_type: "revenue" | "expense"; category: string; amount: string; transaction_date: string; description: string; party_name?: string | null; waqf_id: number; waqf_name: string; property_id?: number | null; property_name?: string | null; contract_id?: number | null; payment_id?: number | null; recorded_by_name?: string | null };

export function TransactionModal({ tx, defaultType = "revenue", onClose, onSaved }: { tx?: Tx | null; defaultType?: "revenue" | "expense"; onClose: () => void; onSaved?: () => void }) {
  const { toast } = useOverlay();
  const lookups = useLookups();
  const form = useForm({ transaction_type: tx?.transaction_type ?? defaultType, category: tx?.category ?? "", amount: tx ? String(Number(tx.amount)) : "", transaction_date: tx?.transaction_date?.slice(0, 10) ?? today(), description: tx?.description ?? "", party_name: tx?.party_name ?? "", waqf_id: tx ? String(tx.waqf_id) : "", property_id: tx?.property_id ? String(tx.property_id) : "", edit_reason: "" });
  const v = form.values;
  const submit = () => form.submit(async (x) => {
    const body = { ...x, amount: Number(x.amount), waqf_id: Number(x.waqf_id), property_id: x.property_id ? Number(x.property_id) : null, party_name: x.party_name || null };
    if (tx) await patch(`/transactions/${tx.transaction_id}`, body); else await post("/transactions", { ...body, edit_reason: undefined });
    toast({ tone: "success", title: tx ? "تم تعديل المعاملة" : x.transaction_type === "revenue" ? "تم تسجيل الإيراد" : "تم تسجيل المصروف" });
    onSaved?.(); onClose();
  }, (y) => ({ waqf_id: !y.waqf_id ? "اختر الوقف" : undefined, category: !y.category ? "اختر التصنيف" : undefined, amount: !(Number(y.amount) > 0) ? "أدخل المبلغ" : undefined, description: y.description.trim().length < 3 ? "الوصف مطلوب" : undefined, edit_reason: tx && y.edit_reason.trim().length < 3 ? "سبب التعديل مطلوب للتدقيق" : undefined }));
  const props = (lookups?.properties ?? []).filter((p) => !v.waqf_id || String(p.waqf_id) === v.waqf_id);
  return (
    <Modal open onClose={onClose} size="lg" title={tx ? `تعديل معاملة ${tx.reference}` : "تسجيل معاملة مالية"} description="إيراد أو مصروف على وقف محدد" icon={v.transaction_type === "revenue" ? "trend" : "wallet"} onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel="حفظ المعاملة" />}>
      <div className="stack">
        <div className="choice-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <Choice name="tt" value="revenue" checked={v.transaction_type === "revenue"} onChange={() => { form.set("transaction_type", "revenue"); form.set("category", ""); }} title="إيراد" description="غلال، تبرعات، عوائد" icon="trend" />
          <Choice name="tt" value="expense" checked={v.transaction_type === "expense"} onChange={() => { form.set("transaction_type", "expense"); form.set("category", ""); }} title="مصروف" description="صيانة، أجور، رسوم" icon="wallet" />
        </div>
        <div className="form-grid">
          <SelectField label="الوقف" required placeholder="اختر الوقف" options={lookups?.waqfs ?? []} {...form.bind("waqf_id")} />
          <SelectField label="الأصل (اختياري)" placeholder="—" options={props} {...form.bind("property_id")} />
          <SelectField label="التصنيف" required placeholder="اختر" options={Object.entries(txCategories[v.transaction_type]).filter(([k]) => k !== "rent" && k !== "disbursement").map(([value, label]) => ({ value, label }))} {...form.bind("category")} />
          <TextField label="المبلغ" required type="number" inputMode="decimal" addon="ر.ي" {...form.bind("amount")} />
          <TextField label="التاريخ" required type="date" {...form.bind("transaction_date")} />
          <TextField label={v.transaction_type === "revenue" ? "الجهة الدافعة" : "المستفيد من الصرف"} {...form.bind("party_name")} />
        </div>
        <TextArea label="البيان" required rows={2} {...form.bind("description")} />
        {tx && <TextField label="سبب التعديل" required hint="يُحفظ في سجل التدقيق" {...form.bind("edit_reason")} />}
      </div>
    </Modal>
  );
}
