"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { TenantModal } from "@/components/forms/tenant-modal";
import { Icon } from "@/components/icons";
import { useOverlay } from "@/components/overlay";
import { Alert, Button, Card, Choice, DL, Money, PageHeader, SelectField, Switch, TextArea, TextField } from "@/components/ui";
import { post } from "@/lib/api";
import { addYears, date, money, today } from "@/lib/format";
import { useForm } from "@/lib/hooks";
import { invalidateLookups, useLookups } from "@/lib/lookups";
import { frequencies, propertyStatus, propertyTypes } from "@/lib/labels";
import { useSession } from "@/lib/session";

const months: Record<string, number> = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12 };
/** المدة الافتراضية وفق دراسة الحالة: الزراعي والعرصات ثلاث سنوات، والمعمور والمحلات والاستثماري سنة. */
const defaultYears = (type?: string) => (type === "agricultural" || type === "plot" ? 3 : 1);

function schedule(start: string, end: string, annual: number, freq: string) {
  const step = months[freq] ?? 12;
  const out: { due: string; amount: number }[] = [];
  if (!start || !end || !(annual > 0)) return out;
  const d = new Date(`${start}T00:00:00Z`);
  while (d.toISOString().slice(0, 10) < end && out.length < 240) { out.push({ due: d.toISOString().slice(0, 10), amount: (annual * step) / 12 }); d.setUTCMonth(d.getUTCMonth() + step); }
  return out;
}

const steps = ["الأصل", "المستأجر", "المدة والقيمة", "المراجعة"];

function NewContract() {
  const router = useRouter();
  const params = useSearchParams();
  const { can } = useSession();
  const { toast } = useOverlay();
  const lookups = useLookups();
  const [step, setStep] = useState(0);
  const [tenantModal, setTenantModal] = useState(false);
  const [activate, setActivate] = useState(can("contracts.approve"));
  const start = today();
  const form = useForm({ property_id: params.get("property_id") ?? "", tenant_id: "", start_date: start, end_date: addYears(start, 1), annual_rent: "", payment_frequency: "monthly", terms: "" });
  const v = form.values;
  const property = lookups?.properties.find((p) => String(p.value) === v.property_id);
  const tenant = lookups?.tenants.find((t) => String(t.value) === v.tenant_id);
  const plan = useMemo(() => schedule(v.start_date, v.end_date, Number(v.annual_rent), v.payment_frequency), [v.start_date, v.end_date, v.annual_rent, v.payment_frequency]);
  const total = plan.reduce((s, p) => s + p.amount, 0);

  const validate = (i: number) => {
    const e: Record<string, string | undefined> = {};
    if (i === 0 && !v.property_id) e.property_id = "اختر الأصل";
    if (i === 0 && property?.status === "maintenance") e.property_id = "الأصل تحت الصيانة ولا يمكن تأجيره";
    if (i === 1 && !v.tenant_id) e.tenant_id = "اختر المستأجر أو أضف مستأجرًا جديدًا";
    if (i === 2) { if (!(Number(v.annual_rent) > 0)) e.annual_rent = "أدخل قيمة الإيجار السنوي"; if (v.end_date <= v.start_date) e.end_date = "النهاية يجب أن تكون بعد البداية"; }
    const has = Object.values(e).some(Boolean);
    if (has) form.setErrors(e);
    return !has;
  };
  const next = () => { if (validate(step)) setStep((s) => Math.min(3, s + 1)); };
  const submit = () => form.submit(async (x) => {
    const { data } = await post<{ data: { contract_id: number; contract_number: string; contract_status: string } }>("/contracts", { ...x, property_id: Number(x.property_id), tenant_id: Number(x.tenant_id), annual_rent: Number(x.annual_rent), terms: x.terms || null, activate });
    invalidateLookups();
    toast({ tone: "success", title: data.contract_status === "active" ? "تم إنشاء العقد واعتماده" : "تم حفظ العقد كمسودة", description: data.contract_status === "active" ? `وأُنشئ جدول ${plan.length} قسطًا` : "بانتظار اعتماد مدير العقود", reference: data.contract_number });
    router.push(`/dashboard/contracts/${data.contract_id}`);
  });
  const pickProperty = (id: string) => { const p = lookups?.properties.find((x) => String(x.value) === id); form.set("property_id", id); if (p) { form.set("end_date", addYears(v.start_date, defaultYears(p.type))); form.set("payment_frequency", p.type === "agricultural" ? "annual" : "monthly"); } };

  return (
    <>
      <PageHeader eyebrow="العقود ← عقد جديد" title="إنشاء عقد تأجير" description="أربع خطوات: الأصل، المستأجر، المدة والقيمة، ثم مراجعة جدول الأقساط قبل الحفظ." />
      <div className="steps" role="list">{steps.map((s, i) => <button key={s} type="button" className={i === step ? "current" : i < step ? "done" : ""} onClick={() => i < step && setStep(i)}>{s}</button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); if (step < 3) next(); else void submit(); }} noValidate>
        <div className="grid split-side" style={{ gridTemplateColumns: "minmax(0,1fr) 340px", alignItems: "start" }}>
          <Card key={step} className="fade-in">
            {form.formError && <div className="mb-4"><Alert tone="danger">{form.formError}</Alert></div>}
            {step === 0 && <div className="stack">
              <SelectField label="الأصل المراد تأجيره" required placeholder="اختر الأصل" options={(lookups?.properties ?? []).map((p) => ({ value: p.value, label: `${p.label} — ${propertyTypes[p.type] ?? ""} (${propertyStatus[p.status]?.label ?? p.status})` }))} {...form.bind("property_id")} onChange={(e) => pickProperty(e.target.value)} />
              {property && <Alert tone={property.status === "vacant" ? "success" : property.status === "maintenance" ? "danger" : "warning"}>{property.status === "vacant" ? "الأصل شاغر ومتاح للتأجير." : property.status === "maintenance" ? "الأصل تحت الصيانة حاليًا." : "الأصل مؤجر حاليًا — سيُرفض العقد إن تعارضت فترته مع العقد الساري."} المدة الافتراضية لهذا النوع {defaultYears(property.type) === 3 ? "ثلاث سنوات" : "سنة واحدة"}.</Alert>}
            </div>}
            {step === 1 && <div className="stack">
              <SelectField label="المستأجر" required placeholder="اختر المستأجر" options={(lookups?.tenants ?? []).map((t) => ({ value: t.value, label: `${t.label} — ${t.phone}` }))} {...form.bind("tenant_id")} />
              <Button variant="ghost" icon="plus" onClick={() => setTenantModal(true)}>مستأجر غير مسجل؟ أضفه الآن</Button>
            </div>}
            {step === 2 && <div className="stack">
              <div className="form-grid">
                <TextField label="تاريخ البداية" type="date" required {...form.bind("start_date")} onChange={(e) => { form.set("start_date", e.target.value); form.set("end_date", addYears(e.target.value, defaultYears(property?.type))); }} />
                <TextField label="تاريخ النهاية" type="date" required {...form.bind("end_date")} />
              </div>
              <TextField label="الإيجار السنوي" required type="number" inputMode="decimal" addon="ر.ي" {...form.bind("annual_rent")} />
              <div className="field"><span className="field-label">دورية السداد</span>
                <div className="choice-grid" style={{ gridTemplateColumns: "repeat(4,minmax(0,1fr))" }}>{Object.entries(frequencies).map(([k, l]) => <Choice key={k} name="freq" value={k} checked={v.payment_frequency === k} onChange={(x) => form.set("payment_frequency", x)} title={l} description={Number(v.annual_rent) > 0 ? money((Number(v.annual_rent) * months[k]) / 12) : undefined} />)}</div>
              </div>
              <TextArea label="شروط إضافية" rows={3} placeholder="مثل: الصيانة البسيطة على المستأجر، يمنع التأجير من الباطن…" {...form.bind("terms")} />
            </div>}
            {step === 3 && <div className="stack">
              <DL items={[["الأصل", property?.label], ["المستأجر", tenant?.label], ["المدة", `${date(v.start_date)} — ${date(v.end_date)}`], ["الإيجار السنوي", <Money key="r" value={v.annual_rent} />], ["الدورية", frequencies[v.payment_frequency]], ["عدد الأقساط", plan.length]]} />
              <div className="table-wrap" style={{ maxHeight: 300 }}><table className="table"><thead><tr><th>#</th><th>تاريخ الاستحقاق</th><th style={{ textAlign: "end" }}>المبلغ</th></tr></thead><tbody>{plan.map((p, i) => <tr key={p.due}><td className="num">{i + 1}</td><td>{date(p.due)}</td><td style={{ textAlign: "end" }}><Money value={p.amount} /></td></tr>)}</tbody></table></div>
              {can("contracts.approve") ? <Switch checked={activate} onChange={setActivate} label="اعتماد العقد فورًا وإنشاء جدول الأقساط" /> : <Alert tone="info">سيُحفظ العقد كمسودة حتى يعتمده مدير العقود.</Alert>}
            </div>}
          </Card>
          <Card title="ملخص العقد" className="sticky-side">
            <div className="stack-sm small">
              <div className="row gap-2"><Icon name="building" size={15} /><span className="grow muted">الأصل</span><b>{property?.label ?? "—"}</b></div>
              <div className="row gap-2"><Icon name="user" size={15} /><span className="grow muted">المستأجر</span><b>{tenant?.label ?? "—"}</b></div>
              <div className="row gap-2"><Icon name="calendar" size={15} /><span className="grow muted">الأقساط</span><b>{plan.length || "—"}</b></div>
              <hr className="divider" />
              <div className="row-between"><span className="muted">إجمالي قيمة العقد</span><b className="gold" style={{ fontSize: "1.2rem" }}><Money value={total} /></b></div>
            </div>
          </Card>
        </div>
        <div className="sticky-actions">
          {step > 0 ? <Button variant="ghost" icon="chevronRight" onClick={() => setStep(step - 1)}>السابق</Button> : <Button variant="ghost" onClick={() => router.back()}>إلغاء</Button>}
          {step < 3 ? <Button type="submit" variant="primary" size="lg">التالي</Button> : <Button type="submit" variant="gold" size="lg" icon="check" loading={form.submitting}>{activate ? "إنشاء واعتماد العقد" : "حفظ كمسودة"}</Button>}
        </div>
      </form>
      {tenantModal && <TenantModal onClose={() => setTenantModal(false)} onSaved={(t) => setTimeout(() => form.set("tenant_id", String(t.tenant_id)), 400)} />}
    </>
  );
}

export default function NewContractPage() { return <Suspense><NewContract /></Suspense>; }
