"use client";

import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { TextArea, TextField } from "@/components/ui";
import { patch, post } from "@/lib/api";
import { useForm } from "@/lib/hooks";
import { invalidateLookups } from "@/lib/lookups";

export type Waqif = { waqif_id: number; full_name: string; national_id?: string | null; waqf_date?: string | null; phone?: string | null; notes?: string | null };

export function WaqifModal({ open, onClose, onSaved, initial }: { open: boolean; onClose: () => void; onSaved: (w: Waqif) => void; initial?: Waqif | null }) {
  const { toast } = useOverlay();
  const form = useForm({ full_name: initial?.full_name ?? "", national_id: initial?.national_id ?? "", phone: initial?.phone ?? "", waqf_date: initial?.waqf_date ?? "", notes: initial?.notes ?? "" });
  const submit = () => form.submit(async (v) => {
    const body = { ...v, waqf_date: v.waqf_date || null };
    const { data } = initial ? await patch<{ data: Waqif }>(`/waqifs/${initial.waqif_id}`, body) : await post<{ data: Waqif }>("/waqifs", body);
    invalidateLookups();
    toast({ tone: "success", title: initial ? "تم تحديث بيانات الواقف" : "تمت إضافة الواقف", description: data.full_name });
    form.reset(); onSaved(data); onClose();
  });
  return (
    <Modal open={open} onClose={onClose} title={initial ? "تعديل بيانات واقف" : "إضافة واقف"} description="الواقف هو صاحب الوقف الأصلي، وتُربط به شروطه وأوقافه." icon="user" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel={initial ? "حفظ التعديلات" : "إضافة الواقف"} />}>
      <div className="form-grid">
        <TextField wrapClass="span-2" label="الاسم الكامل" required autoFocus {...form.bind("full_name")} />
        <TextField label="رقم الهوية" dir="ltr" hint="يُخفى جزئيًا لغير المخولين" {...form.bind("national_id")} />
        <TextField label="رقم الهاتف" dir="ltr" {...form.bind("phone")} />
        <TextField label="تاريخ الوقف" type="date" {...form.bind("waqf_date")} />
        <TextArea wrapClass="span-2" label="ملاحظات" rows={3} {...form.bind("notes")} />
      </div>
    </Modal>
  );
}
