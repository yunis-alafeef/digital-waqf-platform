"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { Alert, Badge, Button, ButtonLink, Card, DL, ErrorState, PageHeader, PageSkeleton, StatusBadge, Switch, TextArea } from "@/components/ui";
import { post } from "@/lib/api";
import { date, relative } from "@/lib/format";
import { useForm, useQuery } from "@/lib/hooks";
import { requestStatus, requestTypes } from "@/lib/labels";
import type { Req } from "../page";

type Detail = Req & { allowed_transitions: string[]; attachments: { name: string; mime_type: string; size: number }[]; notes: { note_id: number; note: string; status_to?: string | null; is_public: boolean; created_at: string; author_name: string }[] };
const actionLabels: Record<string, { label: string; icon: Parameters<typeof Icon>[0]["name"]; variant: "primary" | "gold" | "danger" | "default" }> = { in_review: { label: "بدء المراجعة", icon: "eye", variant: "primary" }, accepted: { label: "قبول", icon: "check", variant: "gold" }, completed: { label: "إغلاق كمكتمل", icon: "checkCircle", variant: "primary" }, rejected: { label: "رفض", icon: "ban", variant: "danger" }, new: { label: "إعادة فتح", icon: "undo", variant: "default" } };

export default function RequestDetail() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useOverlay();
  const { data, loading, error, refetch } = useQuery<{ data: Detail }>(`/requests/${id}`);
  const [move, setMove] = useState<string | null>(null);
  const note = useForm({ note: "", is_public: false as boolean });
  if (loading && !data) return <PageSkeleton />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const r = data.data;
  const addNote = () => note.submit(async (v) => { await post(`/requests/${r.request_id}/notes`, v); note.reset(); toast({ tone: "success", title: v.is_public ? "أُرسلت الملاحظة لمقدم الطلب" : "تمت إضافة ملاحظة داخلية" }); refetch(); }, (v) => ({ note: v.note.trim().length < 2 ? "اكتب الملاحظة" : undefined }));
  return (
    <>
      <PageHeader eyebrow={`صندوق الطلبات · ${requestTypes[r.request_type]}`} title={r.subject} description={<><span className="mono">{r.reference_number}</span> · قُدم {relative(r.submitted_at)}</>}
        actions={<>{r.allowed_transitions.map((s) => <Button key={s} variant={actionLabels[s]?.variant} icon={actionLabels[s]?.icon} onClick={() => setMove(s)}>{actionLabels[s]?.label ?? s}</Button>)}
          {r.request_type === "rental" && r.request_status === "accepted" && <ButtonLink href={`/dashboard/contracts/new${r.property_id ? `?property_id=${r.property_id}` : ""}`} icon="contract">إنشاء عقد</ButtonLink>}</>} />
      <div className="grid split-side" style={{ gridTemplateColumns: "minmax(0,1fr) 320px", alignItems: "start" }}>
        <div className="stack">
          <Card title="تفاصيل الطلب" actions={<StatusBadge map={requestStatus} value={r.request_status} />}>
            <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.9 }}>{r.description}</p>
            {r.attachments?.length > 0 && <><hr className="divider" /><div className="row wrap gap-2">{r.attachments.map((a, i) => <a key={i} className="file-pill" style={{ flex: "1 1 220px" }} href={`/api/v1/requests/${r.request_id}/attachments/${i}`} target="_blank" rel="noreferrer"><span className="icon-tile gold"><Icon name="document" size={16} /></span><div className="meta"><strong>{a.name}</strong><span>{Math.round(a.size / 1024)} KB</span></div><Icon name="eye" size={16} /></a>)}</div></>}
          </Card>
          <Card title="المتابعة والملاحظات">
            <div className="timeline mb-4">
              <div className="tl-item"><strong>استلام الطلب</strong><p>{date(r.submitted_at, true)}</p></div>
              {r.notes.map((n) => <div key={n.note_id} className={`tl-item ${n.is_public ? "" : "muted"}`}><div className="row gap-2 wrap"><strong>{n.status_to ? `← ${requestStatus[n.status_to]?.label}` : "ملاحظة"}</strong>{n.is_public ? <Badge tone="info" plain>ظاهرة للمراجع</Badge> : <Badge plain>داخلية</Badge>}</div><p style={{ color: "var(--ink)" }}>{n.note}</p><time>{n.author_name} · {date(n.created_at, true)}</time></div>)}
            </div>
            <form className="stack-sm" onSubmit={(e) => { e.preventDefault(); void addNote(); }} noValidate>
              <TextArea label="إضافة ملاحظة" rows={2} {...note.bind("note")} />
              <div className="row-between wrap gap-2"><Switch checked={note.values.is_public} onChange={(x) => note.set("is_public", x)} label="إظهارها لمقدم الطلب في التتبع" /><Button type="submit" icon="send" loading={note.submitting}>إضافة</Button></div>
            </form>
          </Card>
        </div>
        <Card title="مقدم الطلب"><DL single items={[["الاسم", r.requester_name], ["الهاتف", <a key="p" className="mono" href={`tel:${r.requester_phone}`}>{r.requester_phone}</a>], ["الأصل", r.property_id ? <Link key="pr" className="gold" href={`/dashboard/properties/${r.property_id}`}>{r.property_name}</Link> : "—"], ["المعالج", r.handler_name], ["آخر تحديث", relative(r.updated_at)], ["المصدر", r.requester_user_id ? "حساب في البوابة" : "بدون حساب"]]} /></Card>
      </div>
      {move && <MoveModal r={r} to={move} onClose={() => setMove(null)} onDone={refetch} />}
    </>
  );
}

function MoveModal({ r, to, onClose, onDone }: { r: Detail; to: string; onClose: () => void; onDone: () => void }) {
  const { toast } = useOverlay();
  const form = useForm({ note: "", is_public: true as boolean });
  const submit = () => form.submit(async (v) => { await post(`/requests/${r.request_id}/status`, { status: to, note: v.note || undefined, is_public: v.is_public }); toast({ tone: "success", title: `أصبح الطلب: ${requestStatus[to]?.label}`, description: "أُشعر مقدم الطلب" }); onClose(); onDone(); }, (v) => ({ note: to === "rejected" && v.note.trim().length < 3 ? "سبب الرفض مطلوب" : undefined }));
  return (
    <Modal open onClose={onClose} title={`${actionLabels[to]?.label ?? ""} — ${r.reference_number}`} icon={actionLabels[to]?.icon} danger={to === "rejected"} onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel="تأكيد" variant={to === "rejected" ? "danger" : "primary"} />}>
      <div className="stack">
        {to === "rejected" && <Alert tone="warning">يجب ذكر سبب الرفض، ويصل لمقدم الطلب في صفحة التتبع.</Alert>}
        <TextArea label={to === "rejected" ? "سبب الرفض" : "ملاحظة (اختياري)"} required={to === "rejected"} rows={3} autoFocus {...form.bind("note")} />
        <Switch checked={form.values.is_public} onChange={(x) => form.set("is_public", x)} label="إظهار الملاحظة لمقدم الطلب" />
      </div>
    </Modal>
  );
}
