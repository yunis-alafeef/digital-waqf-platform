"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { Alert, Badge, Button, Card, DL, EmptyState, ErrorState, PageSkeleton, SelectField, StatusBadge, TextArea, TextField } from "@/components/ui";
import { ApiError, patch, post } from "@/lib/api";
import { bytes, date, relative } from "@/lib/format";
import { useForm, useQuery } from "@/lib/hooks";
import { actions, docStatus, docTypes } from "@/lib/labels";
import { useSession } from "@/lib/session";
import type { DocRow } from "../page";

type Detail = DocRow & { history: { log_id: number; action_type: string; created_at: string; actor_name?: string | null }[] };

function Preview({ doc }: { doc: Detail }) {
  const [state, setState] = useState<{ url?: string; error?: string; loading: boolean }>({ loading: true });
  useEffect(() => {
    let url: string | undefined;
    fetch(`/api/v1/documents/${doc.document_id}/file`, { credentials: "include" }).then(async (r) => {
      if (!r.ok) { const b = await r.json().catch(() => ({})); setState({ loading: false, error: b.message ?? "تعذر تحميل الملف" }); return; }
      url = URL.createObjectURL(await r.blob()); setState({ url, loading: false });
    }).catch(() => setState({ loading: false, error: "تعذر الاتصال" }));
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [doc.document_id]);
  if (state.loading) return <div className="skeleton" style={{ height: 560, borderRadius: 12 }} />;
  if (state.error || !state.url) return <EmptyState icon="document" title="المعاينة غير متاحة" description={state.error} />;
  return doc.mime_type === "application/pdf"
    ? <iframe src={state.url} title={doc.title} style={{ width: "100%", height: 620, border: 0, borderRadius: 12, background: "var(--ivory)" }} />
    : <img src={state.url} alt={doc.title} style={{ width: "100%", maxHeight: 620, objectFit: "contain", borderRadius: 12, background: "var(--ivory)" }} />;
}

export default function DocumentDetail() {
  const { id } = useParams<{ id: string }>();
  const { can } = useSession();
  const { toast, confirm } = useOverlay();
  const { data, loading, error, refetch } = useQuery<{ data: Detail }>(`/documents/${id}`);
  const [edit, setEdit] = useState(false);
  if (loading && !data) return <PageSkeleton />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const d = data.data;
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast({ tone: "success", title: ok }); refetch(); } catch (e) { toast({ tone: "error", title: "تعذر التنفيذ", description: e instanceof ApiError ? e.message : undefined }); } };
  const archive = async () => {
    if (d.archived_at) return run(() => post(`/documents/${d.document_id}/archive`, { restore: true }), "تمت استعادة الوثيقة");
    const r = await confirm({ title: "أرشفة الوثيقة؟", description: "تُنقل الوثيقة إلى الأرشيف ولا تُحذف؛ يمكن استعادتها لاحقًا.", danger: true, confirmLabel: "أرشفة", icon: "archive", reason: { label: "سبب الأرشفة", required: true, placeholder: "مثال: نسخة مكررة بجودة أقل" } });
    if (r.confirmed) await run(() => post(`/documents/${d.document_id}/archive`, { reason: r.reason }), "تمت أرشفة الوثيقة");
  };

  return (
    <>
      <div className="profile-head">
        <div className="ph-icon"><Icon name="document" size={30} /></div>
        <div>
          <div className="row gap-2 wrap"><Badge tone="gold" plain>{docTypes[d.doc_type] ?? d.doc_type}</Badge><StatusBadge map={docStatus} value={d.status} /></div>
          <h1 className="mt-2">{d.title}</h1>
          <div className="ph-meta"><span><Icon name="waqf" size={14} />{d.waqf_name ?? "—"}</span>{d.property_name && <span><Icon name="asset" size={14} />{d.property_name}</span>}<span><Icon name="user" size={14} />{d.uploader_name}</span><span><Icon name="clock" size={14} />{relative(d.created_at)}</span></div>
        </div>
        <div className="ph-actions">
          {can("documents.archive") && !d.archived_at && d.status !== "approved" && <Button size="sm" variant="gold" icon="check" onClick={() => run(() => post(`/documents/${d.document_id}/review`, { status: "approved" }), "تم اعتماد الوثيقة")}>اعتماد</Button>}
          {can("documents.archive") && !d.archived_at && d.status !== "needs_review" && <Button size="sm" icon="alert" onClick={() => run(() => post(`/documents/${d.document_id}/review`, { status: "needs_review" }), "عُلّمت للمراجعة")}>تحتاج مراجعة</Button>}
          {can("documents.upload") && !d.archived_at && <Button size="sm" icon="edit" onClick={() => setEdit(true)}>تعديل</Button>}
          {can("documents.archive") && <Button size="sm" icon={d.archived_at ? "restore" : "archive"} onClick={archive}>{d.archived_at ? "استعادة" : "أرشفة"}</Button>}
        </div>
      </div>
      {d.archived_at && <div className="mb-4"><Alert tone="warning" title={`مؤرشفة منذ ${date(d.archived_at)}`}>السبب: {d.archive_reason ?? "—"}</Alert></div>}
      <div className="grid grid-main" style={{ alignItems: "start" }}>
        <Card title="معاينة الوثيقة" actions={<a className="btn btn-sm" href={`/api/v1/documents/${d.document_id}/file`} target="_blank" rel="noreferrer"><Icon name="download" size={15} />فتح / تنزيل</a>}><Preview doc={d} /></Card>
        <div className="stack">
          <Card title="البيانات الأرشيفية"><DL single items={[
            ["النوع", docTypes[d.doc_type]], ["تاريخ الوثيقة", date(d.doc_date)], ["الوقف", d.waqf_id ? <Link key="w" href={`/dashboard/waqfs/${d.waqf_id}`} className="gold">{d.waqf_name}</Link> : "—"], ["الأصل", d.property_id ? <Link key="p" href={`/dashboard/properties/${d.property_id}`} className="gold">{d.property_name}</Link> : "—"],
            ["اسم الملف", <span key="f" className="small">{d.original_filename}</span>], ["الحجم", bytes(d.size_bytes)], ["تاريخ الرفع", date(d.created_at, true)], ["ملاحظات", d.notes ?? "—"],
          ]} /></Card>
          <Card title="البصمة الرقمية" actions={<Button size="sm" variant="ghost" icon="copy" onClick={() => { void navigator.clipboard.writeText(d.sha256_hash); toast({ tone: "info", title: "نُسخت البصمة" }); }}>نسخ</Button>}>
            <div className="row gap-3"><span className="icon-tile success"><Icon name="fingerprint" size={18} /></span><div className="mono xs" style={{ wordBreak: "break-all" }}>{d.sha256_hash}</div></div>
            <p className="xs muted mt-3" style={{ marginBottom: 0 }}>أي تعديل على الملف الأصلي يغيّر هذه البصمة، ما يثبت سلامة النسخة المؤرشفة.</p>
          </Card>
          <Card title="سجل الوثيقة">{d.history.length === 0 ? <p className="small muted">لا توجد عمليات</p> : <div className="timeline">{d.history.map((h) => <div key={h.log_id} className="tl-item"><strong>{actions[h.action_type] ?? h.action_type}</strong> <span className="small muted">— {h.actor_name}</span><br /><time>{date(h.created_at, true)}</time></div>)}</div>}</Card>
        </div>
      </div>
      {edit && <EditDoc d={d} onClose={() => setEdit(false)} onSaved={refetch} />}
    </>
  );
}

function EditDoc({ d, onClose, onSaved }: { d: Detail; onClose: () => void; onSaved: () => void }) {
  const { toast } = useOverlay();
  const form = useForm({ title: d.title, doc_type: d.doc_type, doc_date: d.doc_date?.slice(0, 10) ?? "", notes: d.notes ?? "" });
  const submit = () => form.submit(async (v) => { await patch(`/documents/${d.document_id}`, { ...v, doc_date: v.doc_date || null }); toast({ tone: "success", title: "تم حفظ التعديلات" }); onSaved(); onClose(); });
  return <Modal open onClose={onClose} title="تعديل بيانات الوثيقة" icon="edit" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} />}>
    <div className="form-grid"><TextField wrapClass="span-2" label="العنوان" required {...form.bind("title")} /><SelectField label="النوع" options={docTypes} {...form.bind("doc_type")} /><TextField label="التاريخ" type="date" {...form.bind("doc_date")} /><TextArea wrapClass="span-2" label="ملاحظات" rows={3} {...form.bind("notes")} /></div>
  </Modal>;
}
