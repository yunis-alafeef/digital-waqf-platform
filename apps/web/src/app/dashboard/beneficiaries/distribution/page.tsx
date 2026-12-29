"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { useOverlay } from "@/components/overlay";
import { Alert, Button, Card, EmptyState, Money, PageHeader, SelectField, TextField } from "@/components/ui";
import { post } from "@/lib/api";
import { useForm } from "@/lib/hooks";
import { useLookups } from "@/lib/lookups";

type Preview = { period: { revenue: string; expense: string; net: string }; available: string; allocated: string; unallocated: string; lines: { entitlement_id: number; beneficiary_name: string; condition_title: string; amount: string }[]; conditions: { condition_id: number; condition_title: string; pot: string; beneficiaries: number }[]; warnings: string[] };
const year = new Date().getFullYear();

export default function DistributionPage() {
  const router = useRouter();
  const { toast } = useOverlay();
  const lookups = useLookups();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [saving, setSaving] = useState(false);
  const form = useForm({ waqf_id: "", period_start: `${year}-01-01`, period_end: `${year}-12-31`, available_amount: "" });
  const body = () => ({ ...form.values, waqf_id: Number(form.values.waqf_id), available_amount: form.values.available_amount === "" ? null : Number(form.values.available_amount) });
  const compute = () => form.submit(async () => { const { data } = await post<{ data: Preview }>("/distribution/preview", body()); setPreview(data); }, (v) => ({ waqf_id: !v.waqf_id ? "اختر الوقف" : undefined }));
  const save = async () => {
    setSaving(true);
    try { const { data } = await post<{ data: { run_id: number; run_number: string } }>("/distribution/runs", body()); toast({ tone: "success", title: "تم إنشاء كشف التوزيع", description: "بانتظار اعتماد الناظر", reference: data.run_number }); router.push(`/dashboard/beneficiaries/runs/${data.run_id}`); }
    catch (e) { toast({ tone: "error", title: "تعذر إنشاء الكشف", description: (e as Error).message }); }
    finally { setSaving(false); }
  };
  return (
    <>
      <PageHeader eyebrow="المصارف والاستحقاق" title="احتساب توزيع الريع" description="يُحتسب نصيب كل مصرف وفق شروط الواقف: المقادير الثابتة أولًا ثم النسب من المتبقي، ثم يُوزع نصيب المصرف على مستفيديه." />
      <div className="grid split-side" style={{ gridTemplateColumns: "360px minmax(0,1fr)", alignItems: "start" }}>
        <Card title="معايير الاحتساب">
          <form className="stack" onSubmit={(e) => { e.preventDefault(); void compute(); }} noValidate>
            {form.formError && <Alert tone="danger">{form.formError}</Alert>}
            <SelectField label="الوقف" required placeholder="اختر الوقف" options={lookups?.waqfs ?? []} {...form.bind("waqf_id")} onChange={(e) => { form.set("waqf_id", e.target.value); setPreview(null); }} />
            <div className="form-grid"><TextField label="من" type="date" {...form.bind("period_start")} /><TextField label="إلى" type="date" {...form.bind("period_end")} /></div>
            <TextField label="المبلغ المتاح (اختياري)" type="number" addon="ر.ي" hint="اتركه فارغًا ليُحتسب صافي الريع للفترة تلقائيًا" {...form.bind("available_amount")} />
            <Button type="submit" variant="primary" block icon="split" loading={form.submitting}>احتساب المعاينة</Button>
          </form>
        </Card>
        {!preview ? <Card><EmptyState icon="split" title="اختر الوقف والفترة" description="ستظهر هنا معاينة التوزيع قبل إنشاء الكشف واعتماده." /></Card> : (
          <div className="stack">
            <div className="grid grid-4 stagger">
              <div className="card stat"><span className="stat-label">إيرادات الفترة</span><div className="stat-value"><Money value={preview.period.revenue} /></div></div>
              <div className="card stat"><span className="stat-label">مصروفات الفترة</span><div className="stat-value"><Money value={preview.period.expense} /></div></div>
              <div className="card stat stat-dark" style={{ background: "var(--navy-900)", color: "#fff" }}><span className="stat-label" style={{ color: "#a9b8cc" }}>المتاح للتوزيع</span><div className="stat-value" style={{ color: "var(--gold-400)" }}><Money value={preview.available} /></div></div>
              <div className="card stat"><span className="stat-label">غير موزع</span><div className="stat-value"><Money value={preview.unallocated} /></div></div>
            </div>
            {preview.warnings.map((w) => <Alert key={w} tone="warning">{w}</Alert>)}
            <Card title="أنصبة المصارف" pad={false}><div className="list">{preview.conditions.map((c) => <div key={c.condition_id} className="list-item"><span className="icon-tile gold"><Icon name="target" size={16} /></span><span className="grow"><strong>{c.condition_title}</strong><span>{c.beneficiaries} مستفيد</span></span><b><Money value={c.pot} /></b></div>)}</div></Card>
            <Card title="استحقاق المستفيدين" pad={false} footer={<div className="row-between w-full"><span className="small">الإجمالي الموزع: <b><Money value={preview.allocated} /></b></span><Button variant="gold" icon="check" loading={saving} disabled={!preview.lines.length} onClick={save}>إنشاء كشف التوزيع</Button></div>}>
              {preview.lines.length === 0 ? <EmptyState icon="heart" title="لا يوجد مستفيدون مرتبطون بمصارف هذا الوقف" /> : <div className="table-wrap"><table className="table"><thead><tr><th>المستفيد</th><th>المصرف</th><th style={{ textAlign: "end" }}>المبلغ</th></tr></thead><tbody>{preview.lines.map((l) => <tr key={l.entitlement_id}><td><b>{l.beneficiary_name}</b></td><td className="small">{l.condition_title}</td><td style={{ textAlign: "end" }}><Money value={l.amount} /></td></tr>)}</tbody></table></div>}
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
