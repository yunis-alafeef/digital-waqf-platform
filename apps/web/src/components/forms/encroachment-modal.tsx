"use client";

import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { Choice, SelectField, TextArea, TextField } from "@/components/ui";
import { patch, post } from "@/lib/api";
import { today } from "@/lib/format";
import { useForm } from "@/lib/hooks";
import { useLookups } from "@/lib/lookups";
import { encroachmentStatus } from "@/lib/labels";

export type Encroachment = { encroachment_id: number; code?: string; property_id: number; property_name?: string | null; title: string; description: string; observed_at: string; severity: string; status: string; latitude?: number | null; longitude?: number | null; notes?: string | null; reporter_name?: string | null };

export function EncroachmentModal({ onClose, onSaved, propertyId, initial }: { onClose: () => void; onSaved: () => void; propertyId?: number; initial?: Encroachment | null }) {
  const { toast } = useOverlay();
  const lookups = useLookups();
  const form = useForm({ property_id: String(initial?.property_id ?? propertyId ?? ""), title: initial?.title ?? "", description: initial?.description ?? "", observed_at: initial?.observed_at?.slice(0, 10) ?? today(), severity: initial?.severity ?? "medium", status: initial?.status ?? "open", notes: initial?.notes ?? "" });
  const submit = () => form.submit(async (v) => {
    const body = { ...v, property_id: Number(v.property_id) };
    if (initial) await patch(`/encroachments/${initial.encroachment_id}`, body); else await post("/encroachments", body);
    toast({ tone: "success", title: initial ? "تم تحديث الحالة" : "تم تسجيل حالة التعدي", description: initial ? undefined : "أُرسل تنبيه للمختصين" });
    onSaved(); onClose();
  });
  return (
    <Modal open onClose={onClose} title={initial ? "تحديث حالة تعدٍ" : "الإبلاغ عن تعدٍ"} description="رصد ميداني لتعدٍ أو مخالفة على أصل وقفي" icon="alert" danger={!initial} onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel={initial ? "حفظ" : "تسجيل الحالة"} variant={initial ? "primary" : "danger"} />}>
      <div className="form-grid">
        {!propertyId && <SelectField wrapClass="span-2" label="الأصل" required placeholder="اختر الأصل" options={lookups?.properties ?? []} {...form.bind("property_id")} />}
        <TextField wrapClass="span-2" label="عنوان الحالة" required placeholder="مثال: بناء سور على جزء من الأرض" {...form.bind("title")} />
        <TextArea wrapClass="span-2" label="الوصف" required rows={3} {...form.bind("description")} />
        <TextField label="تاريخ الرصد" type="date" required {...form.bind("observed_at")} />
        {initial && <SelectField label="الحالة" options={Object.fromEntries(Object.entries(encroachmentStatus).map(([k, x]) => [k, x.label]))} {...form.bind("status")} />}
        <div className="span-2 field"><span className="field-label">درجة الخطورة</span>
          <div className="choice-grid" style={{ gridTemplateColumns: "repeat(3,1fr)" }}>
            {[["low", "منخفضة"], ["medium", "متوسطة"], ["high", "عالية"]].map(([k, l]) => <Choice key={k} name="severity" value={k} checked={form.values.severity === k} onChange={(x) => form.set("severity", x)} title={l} />)}
          </div>
        </div>
        <TextArea wrapClass="span-2" label="ملاحظات المتابعة" rows={2} {...form.bind("notes")} />
      </div>
    </Modal>
  );
}
