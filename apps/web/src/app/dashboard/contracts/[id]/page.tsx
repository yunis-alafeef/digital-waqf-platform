"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ReceiptModal } from "@/components/forms/receipt-modal";
import { Icon } from "@/components/icons";
import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { ReportHead } from "@/components/sheet";
import { Alert, Button, Card, DL, EmptyState, ErrorState, Money, PageSkeleton, Progress, Ring, StatusBadge, Tabs, TextArea, TextField, Choice } from "@/components/ui";
import { ApiError, post } from "@/lib/api";
import { addYears, date, money, today } from "@/lib/format";
import { useForm, useQuery } from "@/lib/hooks";
import { invalidateLookups } from "@/lib/lookups";
import { contractStatus, frequencies, invoiceStatus, paymentMethods, propertyTypes } from "@/lib/labels";
import { useSession } from "@/lib/session";
import type { ContractRow, Summary } from "../page";

type Inv = { invoice_id: number; invoice_number: string; due_date: string; amount_due: string; amount_paid: string; remaining: string; status: string; days_overdue: number };
type Detail = ContractRow & { invoices: Inv[]; summary: Summary; contract_total: Summary; next_due: Inv | null; payments: { payment_id: number; receipt_number: string; invoice_id: number; amount_paid: string; payment_date: string; payment_method: string; payer_name: string }[]; history: { log_id: number; action: string; created_at: string; metadata?: { actor_name?: string } }[] };

export default function ContractDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { can } = useSession();
  const { toast, confirm } = useOverlay();
  const { data, loading, error, refetch } = useQuery<{ data: Detail }>(`/contracts/${id}`);
  const [tab, setTab] = useState<"schedule" | "payments" | "terms" | "print">("schedule");
  const [pay, setPay] = useState<Inv | null>(null);
  const [renew, setRenew] = useState(false);
  const [terminate, setTerminate] = useState(false);
  if (loading && !data) return <PageSkeleton />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const c = data.data;
  const s = c.summary;
  const canPay = can("finance.record");
  const activate = async () => {
    const r = await confirm({ title: "اعتماد العقد؟", description: "سيصبح العقد ساريًا ويُنشأ جدول الأقساط تلقائيًا، ويتحول الأصل إلى مؤجر.", confirmLabel: "اعتماد", icon: "check" });
    if (!r.confirmed) return;
    try { await post(`/contracts/${c.contract_id}/activate`); invalidateLookups(); toast({ tone: "success", title: "تم اعتماد العقد" }); refetch(); } catch (e) { toast({ tone: "error", title: "تعذر الاعتماد", description: e instanceof ApiError ? e.message : undefined }); }
  };
  return (
    <>
      <div className="profile-head no-print">
        <div className="ph-icon"><Icon name="contract" size={28} /></div>
        <div>
          <div className="row gap-2 wrap"><h1>{c.property_name}</h1><StatusBadge map={contractStatus} value={c.contract_status} /></div>
          <div className="ph-meta"><span className="mono">{c.contract_number}</span><span><Icon name="user" size={14} />{c.tenant_name}</span><span><Icon name="calendar" size={14} />{date(c.start_date)} — {date(c.end_date)}</span><span>{c.waqf_name}</span></div>
        </div>
        <div className="ph-actions">
          {c.contract_status === "draft" && can("contracts.approve") && <Button variant="gold" icon="check" onClick={activate}>اعتماد العقد</Button>}
          {["active", "expired"].includes(c.contract_status) && can("contracts.manage") && <Button icon="refresh" onClick={() => setRenew(true)}>تجديد</Button>}
          {["active", "draft"].includes(c.contract_status) && can("contracts.manage") && <Button icon="ban" onClick={() => setTerminate(true)}>{c.contract_status === "draft" ? "إلغاء" : "إنهاء"}</Button>}
          <Button icon="print" onClick={() => { setTab("print"); setTimeout(() => window.print(), 150); }}>طباعة</Button>
        </div>
        <div className="ph-stats">
          <div><strong><Money value={c.annual_rent} /></strong><span>الإيجار السنوي · {frequencies[c.payment_frequency]}</span></div>
          <div><strong><Money value={s.total_due} /></strong><span>المستحق حتى اليوم</span></div>
          <div><strong><Money value={s.collected} /></strong><span>المحصّل</span></div>
          <div><strong style={{ color: Number(s.remaining) > 0 ? "#f3a39a" : undefined }}><Money value={s.remaining} /></strong><span>المتبقي حتى اليوم</span></div>
        </div>
      </div>

      {c.contract_status === "terminated" && <div className="mb-4"><Alert tone="danger" title={`أُنهي العقد بتاريخ ${date(c.termination_date)}`}>{c.termination_reason}</Alert></div>}
      {s.overdue_count > 0 && <div className="mb-4 no-print"><Alert tone="warning" title={`${s.overdue_count} أقساط متأخرة`}>إجمالي المتأخر <b>{money(s.overdue)}</b>.</Alert></div>}

      <div className="grid split-side no-print" style={{ gridTemplateColumns: "minmax(0,1fr) 300px", alignItems: "start" }}>
        <div className="stack">
          <Tabs value={tab} onChange={setTab} items={[{ value: "schedule", label: `جدول الأقساط (${c.invoices.length})` }, { value: "payments", label: `سندات القبض (${c.payments.length})` }, { value: "terms", label: "البيانات والشروط" }, { value: "print", label: "نسخة العقد" }]} />
          {tab === "schedule" && <Card pad={false}>{c.invoices.length === 0 ? <EmptyState icon="calendar" title="لا يوجد جدول أقساط" description={c.contract_status === "draft" ? "يُنشأ الجدول تلقائيًا عند اعتماد العقد." : undefined} /> : (
            <div className="table-wrap"><table className="table"><thead><tr><th>القسط</th><th>الاستحقاق</th><th style={{ textAlign: "end" }}>المبلغ</th><th style={{ textAlign: "end" }}>المدفوع</th><th style={{ textAlign: "end" }}>المتبقي</th><th>الحالة</th><th /></tr></thead>
              <tbody>{c.invoices.map((i) => <tr key={i.invoice_id}><td className="mono small">{i.invoice_number}</td><td>{date(i.due_date)}{i.days_overdue > 0 && <div className="xs" style={{ color: "var(--danger)" }}>متأخر {i.days_overdue} يومًا</div>}</td><td style={{ textAlign: "end" }}><Money value={i.amount_due} /></td><td style={{ textAlign: "end" }}><Money value={i.amount_paid} /></td><td style={{ textAlign: "end" }}><b><Money value={i.remaining} /></b></td><td>{i.due_date > today() && i.status === "due" ? <span className="badge">قادم</span> : <StatusBadge map={invoiceStatus} value={i.status} />}</td>
                <td>{canPay && i.status !== "paid" && <Button size="sm" variant={i.status === "overdue" ? "gold" : "default"} icon="receipt" onClick={() => setPay(i)}>تحصيل</Button>}</td></tr>)}</tbody></table></div>)}</Card>}
          {tab === "payments" && <Card pad={false}>{c.payments.length === 0 ? <EmptyState icon="receipt" title="لا توجد سندات قبض بعد" /> : <div className="list">{c.payments.map((p) => <Link key={p.payment_id} className="list-item" href={`/dashboard/finance/receipts/${p.payment_id}`}><span className="icon-tile gold"><Icon name="receipt" size={16} /></span><span className="grow"><strong className="mono">{p.receipt_number}</strong><span>{date(p.payment_date)} · {paymentMethods[p.payment_method]} · {p.payer_name}</span></span><b><Money value={p.amount_paid} /></b></Link>)}</div>}</Card>}
          {tab === "terms" && <Card><DL items={[["الأصل", <Link key="p" href={`/dashboard/properties/${c.property_id}`} className="gold">{c.property_name}</Link>], ["نوع العقد", propertyTypes[c.property_type]], ["الوقف", c.waqf_name], ["المستأجر", c.tenant_name], ["الهاتف", <span key="ph" className="mono">{c.tenant_phone}</span>], ["معتمد من", c.approved_by_name], ["تجديد للعقد", c.renewed_from_id ? <Link key="r" className="gold" href={`/dashboard/contracts/${c.renewed_from_id}`}>عرض العقد السابق</Link> : "—"]]} /><hr className="divider" /><div className="small muted mb-2">الشروط</div><p style={{ whiteSpace: "pre-wrap" }}>{c.terms || "لا توجد شروط إضافية."}</p></Card>}
        </div>
        <div className="stack">
          <Card title="نسبة التحصيل"><div className="row gap-3"><Ring value={s.collection_rate} /><div className="small"><div>حتى اليوم</div><div className="muted">من إجمالي عقد <Money value={c.contract_total.total_due} /></div></div></div><div className="mt-3"><Progress value={Number(c.contract_total.total_due) ? (Number(c.contract_total.collected) / Number(c.contract_total.total_due)) * 100 : 0} /></div><div className="xs muted mt-1">المسدد من كامل مدة العقد</div></Card>
          {c.next_due && <Card title="القسط القادم"><div className="row-between"><span className="muted small">{date(c.next_due.due_date)}</span><b><Money value={c.next_due.remaining} /></b></div></Card>}
          <Card title="سجل العقد" pad={false}><div className="timeline" style={{ padding: 16 }}>{c.history.length === 0 ? <span className="muted small">لا يوجد سجل</span> : c.history.slice(0, 8).map((h) => <div key={h.log_id} className="tl-item"><strong>{({ create: "إنشاء", update: "تعديل", activate: "اعتماد", renew: "تجديد", terminate: "إنهاء" } as Record<string, string>)[h.action] ?? h.action}</strong><p>{h.metadata?.actor_name ?? ""} · {date(h.created_at, true)}</p></div>)}</div></Card>
        </div>
      </div>

      <div className={tab === "print" ? "mt-4" : "print-only"}>
        <div className="doc-sheet">
          <ReportHead title="عقد تأجير أصل وقفي" subtitle={c.waqf_name} reference={c.contract_number} />
          <p className="mb-4" style={{ lineHeight: 2 }}>إنه في يوم {date(c.start_date)} تم الاتفاق بين <b>مكتب الأوقاف</b> بصفته ناظرًا على <b>{c.waqf_name}</b> (طرف أول)، و<b>{c.tenant_name}</b> (طرف ثانٍ)، على تأجير الأصل الموقوف <b>{c.property_name}</b> ({propertyTypes[c.property_type]}) للمدة من <b>{date(c.start_date)}</b> إلى <b>{date(c.end_date)}</b>، بإيجار سنوي قدره <b>{money(c.annual_rent)}</b> يُسدد بشكل <b>{frequencies[c.payment_frequency]}</b>.</p>
          {c.terms && <><h3 className="mb-2">الشروط</h3><p style={{ whiteSpace: "pre-wrap", lineHeight: 2 }}>{c.terms}</p></>}
          <div className="signatures"><div>الطرف الأول</div><div>الطرف الثاني</div><div>الختم</div></div>
        </div>
      </div>

      {pay && <ReceiptModal invoice={{ ...pay, tenant_name: c.tenant_name }} onClose={() => setPay(null)} onSaved={refetch} />}
      {renew && <RenewModal c={c} onClose={() => setRenew(false)} onDone={(nid) => router.push(`/dashboard/contracts/${nid}`)} />}
      {terminate && <TerminateModal c={c} onClose={() => setTerminate(false)} onDone={refetch} />}
    </>
  );
}

function RenewModal({ c, onClose, onDone }: { c: ContractRow; onClose: () => void; onDone: (id: number) => void }) {
  const { toast } = useOverlay();
  const years = c.property_type === "agricultural" || c.property_type === "plot" ? 3 : 1;
  const form = useForm({ end_date: addYears(c.end_date, years), annual_rent: String(Number(c.annual_rent)), payment_frequency: c.payment_frequency });
  const submit = () => form.submit(async (v) => {
    const { data } = await post<{ data: { contract_id: number; contract_number: string; contract_status: string } }>(`/contracts/${c.contract_id}/renew`, { ...v, annual_rent: Number(v.annual_rent) });
    invalidateLookups();
    toast({ tone: "success", title: "تم تجديد العقد", description: data.contract_status === "active" ? "العقد الجديد ساري" : "بانتظار الاعتماد", reference: data.contract_number });
    onClose(); onDone(data.contract_id);
  });
  return (
    <Modal open onClose={onClose} title="تجديد العقد" description={`يبدأ التجديد من ${date(c.end_date)}`} icon="refresh" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel="تجديد" />}>
      <div className="stack">
        <div className="form-grid"><TextField label="نهاية التجديد" type="date" required {...form.bind("end_date")} /><TextField label="الإيجار السنوي الجديد" type="number" addon="ر.ي" required {...form.bind("annual_rent")} /></div>
        <div className="choice-grid" style={{ gridTemplateColumns: "repeat(4,minmax(0,1fr))" }}>{Object.entries(frequencies).map(([k, l]) => <Choice key={k} name="rf" value={k} title={l} checked={form.values.payment_frequency === k} onChange={(x) => form.set("payment_frequency", x)} />)}</div>
      </div>
    </Modal>
  );
}

function TerminateModal({ c, onClose, onDone }: { c: ContractRow; onClose: () => void; onDone: () => void }) {
  const { toast } = useOverlay();
  const form = useForm({ termination_date: today(), termination_reason: "" });
  const submit = () => form.submit(async (v) => {
    await post(`/contracts/${c.contract_id}/terminate`, v);
    invalidateLookups();
    toast({ tone: "success", title: c.contract_status === "draft" ? "تم إلغاء المسودة" : "تم إنهاء العقد", description: "أُلغيت الأقساط اللاحقة غير المسددة" });
    onClose(); onDone();
  }, (x) => ({ termination_reason: x.termination_reason.trim().length < 5 ? "اذكر سبب الإنهاء" : undefined }));
  return (
    <Modal open onClose={onClose} title={c.contract_status === "draft" ? "إلغاء مسودة العقد" : "إنهاء العقد"} icon="alert" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel="تأكيد الإنهاء" variant="danger" />}>
      <div className="stack">
        <Alert tone="warning">تُلغى الأقساط غير المسددة التي يحل موعدها بعد تاريخ الإنهاء، وتبقى المتأخرات السابقة مستحقة على المستأجر.</Alert>
        <TextField label="تاريخ الإنهاء" type="date" required {...form.bind("termination_date")} />
        <TextArea label="سبب الإنهاء" required rows={3} {...form.bind("termination_reason")} />
      </div>
    </Modal>
  );
}
