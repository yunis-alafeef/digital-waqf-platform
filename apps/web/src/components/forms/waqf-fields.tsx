"use client";

import { Choice, SelectField, TextArea, TextField } from "@/components/ui";
import type { useForm } from "@/lib/hooks";
import type { Lookups } from "@/lib/lookups";

export const districts = ["إب المدينة", "الظهار", "المشنة", "جبلة", "ذي السفال", "يريم", "السياني", "بعدان", "العدين", "القفر", "حبيش", "النادرة", "السدة", "الرضمة", "المخادر", "حزم العدين", "فرع العدين", "مذيخرة", "الشعر", "ريف إب"];

export type WaqfValues = { waqf_name: string; waqf_type: string; deed_number: string; waqif_id: string; nazir_user_id: string; district: string; established_at: string; description: string; status: string };
export const emptyWaqf: WaqfValues = { waqf_name: "", waqf_type: "charitable", deed_number: "", waqif_id: "", nazir_user_id: "", district: "", established_at: "", description: "", status: "under_review" };
export const waqfPayload = (v: WaqfValues) => ({ ...v, waqif_id: v.waqif_id ? Number(v.waqif_id) : null, nazir_user_id: v.nazir_user_id || null, established_at: v.established_at || null });

export function WaqfTypeChoice({ form }: { form: ReturnType<typeof useForm<WaqfValues>> }) {
  return (
    <div className="choice-grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))" }}>
      <Choice name="waqf_type" value="charitable" checked={form.values.waqf_type === "charitable"} onChange={(v) => form.set("waqf_type", v)} title="خيري" description="لجهات البر العامة" icon="heart" />
      <Choice name="waqf_type" value="family" checked={form.values.waqf_type === "family"} onChange={(v) => form.set("waqf_type", v)} title="ذري (أهلي)" description="لذرية الواقف" icon="users" />
      <Choice name="waqf_type" value="joint" checked={form.values.waqf_type === "joint"} onChange={(v) => form.set("waqf_type", v)} title="مشترك" description="خيري وذري معًا" icon="split" />
    </div>
  );
}

export function WaqfBasicFields({ form, lookups, onAddWaqif, withStatus }: { form: ReturnType<typeof useForm<WaqfValues>>; lookups: Lookups | null; onAddWaqif?: () => void; withStatus?: boolean }) {
  return (
    <div className="form-grid">
      <TextField wrapClass="span-2" label="اسم الوقف" required placeholder="مثال: وقف الجامع الكبير بإب" {...form.bind("waqf_name")} />
      <TextField label="رقم وثيقة الوقف" dir="ltr" placeholder="WD-1385-021" {...form.bind("deed_number")} />
      <TextField label="تاريخ الإنشاء" type="date" {...form.bind("established_at")} />
      <div className="field">
        <div className="row-between"><label className="field-label" htmlFor="waqif">الواقف</label>{onAddWaqif && <button type="button" className="btn btn-ghost btn-sm" onClick={onAddWaqif}>+ واقف جديد</button>}</div>
        <select id="waqif" className="select" value={form.values.waqif_id} onChange={(e) => form.set("waqif_id", e.target.value)}>
          <option value="">— غير محدد —</option>
          {lookups?.waqifs.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}
        </select>
      </div>
      <SelectField label="الناظر / الوكيل" placeholder="إدارة الأوقاف مباشرة" options={lookups?.nazirs ?? []} {...form.bind("nazir_user_id")} />
      <SelectField label="المديرية" placeholder="اختر المديرية" options={districts.map((d) => ({ value: d, label: d }))} {...form.bind("district")} />
      {withStatus && <SelectField label="الحالة" options={{ active: "نشط", under_review: "قيد المراجعة", inactive: "معطل" }} {...form.bind("status")} />}
      <TextArea wrapClass="span-2" label="الوصف وحدود الوقف" rows={4} placeholder="وصف مختصر للوقف ومكوناته ومصارفه كما وردت في الوثيقة" {...form.bind("description")} />
    </div>
  );
}
