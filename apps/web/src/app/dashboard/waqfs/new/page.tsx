"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { FormActions, FormField, FormSection, PageHeader } from "@/components/workspace-ui";

export default function NewWaqfPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaving(true);
    const form = new FormData(event.currentTarget);
    const label = String(form.get("waqf_type") ?? "");
    const waqfType = label === "ذري" ? "family" : label === "مشترك" ? "joint" : "charitable";
    try { const result = await apiFetch<{ data: { waqf_id: number } }>("/api/v1/waqfs", { method: "POST", body: JSON.stringify({ waqf_name: form.get("waqf_name"), waqf_type: waqfType, deed_number: form.get("deed_number") }) }); setSuccess(`تم حفظ الوقف بنجاح. رقم السجل: WQ-${String(result.data.waqf_id).padStart(5, "0")}`); }
    catch { setError("تعذر الحفظ حاليًا. تحقق من اتصال الخادم ثم حاول مرة أخرى."); }
    finally { setSaving(false); }
  }
  return <><PageHeader eyebrow="إدارة الأوقاف / وقف جديد" title="تسجيل وقف جديد" description="أدخل البيانات الأساسية للوقف والوثيقة المرجعية. سيبقى السجل في حالة مراجعة حتى اكتمال الاعتماد." /><form className="form-page" onSubmit={submit}>
    <FormSection title="البيانات الأساسية" description="البيانات التي ستظهر في سجل الوقف والتقارير الرسمية."><div className="form-grid"><FormField label="اسم الوقف"><input name="waqf_name" required placeholder="مثال: وقف النور التعليمي" /></FormField><FormField label="نوع الوقف"><select name="waqf_type" required defaultValue=""><option value="" disabled>اختر نوع الوقف</option><option>خيري</option><option>ذري</option><option>مشترك</option></select></FormField><FormField label="رقم الصك أو الحجة"><input name="deed_number" required placeholder="مثال: 142 / 1445" /></FormField><FormField label="تاريخ إنشاء الوقف"><input name="established_at" type="date" /></FormField></div></FormSection>
    <FormSection title="بيانات الواقف والناظر" description="اربط الوقف بالمسؤول عنه لتسهيل المتابعة والصلاحيات لاحقًا."><div className="form-grid"><FormField label="اسم الواقف"><input name="waqif_name" placeholder="الاسم الكامل للواقف" /></FormField><FormField label="رقم الهوية"><input name="waqif_id_number" placeholder="رقم الهوية أو المرجع" /></FormField><FormField label="الناظر أو الوكيل"><select name="nazir" defaultValue=""><option value="">اختر الناظر المسؤول</option><option>عبدالله القحطاني</option><option>محمد الحكيمي</option><option>إدارة الأوقاف</option></select></FormField><FormField label="ملاحظات"><input name="notes" placeholder="ملاحظات إدارية مختصرة" /></FormField></div></FormSection>
    {success && <div className="form-success" role="status">✓ {success}<button type="button" onClick={() => router.push("/dashboard/waqfs")}>العودة إلى سجل الأوقاف</button></div>}{error && <div className="form-error" role="alert">{error}</div>}<FormActions submitting={saving} submit="حفظ الوقف للمراجعة" />
  </form></>;
}
