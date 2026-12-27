"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { FormActions, FormField, FormSection, PageHeader } from "@/components/workspace-ui";

export default function NewWaqfPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    window.setTimeout(() => { setSaving(false); setSuccess("تم حفظ بيانات الوقف كمسودة للمراجعة. رقم المرجع: WQ-00043"); }, 500);
  }

  return <><PageHeader eyebrow="إدارة الأوقاف / وقف جديد" title="تسجيل وقف جديد" description="أدخل البيانات الأساسية للوقف والواقف والناظر. ستبقى السجلات الجديدة قيد المراجعة حتى اعتماد الوثائق والبيانات." /><form className="form-page" onSubmit={submit}><FormSection title="البيانات الأساسية" description="تظهر هذه البيانات في سجل الوقف والتقارير الرسمية."><div className="form-grid"><FormField label="اسم الوقف"><input required placeholder="مثال: وقف النور التعليمي" /></FormField><FormField label="نوع الوقف"><select required defaultValue=""><option value="" disabled>اختر نوع الوقف</option><option>خيري</option><option>ذري</option><option>مشترك</option></select></FormField><FormField label="رقم الصك أو الحجة" hint="استخدم الرقم كما يظهر في الوثيقة الأصلية."><input required placeholder="مثال: 142 / 1445" /></FormField><FormField label="تاريخ إنشاء الوقف"><input type="date" /></FormField></div></FormSection><FormSection title="بيانات الواقف والناظر" description="اربط الوقف بالأشخاص المسؤولين عنه لتسهيل المتابعة والصلاحيات."><div className="form-grid"><FormField label="اسم الواقف"><input required placeholder="الاسم الكامل للواقف" /></FormField><FormField label="رقم هوية الواقف"><input placeholder="رقم الهوية أو الرقم المرجعي" /></FormField><FormField label="الناظر أو الوكيل"><select required defaultValue=""><option value="" disabled>اختر الناظر المسؤول</option><option>عبدالله القحطاني</option><option>محمد الحكيمي</option><option>إدارة الأوقاف</option></select></FormField><FormField label="ملاحظات"><input placeholder="ملاحظات إدارية مختصرة" /></FormField></div></FormSection>{success && <div className="form-success" role="status">✓ {success}<button type="button" onClick={() => router.push("/dashboard/waqfs")}>العودة إلى سجل الأوقاف</button></div>}{error && <div className="form-error" role="alert">{error}</div>}<FormActions submitting={saving} submit="حفظ الوقف للمراجعة" /></form></>;
}
