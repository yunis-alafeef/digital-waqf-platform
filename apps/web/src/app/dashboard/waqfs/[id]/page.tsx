"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { WaqifModal } from "@/components/forms/waqif-modal";
import { WaqfBasicFields, WaqfTypeChoice, waqfPayload, type WaqfValues } from "@/components/forms/waqf-fields";
import { Icon } from "@/components/icons";
import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { Badge, Button, ButtonLink, Card, DL, EmptyState, ErrorState, Money, PageSkeleton, StatusBadge, Tabs } from "@/components/ui";
import { ApiError, patch, post } from "@/lib/api";
import { area, compact, date, relative } from "@/lib/format";
import { useForm, useQuery } from "@/lib/hooks";
import { invalidateLookups, useLookups } from "@/lib/lookups";
import { actions, docStatus, docTypes, propertyStatus, propertyTypes, recordStatus, waqfTypes } from "@/lib/labels";
import { useSession } from "@/lib/session";
import type { WaqfRow } from "../page";

type Detail = WaqfRow & { waqif_id?: number | null; nazir_user_id?: string | null; established_at?: string | null; description?: string | null; created_at: string;
  properties: { property_id: number; property_code: string; property_name: string; property_type: string; status: string; area_sqm?: string | null; estimated_value?: string | null; archived_at?: string | null }[];
  documents: { document_id: string; title: string; doc_type: string; doc_date?: string | null; status: string; created_at: string }[];
  conditions: { condition_id: number; condition_title: string; condition_text: string; channel?: string | null; share_percentage?: string | null; fixed_amount?: string | null; priority_order: number }[];
  entitlements: { entitlement_id: number; beneficiary_name?: string | null; share_percentage: string }[];
  history: { log_id: number; action_type: string; created_at: string; actor_user_id?: string }[] };

export default function WaqfDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { can } = useSession();
  const { toast, confirm } = useOverlay();
  const { data, error, loading, refetch } = useQuery<{ data: Detail }>(`/waqfs/${id}`);
  const [tab, setTab] = useState<"properties" | "documents" | "conditions" | "info" | "history">("properties");
  const [editOpen, setEditOpen] = useState(false);
  if (loading && !data) return <PageSkeleton />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const w = data.data;

  const archive = async () => {
    const restore = w.status === "inactive";
    const res = await confirm({ title: restore ? "إعادة تفعيل الوقف؟" : "تعطيل الوقف؟", description: restore ? "سيعود الوقف نشطًا ويظهر في التقارير." : "لن يُحذف الوقف؛ سيُعطل ويُحفظ مع جميع أصوله ووثائقه وسجله. لا يمكن التعطيل مع وجود عقود سارية.", danger: !restore, confirmLabel: restore ? "إعادة التفعيل" : "تعطيل", icon: restore ? "restore" : "archive" });
    if (!res.confirmed) return;
    try { await post(`/waqfs/${w.waqf_id}/archive`, { restore }); toast({ tone: "success", title: restore ? "أعيد تفعيل الوقف" : "تم تعطيل الوقف" }); refetch(); }
    catch (e) { toast({ tone: "error", title: "تعذر تنفيذ الإجراء", description: e instanceof ApiError ? e.message : undefined }); }
  };

  return (
    <>
      <div className="profile-head">
        <div className="ph-icon"><Icon name="waqf" size={30} /></div>
        <div>
          <div className="row gap-2 wrap"><span className="mono xs" style={{ color: "var(--gold-400)" }}>{w.code}</span><StatusBadge map={recordStatus} value={w.status} /><Badge tone="gold" plain>{waqfTypes[w.waqf_type]}</Badge></div>
          <h1 className="mt-2">{w.waqf_name}</h1>
          <div className="ph-meta">
            <span><Icon name="user" size={14} />الواقف: {w.waqif_name ?? "غير محدد"}</span>
            <span><Icon name="shield" size={14} />الناظر: {w.nazir_name}</span>
            {w.district && <span><Icon name="pin" size={14} />{w.district}</span>}
            {w.deed_number && <span><Icon name="hash" size={14} />{w.deed_number}</span>}
          </div>
        </div>
        <div className="ph-actions">
          {can("finance.reports") && <ButtonLink href={`/dashboard/finance/statement?waqf_id=${w.waqf_id}`} size="sm" icon="chart">كشف حساب</ButtonLink>}
          {can("waqfs.update") && <Button size="sm" icon="edit" onClick={() => setEditOpen(true)}>تعديل</Button>}
          {can("waqfs.archive") && <Button size="sm" icon={w.status === "inactive" ? "restore" : "archive"} onClick={archive}>{w.status === "inactive" ? "تفعيل" : "تعطيل"}</Button>}
        </div>
        <div className="ph-stats">
          <div><strong>{w.properties_count}</strong><span>أصول ({w.leased_count} مؤجر)</span></div>
          <div><strong>{w.documents_count}</strong><span>وثيقة مؤرشفة</span></div>
          <div><strong>{compact(w.finance.revenue)}</strong><span>إجمالي الإيرادات</span></div>
          <div><strong>{compact(w.finance.net)}</strong><span>صافي الريع</span></div>
        </div>
      </div>

      <div className="row-between wrap gap-3 mb-4">
        <Tabs value={tab} onChange={setTab} items={[
          { value: "properties", label: <>الأصول <span className="nav-count num">{w.properties.length}</span></> },
          { value: "documents", label: <>الوثائق <span className="nav-count num">{w.documents.length}</span></> },
          { value: "conditions", label: "الشروط والمصارف" },
          { value: "info", label: "البيانات" },
          { value: "history", label: "السجل" },
        ]} />
        <div className="row gap-2">
          {tab === "properties" && can("waqfs.create") && <ButtonLink href={`/dashboard/properties/new?waqf_id=${w.waqf_id}`} variant="primary" size="sm" icon="plus">إضافة أصل</ButtonLink>}
          {tab === "documents" && can("documents.upload") && <ButtonLink href={`/dashboard/documents/new?waqf_id=${w.waqf_id}`} variant="primary" size="sm" icon="upload">رفع وثيقة</ButtonLink>}
          {tab === "conditions" && can("beneficiaries.manage") && <ButtonLink href={`/dashboard/beneficiaries/conditions?waqf_id=${w.waqf_id}`} size="sm" icon="scroll">إدارة الشروط</ButtonLink>}
        </div>
      </div>

      {tab === "properties" && (w.properties.length === 0 ? <Card><EmptyState icon="asset" title="لا توجد أصول مسجلة لهذا الوقف" description="أضف الأراضي والمباني والمحلات التابعة للوقف لتظهر في الحصر والخريطة." action={can("waqfs.create") ? <ButtonLink href={`/dashboard/properties/new?waqf_id=${w.waqf_id}`} variant="primary" icon="plus">إضافة أول أصل</ButtonLink> : undefined} /></Card> : (
        <div className="grid grid-3 stagger">{w.properties.map((p) => (
          <Link key={p.property_id} href={`/dashboard/properties/${p.property_id}`} className="card card-link card-pad">
            <div className="row-between"><span className="icon-tile gold"><Icon name={p.property_type === "agricultural" ? "leaf" : p.property_type === "shop" ? "store" : p.property_type === "plot" ? "land" : "building"} size={18} /></span><StatusBadge map={propertyStatus} value={p.status} /></div>
            <strong className="mt-3" style={{ display: "block" }}>{p.property_name}</strong>
            <div className="xs muted mt-1"><span className="mono">{p.property_code}</span> · {propertyTypes[p.property_type]}</div>
            <div className="row-between small mt-3"><span className="muted">{area(p.area_sqm)}</span><Money value={p.estimated_value} /></div>
          </Link>
        ))}</div>
      ))}

      {tab === "documents" && <Card pad={false}>{w.documents.length === 0 ? <EmptyState icon="document" title="لا توجد وثائق" description="ارفع وثيقة الوقف والبصائر والمخططات لحفظها ببصمة رقمية." /> : <div className="list">{w.documents.map((d) => (
        <Link key={d.document_id} href={`/dashboard/documents/${d.document_id}`} className="list-item"><span className="icon-tile"><Icon name="document" size={17} /></span><span className="grow"><strong>{d.title}</strong><span>{docTypes[d.doc_type]} · {date(d.doc_date ?? d.created_at)}</span></span><StatusBadge map={docStatus} value={d.status} /></Link>
      ))}</div>}</Card>}

      {tab === "conditions" && <div className="grid grid-2">
        <Card title="شروط الواقف" description="مرتبة حسب الأولوية في الصرف">
          {w.conditions.length === 0 ? <EmptyState icon="scroll" title="لم تُسجل شروط" /> : <div className="timeline">{w.conditions.map((c) => <div key={c.condition_id} className="tl-item"><div className="row-between"><strong>{c.condition_title}</strong>{Number(c.share_percentage) > 0 ? <Badge tone="gold">{Number(c.share_percentage)}٪</Badge> : Number(c.fixed_amount) > 0 ? <Badge tone="gold"><Money value={c.fixed_amount} /></Badge> : null}</div><p className="small muted mt-1">{c.condition_text}</p>{c.channel && <span className="xs subtle">المصرف: {c.channel}</span>}</div>)}</div>}
        </Card>
        <Card title="المستفيدون المستحقون" pad={false}>
          {w.entitlements.length === 0 ? <EmptyState icon="heart" title="لا يوجد مستفيدون مرتبطون" /> : <div className="list">{w.entitlements.map((e) => <div key={e.entitlement_id} className="list-item"><span className="icon-tile gold"><Icon name="heart" size={16} /></span><span className="grow"><strong>{e.beneficiary_name}</strong><span>{Number(e.share_percentage)}٪ من نصيب المصرف</span></span></div>)}</div>}
        </Card>
      </div>}

      {tab === "info" && <Card title="بيانات الوقف"><DL items={[
        ["رمز الوقف", <span key="c" className="mono">{w.code}</span>], ["الاسم", w.waqf_name], ["النوع", waqfTypes[w.waqf_type]], ["رقم الوثيقة", w.deed_number ?? "—"],
        ["الواقف", w.waqif_name ?? "—"], ["الناظر", w.nazir_name], ["المديرية", w.district ?? "—"], ["تاريخ الإنشاء", date(w.established_at)],
        ["القيمة التقديرية للأصول", <Money key="v" value={w.total_value} />], ["العقود السارية", w.active_contracts], ["تاريخ التسجيل", date(w.created_at)], ["الوصف", w.description ?? "—"],
      ]} /></Card>}

      {tab === "history" && <Card title="سجل التعديلات">{w.history.length === 0 ? <EmptyState icon="history" title="لا توجد عمليات مسجلة" /> : <div className="timeline">{w.history.map((h) => <div key={h.log_id} className="tl-item"><strong>{actions[h.action_type] ?? h.action_type}</strong><br /><time>{date(h.created_at, true)} · {relative(h.created_at)}</time></div>)}</div>}</Card>}

      {editOpen && <EditWaqf detail={w} onClose={() => setEditOpen(false)} onSaved={refetch} />}
    </>
  );
}

function EditWaqf({ detail, onClose, onSaved }: { detail: Detail; onClose: () => void; onSaved: () => void }) {
  const { toast } = useOverlay();
  const lookups = useLookups();
  const [waqifOpen, setWaqifOpen] = useState(false);
  const form = useForm<WaqfValues>({ waqf_name: detail.waqf_name, waqf_type: detail.waqf_type, deed_number: detail.deed_number ?? "", waqif_id: detail.waqif_id ? String(detail.waqif_id) : "", nazir_user_id: detail.nazir_user_id ?? "", district: detail.district ?? "", established_at: detail.established_at?.slice(0, 10) ?? "", description: detail.description ?? "", status: detail.status });
  const submit = () => form.submit(async (v) => { await patch(`/waqfs/${detail.waqf_id}`, waqfPayload(v)); invalidateLookups(); toast({ tone: "success", title: "تم حفظ التعديلات" }); onSaved(); onClose(); });
  return (
    <>
      <Modal open onClose={onClose} size="lg" title="تعديل بيانات الوقف" description={detail.code} icon="edit" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel="حفظ التعديلات" hint="يُسجَّل التعديل في سجل التدقيق" />}>
        <div className="stack"><WaqfTypeChoice form={form} /><WaqfBasicFields form={form} lookups={lookups} withStatus onAddWaqif={() => setWaqifOpen(true)} /></div>
      </Modal>
      <WaqifModal open={waqifOpen} onClose={() => setWaqifOpen(false)} onSaved={(x) => form.set("waqif_id", String(x.waqif_id))} />
    </>
  );
}
