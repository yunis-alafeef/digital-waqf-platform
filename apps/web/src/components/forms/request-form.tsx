"use client";

import { useState } from "react";
import { FileDrop } from "@/components/file-drop";
import { Icon } from "@/components/icons";
import { Alert, Button, SelectField, TextArea, TextField } from "@/components/ui";
import { fileToBase64, post } from "@/lib/api";
import { useForm } from "@/lib/hooks";
import { requestTypes } from "@/lib/labels";

const typeIcons: Record<string, Parameters<typeof Icon>[0]["name"]> = { rental: "contract", maintenance: "tool", entitlement: "heart", inquiry: "info", report: "alert", complaint: "mail" };
export const typeHints: Record<string, string> = { rental: "استئجار أرض أو عقار وقفي متاح", maintenance: "عطل أو ترميم في عقار تستأجره", entitlement: "طلب صرف استحقاق من ريع وقف", inquiry: "سؤال عام عن الأوقاف وإجراءاتها", report: "الإبلاغ عن تعدٍ على أرض وقفية", complaint: "شكوى على إجراء أو خدمة" };

export type RequestReceipt = { reference_number: string; submitted_at?: string };

/** نموذج تقديم طلب مشترك بين البوابة العامة ولوحة الموظفين. */
export function RequestForm({ endpoint, onDone, properties, initial }: { endpoint: "/portal/requests" | "/requests"; onDone: (r: RequestReceipt) => void; properties?: { value: string | number; label: string }[]; initial?: Partial<Record<"request_type" | "property_id" | "requester_name" | "requester_phone" | "subject", string>> }) {
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string>();
  const form = useForm({ request_type: initial?.request_type ?? "", subject: initial?.subject ?? "", description: "", requester_name: initial?.requester_name ?? "", requester_phone: initial?.requester_phone ?? "", property_id: initial?.property_id ?? "" });
  const v = form.values;
  const submit = () => form.submit(async (x) => {
    const attachments = await Promise.all(files.map(async (f) => ({ name: f.name, mime_type: f.type, size: f.size, data_base64: await fileToBase64(f) })));
    const res = await post<{ reference_number?: string; data?: { reference_number: string }; submitted_at?: string }>(endpoint, { ...x, property_id: x.property_id ? Number(x.property_id) : null, attachments });
    onDone({ reference_number: res.reference_number ?? res.data?.reference_number ?? "", submitted_at: res.submitted_at });
  }, (y) => ({ request_type: !y.request_type ? "اختر نوع الطلب" : undefined, subject: y.subject.trim().length < 5 ? "اكتب عنوانًا واضحًا (5 أحرف على الأقل)" : undefined, description: y.description.trim().length < 10 ? "اشرح طلبك في سطر على الأقل" : undefined, requester_name: y.requester_name.trim().length < 3 ? "الاسم مطلوب" : undefined, requester_phone: !/^(7[01378]\d{7}|0\d{6,8})$/.test(y.requester_phone.trim()) ? "رقم هاتف يمني صحيح مثل 77xxxxxxx" : undefined }));
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
      {form.formError && <Alert tone="danger">{form.formError}</Alert>}
      <div className="field"><span className="field-label">نوع الطلب <span className="req">*</span></span>
        <div className="type-grid">{Object.entries(requestTypes).map(([k, l]) => (
          <button type="button" key={k} className="type-card" aria-pressed={v.request_type === k} onClick={() => form.set("request_type", k)}>
            <span className="icon-tile"><Icon name={typeIcons[k]} size={18} /></span><strong>{l}</strong><span>{typeHints[k]}</span>
          </button>))}</div>
        {form.errors.request_type && <span className="field-error"><Icon name="alert" size={13} />{form.errors.request_type}</span>}
      </div>
      <div className="form-grid">
        <TextField label="الاسم الكامل" required autoComplete="name" {...form.bind("requester_name")} />
        <TextField label="رقم الهاتف" required inputMode="tel" autoComplete="tel" placeholder="77xxxxxxx" hint="ستحتاجه لتتبع الطلب" {...form.bind("requester_phone")} />
      </div>
      {properties && ["rental", "maintenance", "report"].includes(v.request_type) && <SelectField label="الأصل المعني (اختياري)" placeholder="—" options={properties} {...form.bind("property_id")} />}
      <TextField label="عنوان الطلب" required {...form.bind("subject")} />
      <TextArea label="التفاصيل" required rows={4} {...form.bind("description")} />
      <div className="field"><span className="field-label">مرفقات (اختياري، حتى 3 ملفات)</span>
        {files.map((f, i) => <FileDrop key={i} file={f} onFile={() => setFiles(files.filter((_, j) => j !== i))} />)}
        {files.length < 3 && <FileDrop file={null} error={fileError} onFile={(f, problem) => { if (problem) return setFileError(problem); if (f && f.size > 5 * 1024 * 1024) return setFileError("المرفق يتجاوز 5 ميجابايت"); setFileError(undefined); if (f) setFiles([...files, f]); }} />}
      </div>
      <Button type="submit" variant="gold" size="lg" block icon="send" loading={form.submitting}>إرسال الطلب</Button>
    </form>
  );
}
