"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EncroachmentModal, type Encroachment } from "@/components/forms/encroachment-modal";
import { PropertyFields, propertyPayload, type PropertyValues } from "@/components/forms/property-fields";
import { Icon } from "@/components/icons";
import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { Alert, Badge, Button, ButtonLink, Card, DL, EmptyState, ErrorState, Money, PageSkeleton, StatusBadge, Tabs } from "@/components/ui";
import { WaqfMap } from "@/components/waqf-map";
import { ApiError, patch, post, put } from "@/lib/api";
import { area, date } from "@/lib/format";
import { useForm, useQuery } from "@/lib/hooks";
import { invalidateLookups, useLookups } from "@/lib/lookups";
import { contractStatus, docStatus, docTypes, encroachmentStatus, propertyStatus, propertyTypes, severity } from "@/lib/labels";
import { useSession } from "@/lib/session";
import type { PropertyRow } from "../page";

type Detail = PropertyRow & { documents: { document_id: string; title: string; doc_type: string; status: string; created_at: string }[]; encroachments: Encroachment[]; contracts: { contract_id: number; contract_number: string; tenant_name: string; start_date: string; end_date: string; annual_rent: string; contract_status: string }[] };

export default function PropertyDetail() {
  const { id } = useParams<{ id: string }>();
  const { can } = useSession();
  const { toast, confirm } = useOverlay();
  const { data, loading, error, refetch } = useQuery<{ data: Detail }>(`/properties/${id}`);
  const [tab, setTab] = useState<"overview" | "contracts" | "documents" | "encroachments">("overview");
  const [survey, setSurvey] = useState<null | "polygon" | "point">(null);
  const [ring, setRing] = useState<[number, number][]>([]);
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [saving, setSaving] = useState(false);
  const [edit, setEdit] = useState(false);
  const [enc, setEnc] = useState<{ open: boolean; row?: Encroachment | null }>({ open: false });
  if (loading && !data) return <PageSkeleton />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const p = data.data;
  const existing = p.parcel?.boundary_geojson?.coordinates?.[0]?.slice(0, -1) ?? [];

  const saveSurvey = async () => {
    setSaving(true);
    try {
      if (survey === "polygon") await put(`/properties/${p.property_id}/parcel`, { ring });
      else if (point) await put(`/properties/${p.property_id}/location`, { latitude: point[0], longitude: point[1] });
      toast({ tone: "success", title: survey === "polygon" ? "تم حفظ الحدود وحساب المساحة" : "تم تحديث الموقع" });
      setSurvey(null); refetch();
    } catch (e) { toast({ tone: "error", title: "تعذر الحفظ", description: e instanceof ApiError ? e.message : undefined }); }
    finally { setSaving(false); }
  };
  const archive = async () => {
    const r = await confirm({ title: p.archived_at ? "استعادة الأصل؟" : "أرشفة الأصل؟", description: "لا يُحذف الأصل نهائيًا؛ يبقى مع وثائقه وعقوده في السجل.", danger: !p.archived_at, confirmLabel: p.archived_at ? "استعادة" : "أرشفة", icon: "archive" });
    if (!r.confirmed) return;
    try { await post(`/properties/${p.property_id}/archive`, { restore: Boolean(p.archived_at) }); invalidateLookups(); toast({ tone: "success", title: "تم" }); refetch(); }
    catch (e) { toast({ tone: "error", title: "تعذر الأرشفة", description: e instanceof ApiError ? e.message : undefined }); }
  };

  return (
    <>
      <div className="profile-head">
        <div className="ph-icon"><Icon name={p.property_type === "agricultural" ? "leaf" : p.property_type === "shop" ? "store" : p.property_type === "plot" ? "land" : "building"} size={30} /></div>
        <div>
          <div className="row gap-2 wrap"><span className="mono xs" style={{ color: "var(--gold-400)" }}>{p.property_code}</span><StatusBadge map={propertyStatus} value={p.status} />{p.archived_at && <Badge>مؤرشف</Badge>}{p.surveyed ? <Badge tone="success" plain>محصور</Badge> : <Badge tone="warning" plain>بانتظار الحصر</Badge>}</div>
          <h1 className="mt-2">{p.property_name}</h1>
          <div className="ph-meta">
            <span><Icon name="waqf" size={14} /><Link href={`/dashboard/waqfs/${p.waqf_id}`} style={{ color: "inherit" }}>{p.waqf_name}</Link></span>
            <span><Icon name="layers" size={14} />{propertyTypes[p.property_type]}</span>
            {p.district && <span><Icon name="pin" size={14} />{p.district}{p.address ? ` — ${p.address}` : ""}</span>}
          </div>
        </div>
        <div className="ph-actions">
          {can("contracts.manage") && p.status !== "leased" && <ButtonLink href={`/dashboard/contracts/new?property_id=${p.property_id}`} variant="gold" size="sm" icon="contract">تأجير</ButtonLink>}
          {can("waqfs.update") && <Button size="sm" icon="edit" onClick={() => setEdit(true)}>تعديل</Button>}
          {can("waqfs.archive") && <Button size="sm" icon="archive" onClick={archive}>{p.archived_at ? "استعادة" : "أرشفة"}</Button>}
        </div>
        <div className="ph-stats">
          <div><strong>{area(p.parcel && "area_sqm" in p.parcel ? (p.parcel as { area_sqm?: string }).area_sqm ?? p.area_sqm : p.area_sqm)}</strong><span>المساحة</span></div>
          <div><strong><Money value={p.estimated_value} /></strong><span>القيمة التقديرية</span></div>
          <div><strong>{p.active_contract?.tenant_name ?? "—"}</strong><span>المستأجر الحالي</span></div>
          <div><strong>{p.open_encroachments}</strong><span>تعديات مفتوحة</span></div>
        </div>
      </div>

      <div className="row-between wrap gap-3 mb-4">
        <Tabs value={tab} onChange={setTab} items={[{ value: "overview", label: "الحصر والموقع" }, { value: "contracts", label: `العقود (${p.contracts.length})` }, { value: "documents", label: `الوثائق (${p.documents.length})` }, { value: "encroachments", label: `التعديات (${p.encroachments.length})` }]} />
        <div className="row gap-2">
          {tab === "documents" && can("documents.upload") && <ButtonLink href={`/dashboard/documents/new?property_id=${p.property_id}&waqf_id=${p.waqf_id}`} variant="primary" size="sm" icon="upload">رفع وثيقة</ButtonLink>}
          {tab === "encroachments" && can("survey.write") && <Button variant="danger" size="sm" icon="alert" onClick={() => setEnc({ open: true })}>الإبلاغ عن تعدٍ</Button>}
        </div>
      </div>

      {tab === "overview" && <div className="grid grid-main">
        <Card pad={false} title="الخريطة" description={survey ? (survey === "polygon" ? "انقر لإضافة رؤوس الحدود — يمكنك التراجع أو المسح من شريط الأدوات" : "انقر لتحديد موقع الأصل") : "حدود الأصل كما رُفعت ميدانيًا"} actions={can("survey.write") && (survey ? <div className="row gap-2"><Button size="sm" variant="ghost" onClick={() => setSurvey(null)}>إلغاء</Button><Button size="sm" variant="primary" icon="check" loading={saving} disabled={survey === "polygon" ? ring.length < 3 : !point} onClick={saveSurvey}>حفظ</Button></div> : <div className="row gap-2"><Button size="sm" icon="pin" onClick={() => { setPoint(p.parcel?.centroid_lat ? [p.parcel.centroid_lat, p.parcel.centroid_lng!] : null); setSurvey("point"); }}>الموقع</Button><Button size="sm" variant="primary" icon="draw" onClick={() => { setRing(existing as [number, number][]); setSurvey("polygon"); }}>{p.surveyed ? "تعديل الحدود" : "رسم الحدود"}</Button></div>)}>
          <div style={{ padding: 12 }}>
            {survey === "polygon" ? <WaqfMap key="draw" height={440} draw={{ initial: existing as [number, number][], onChange: setRing }} />
              : survey === "point" ? <WaqfMap key="pick" height={440} pick={{ value: point, onChange: setPoint }} />
              : <WaqfMap key="view" height={440} properties={[p]} encroachments={p.encroachments} focusId={p.property_id} />}
          </div>
        </Card>
        <div className="stack">
          {!p.surveyed && !survey && <Alert tone="warning" title="الأصل غير محصور بعد">ارسم حدوده على الخريطة لحساب المساحة الفعلية وإظهاره في خريطة الحصر.</Alert>}
          <Card title="البيانات"><DL single items={[["الوقف", p.waqf_name ?? "—"], ["النوع", propertyTypes[p.property_type]], ["المساحة المسجلة", area(p.area_sqm)], ["العنوان", p.address ?? "—"], ["تاريخ الرفع المساحي", date((p.parcel as { survey_date?: string } | null)?.survey_date)], ["الإحداثيات", p.parcel?.centroid_lat ? <span className="mono small" key="c">{Number(p.parcel.centroid_lat).toFixed(5)}, {Number(p.parcel.centroid_lng).toFixed(5)}</span> : "—"], ["الوصف", p.description ?? "—"]]} /></Card>
          {p.active_contract && <Card title="العقد الساري"><Link href={`/dashboard/contracts/${p.active_contract.contract_id}`} className="list-item" style={{ padding: 0 }}><span className="icon-tile success"><Icon name="contract" size={17} /></span><span className="grow"><strong>{p.active_contract.tenant_name}</strong><span className="mono">{p.active_contract.contract_number} · ينتهي {date(p.active_contract.end_date)}</span></span><Icon name="chevronLeft" /></Link></Card>}
        </div>
      </div>}

      {tab === "contracts" && <Card pad={false}>{p.contracts.length === 0 ? <EmptyState icon="contract" title="لا توجد عقود على هذا الأصل" /> : <div className="list">{p.contracts.map((c) => <Link key={c.contract_id} href={`/dashboard/contracts/${c.contract_id}`} className="list-item"><span className="icon-tile"><Icon name="contract" size={17} /></span><span className="grow"><strong>{c.tenant_name}</strong><span><span className="mono">{c.contract_number}</span> · {date(c.start_date)} ← {date(c.end_date)}</span></span><Money value={c.annual_rent} /><StatusBadge map={contractStatus} value={c.contract_status} /></Link>)}</div>}</Card>}

      {tab === "documents" && <Card pad={false}>{p.documents.length === 0 ? <EmptyState icon="document" title="لا توجد وثائق لهذا الأصل" /> : <div className="list">{p.documents.map((d) => <Link key={d.document_id} href={`/dashboard/documents/${d.document_id}`} className="list-item"><span className="icon-tile"><Icon name="document" size={17} /></span><span className="grow"><strong>{d.title}</strong><span>{docTypes[d.doc_type]} · {date(d.created_at)}</span></span><StatusBadge map={docStatus} value={d.status} /></Link>)}</div>}</Card>}

      {tab === "encroachments" && <Card pad={false}>{p.encroachments.length === 0 ? <EmptyState icon="shield" title="لا توجد تعديات مسجلة" description="الأصل سليم وفق آخر رصد ميداني." /> : <div className="list">{p.encroachments.map((e) => <button key={e.encroachment_id} className="list-item w-full" style={{ border: 0, background: "none", textAlign: "start" }} onClick={() => can("survey.write", "waqfs.update") && setEnc({ open: true, row: e })}><span className={`icon-tile ${e.severity === "high" ? "danger" : "warning"}`}><Icon name="alert" size={17} /></span><span className="grow"><strong>{e.title}</strong><span>{date(e.observed_at)} · {e.description}</span></span><StatusBadge map={severity} value={e.severity} /><StatusBadge map={encroachmentStatus} value={e.status} /></button>)}</div>}</Card>}

      {edit && <EditProperty p={p} onClose={() => setEdit(false)} onSaved={refetch} />}
      {enc.open && <EncroachmentModal propertyId={p.property_id} initial={enc.row} onClose={() => setEnc({ open: false })} onSaved={refetch} />}
    </>
  );
}

function EditProperty({ p, onClose, onSaved }: { p: Detail; onClose: () => void; onSaved: () => void }) {
  const { toast } = useOverlay();
  const lookups = useLookups();
  const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
  const form = useForm<PropertyValues>({ waqf_id: s(p.waqf_id), property_name: p.property_name, property_type: p.property_type, address: s(p.address), district: s(p.district), area_sqm: s(p.area_sqm), estimated_value: s(p.estimated_value), status: p.status, description: s(p.description) });
  const submit = () => form.submit(async (v) => { await patch(`/properties/${p.property_id}`, propertyPayload(v)); invalidateLookups(); toast({ tone: "success", title: "تم حفظ التعديلات" }); onSaved(); onClose(); });
  return <Modal open onClose={onClose} size="lg" title="تعديل بيانات الأصل" description={p.property_code} icon="edit" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel="حفظ التعديلات" />}><PropertyFields form={form} lookups={lookups} /></Modal>;
}
