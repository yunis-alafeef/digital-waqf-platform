"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { Badge, Button, Card, EmptyState, ErrorState, Money, PageHeader, PageSkeleton, Progress, SelectField, TextArea, TextField } from "@/components/ui";
import { patch, post } from "@/lib/api";
import { useForm, useQuery } from "@/lib/hooks";
import { invalidateLookups, useLookups } from "@/lib/lookups";
import { useSession } from "@/lib/session";

type Condition = { condition_id: number; waqf_id: number; waqf_name: string; condition_title: string; condition_text: string; channel: string; priority_order: number; share_percentage?: string | null; fixed_amount?: string | null; document_title?: string | null; beneficiaries_count: number };

function Conditions() {
  const params = useSearchParams();
  const { can } = useSession();
  const lookups = useLookups();
  const [waqf, setWaqf] = useState(params.get("waqf_id") ?? "");
  const { data, loading, error, refetch } = useQuery<{ data: Condition[] }>("/conditions");
  const [modal, setModal] = useState<{ open: boolean; row?: Condition }>({ open: false });
  const groups = useMemo(() => {
    const m = new Map<number, Condition[]>();
    for (const c of data?.data ?? []) if (!waqf || String(c.waqf_id) === waqf) m.set(c.waqf_id, [...(m.get(c.waqf_id) ?? []), c]);
    return [...m.entries()];
  }, [data, waqf]);
  if (loading && !data) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <>
      <PageHeader eyebrow="المصارف والاستحقاق" title="شروط الواقفين ومصارف الريع" description="نصوص الشروط كما وردت في وثائق الوقف، ونسبة كل مصرف من صافي الريع وأولويته." actions={<>
        <select className="select" style={{ width: 220 }} value={waqf} onChange={(e) => setWaqf(e.target.value)}><option value="">كل الأوقاف</option>{lookups?.waqfs.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}</select>
        {can("beneficiaries.manage") && <Button variant="primary" icon="plus" onClick={() => setModal({ open: true })}>إضافة شرط</Button>}
      </>} />
      {groups.length === 0 ? <Card><EmptyState icon="scroll" title="لا توجد شروط مسجلة" /></Card> : <div className="stack stagger">{groups.map(([wid, list]) => {
        const pct = list.reduce((s, c) => s + Number(c.share_percentage ?? 0), 0);
        return (
          <Card key={wid} title={list[0].waqf_name} description={`${list.length} مصارف — مجموع النسب ${pct}٪`} actions={<div style={{ width: 160 }}><Progress value={pct} tone={pct > 100 ? "danger" : pct === 100 ? "success" : "navy"} /></div>}>
            <div className="grid grid-2">{list.map((c) => (
              <div key={c.condition_id} className="card card-pad" style={{ boxShadow: "none", background: "var(--ivory)" }}>
                <div className="row-between"><span className="row gap-2"><span className="icon-tile gold" style={{ width: 30, height: 30 }}><b className="num xs">{c.priority_order}</b></span><strong>{c.condition_title}</strong></span>
                  {Number(c.share_percentage) > 0 ? <Badge tone="gold">{Number(c.share_percentage)}٪</Badge> : <Badge tone="navy"><Money value={c.fixed_amount} /> ثابت</Badge>}</div>
                <blockquote className="small mt-3" style={{ margin: "12px 0 0", paddingInlineStart: 12, borderInlineStart: "3px solid var(--gold-400)", color: "var(--ink-2)", lineHeight: 1.9 }}>«{c.condition_text}»</blockquote>
                <div className="row-between xs muted mt-3"><span><Icon name="target" size={12} /> {c.channel} · {c.beneficiaries_count} مستفيد</span>{can("beneficiaries.manage") && <button className="btn btn-ghost btn-sm" onClick={() => setModal({ open: true, row: c })}><Icon name="edit" size={13} />تعديل</button>}</div>
              </div>
            ))}</div>
          </Card>
        );
      })}</div>}
      {modal.open && <ConditionModal row={modal.row} defaultWaqf={waqf} onClose={() => setModal({ open: false })} onSaved={refetch} />}
    </>
  );
}

function ConditionModal({ row, defaultWaqf, onClose, onSaved }: { row?: Condition; defaultWaqf: string; onClose: () => void; onSaved: () => void }) {
  const { toast } = useOverlay();
  const lookups = useLookups();
  const [kind, setKind] = useState(row && Number(row.fixed_amount) > 0 ? "fixed" : "percent");
  const form = useForm({ waqf_id: String(row?.waqf_id ?? defaultWaqf), condition_title: row?.condition_title ?? "", condition_text: row?.condition_text ?? "", channel: row?.channel ?? "", priority_order: String(row?.priority_order ?? 1), share_percentage: row?.share_percentage ? String(Number(row.share_percentage)) : "", fixed_amount: row?.fixed_amount ? String(Number(row.fixed_amount)) : "" });
  const submit = () => form.submit(async (v) => {
    const body = { ...v, waqf_id: Number(v.waqf_id), priority_order: Number(v.priority_order), share_percentage: kind === "percent" ? Number(v.share_percentage) : null, fixed_amount: kind === "fixed" ? Number(v.fixed_amount) : null };
    if (row) await patch(`/conditions/${row.condition_id}`, body); else await post("/conditions", body);
    invalidateLookups(); toast({ tone: "success", title: row ? "تم تحديث الشرط" : "تمت إضافة الشرط" }); onSaved(); onClose();
  });
  return (
    <Modal open onClose={onClose} title={row ? "تعديل شرط واقف" : "إضافة شرط واقف"} description="انقل نص الشرط حرفيًا من وثيقة الوقف" icon="scroll" size="lg" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} />}>
      <div className="form-grid">
        <SelectField label="الوقف" required placeholder="اختر" options={lookups?.waqfs ?? []} {...form.bind("waqf_id")} disabled={Boolean(row)} />
        <TextField label="الأولوية في الصرف" type="number" min={1} required {...form.bind("priority_order")} />
        <TextField label="عنوان الشرط" required placeholder="مثال: نفقة إمام المسجد" {...form.bind("condition_title")} />
        <TextField label="المصرف / الجهة" required placeholder="مثال: إمام ومؤذن الجامع" {...form.bind("channel")} />
        <TextArea wrapClass="span-2" label="نص الشرط" required rows={4} {...form.bind("condition_text")} />
        <div className="span-2 field"><span className="field-label">طريقة الاستحقاق</span><div className="tabs"><button type="button" className="tab" role="tab" aria-selected={kind === "percent"} onClick={() => setKind("percent")}>نسبة من الصافي</button><button type="button" className="tab" role="tab" aria-selected={kind === "fixed"} onClick={() => setKind("fixed")}>مقدار ثابت</button></div></div>
        {kind === "percent" ? <TextField label="النسبة" type="number" addon="٪" min={0} max={100} hint="مجموع نسب مصارف الوقف لا يتجاوز 100٪" {...form.bind("share_percentage")} /> : <TextField label="المقدار الثابت لكل فترة" type="number" addon="ر.ي" min={0} hint="يُخصم أولًا قبل المصارف النسبية" {...form.bind("fixed_amount")} />}
      </div>
    </Modal>
  );
}

export default function ConditionsPage() { return <Suspense><Conditions /></Suspense>; }
