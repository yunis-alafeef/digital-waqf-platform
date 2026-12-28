"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { WaqifModal } from "@/components/forms/waqif-modal";
import { WaqfBasicFields, WaqfTypeChoice, emptyWaqf, waqfPayload, type WaqfValues } from "@/components/forms/waqf-fields";
import { Icon } from "@/components/icons";
import { useOverlay } from "@/components/overlay";
import { Alert, Button, Card, PageHeader } from "@/components/ui";
import { post } from "@/lib/api";
import { useForm } from "@/lib/hooks";
import { invalidateLookups, useLookups } from "@/lib/lookups";
import { waqfTypes } from "@/lib/labels";

export default function NewWaqfPage() {
  const router = useRouter();
  const { toast } = useOverlay();
  const lookups = useLookups();
  const [waqifOpen, setWaqifOpen] = useState(false);
  const form = useForm<WaqfValues>(emptyWaqf);
  const v = form.values;
  const submit = () => form.submit(async (values) => {
    const { data } = await post<{ data: { waqf_id: number; code: string } }>("/waqfs", waqfPayload(values));
    invalidateLookups();
    toast({ tone: "success", title: "تم تسجيل الوقف بنجاح", description: "أصبح الوقف قيد المراجعة؛ أضف أصوله ووثائقه الآن.", reference: data.code });
    router.push(`/dashboard/waqfs/${data.waqf_id}`);
  }, (x) => ({ waqf_name: x.waqf_name.trim().length < 3 ? "اسم الوقف مطلوب (3 أحرف على الأقل)" : undefined }));

  return (
    <>
      <PageHeader eyebrow="الأوقاف ← إضافة" title="تسجيل وقف جديد" description="أدخل البيانات الأساسية كما وردت في وثيقة الوقف. يمكنك إضافة الأصول والوثائق والشروط بعد الحفظ." />
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        <div className="grid grid-main">
          <Card>
            {form.formError && <div className="mb-4"><Alert tone="danger">{form.formError}</Alert></div>}
            <div className="form-section">
              <div className="form-section-title"><span>1</span>نوع الوقف</div>
              <WaqfTypeChoice form={form} />
            </div>
            <div className="form-section">
              <div className="form-section-title"><span>2</span>البيانات الأساسية والإدارة</div>
              <WaqfBasicFields form={form} lookups={lookups} onAddWaqif={() => setWaqifOpen(true)} />
            </div>
          </Card>
          <div className="stack" style={{ alignSelf: "start", position: "sticky", top: 84 }}>
            <Card title="ملخص قبل الحفظ">
              <div className="summary-box">
                <div className="row-between"><span className="muted">الاسم</span><b className="truncate" style={{ maxWidth: 180 }}>{v.waqf_name || "—"}</b></div>
                <div className="row-between"><span className="muted">النوع</span><b>{waqfTypes[v.waqf_type]}</b></div>
                <div className="row-between"><span className="muted">الواقف</span><b>{lookups?.waqifs.find((w) => String(w.value) === v.waqif_id)?.label ?? "—"}</b></div>
                <div className="row-between"><span className="muted">الناظر</span><b>{lookups?.nazirs.find((w) => String(w.value) === v.nazir_user_id)?.label ?? "الإدارة"}</b></div>
                <div className="row-between"><span className="muted">المديرية</span><b>{v.district || "—"}</b></div>
              </div>
              <div className="mt-4"><Alert tone="gold" icon="info">يُسجَّل الوقف بحالة «قيد المراجعة» حتى يعتمده المختص، ويُحفظ الإجراء في سجل التدقيق.</Alert></div>
              <div className="stack mt-4">
                <Button type="submit" variant="primary" size="lg" block icon="check" loading={form.submitting}>حفظ الوقف</Button>
                <Button variant="ghost" block onClick={() => router.back()}>إلغاء</Button>
              </div>
            </Card>
            <Card><div className="row gap-3"><span className="icon-tile gold"><Icon name="sparkle" size={17} /></span><p className="small muted" style={{ margin: 0 }}>بعد الحفظ ستنتقل إلى ملف الوقف لإضافة الأصول ورفع الوثائق وتحديد شروط الواقف ومصارف الريع.</p></div></Card>
          </div>
        </div>
      </form>
      <WaqifModal open={waqifOpen} onClose={() => setWaqifOpen(false)} onSaved={(w) => form.set("waqif_id", String(w.waqif_id))} />
    </>
  );
}
