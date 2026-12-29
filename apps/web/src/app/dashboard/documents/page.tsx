"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { Icon } from "@/components/icons";
import { ButtonLink, PageHeader, Stat, StatusBadge, Tabs } from "@/components/ui";
import { qs } from "@/lib/api";
import { bytes, date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { useLookups } from "@/lib/lookups";
import { docStatus, docTypes } from "@/lib/labels";
import { useSession } from "@/lib/session";

export type DocRow = { document_id: string; title: string; doc_type: string; doc_date?: string | null; waqf_id?: number | null; property_id?: number | null; waqf_name?: string | null; property_name?: string | null; uploader_name?: string | null; original_filename: string; mime_type: string; size_bytes: number; sha256_hash: string; status: string; notes?: string | null; archived_at?: string | null; archive_reason?: string | null; created_at: string };

export default function DocumentsPage() {
  const router = useRouter();
  const { can } = useSession();
  const lookups = useLookups();
  const [scope, setScope] = useState<"active" | "archived">("active");
  const [type, setType] = useState("");
  const [waqf, setWaqf] = useState("");
  const { data, loading, error, refetch } = useQuery<{ data: DocRow[] }>(`/documents${qs({ archived: scope === "archived" ? "1" : null, doc_type: type, waqf_id: waqf })}`);
  const rows = data?.data ?? [];
  return (
    <>
      <PageHeader eyebrow="الوثائق" title="سجل الوثائق" description="الأرشيف الرقمي لوثائق الأوقاف والبصائر والعقود، محفوظة ببصمة SHA-256 تمنع التكرار والتلاعب." actions={<>
        <ButtonLink href="/dashboard/documents/report" icon="print">كشف الوثائق</ButtonLink>
        {can("documents.upload") && <ButtonLink href="/dashboard/documents/new" variant="primary" icon="upload">رفع وثيقة</ButtonLink>}
      </>} />
      <div className="grid grid-4 stagger mb-4">
        <Stat label="الوثائق المعروضة" value={rows.length} icon="document" />
        <Stat label="معتمدة" value={rows.filter((r) => r.status === "approved").length} icon="checkCircle" />
        <Stat label="تحتاج مراجعة" value={rows.filter((r) => r.status === "needs_review" || r.status === "uploaded").length} icon="clock" />
        <Stat label="الحجم الكلي" value={bytes(rows.reduce((s, r) => s + Number(r.size_bytes ?? 0), 0))} icon="layers" />
      </div>
      <div className="mb-4"><Tabs value={scope} onChange={setScope} items={[{ value: "active", label: "الوثائق النشطة" }, { value: "archived", label: "المؤرشفة" }]} /></div>
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.document_id} exportName="سجل-الوثائق"
        onRowClick={(r) => router.push(`/dashboard/documents/${r.document_id}`)}
        searchPlaceholder="ابحث بالعنوان، اسم الملف، الملاحظات…"
        filters={<>
          <select className="select" value={type} onChange={(e) => setType(e.target.value)}><option value="">كل الأنواع</option>{Object.entries(docTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select className="select" value={waqf} onChange={(e) => setWaqf(e.target.value)}><option value="">كل الأوقاف</option>{lookups?.waqfs.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}</select>
        </>}
        empty={{ icon: "document", title: scope === "archived" ? "لا توجد وثائق مؤرشفة" : "لا توجد وثائق", action: can("documents.upload") && scope === "active" ? <ButtonLink href="/dashboard/documents/new" variant="primary" icon="upload">رفع وثيقة</ButtonLink> : undefined }}
        mobileTitle={(r) => r.title} mobileBadge={(r) => <StatusBadge map={docStatus} value={r.status} />}
        columns={[
          { key: "title", label: "الوثيقة", sortable: true, render: (r) => <div className="row gap-3"><span className="icon-tile" style={{ width: 34, height: 34 }}><Icon name={r.mime_type === "application/pdf" ? "document" : "eye"} size={16} /></span><div><Link href={`/dashboard/documents/${r.document_id}`} onClick={(e) => e.stopPropagation()} className="semibold">{r.title}</Link><div className="xs muted">{r.original_filename}</div></div></div> },
          { key: "doc_type", label: "النوع", value: (r) => docTypes[r.doc_type] },
          { key: "linked", label: "مرتبطة بـ", value: (r) => r.property_name ?? r.waqf_name ?? "", render: (r) => <div className="small">{r.waqf_name}{r.property_name && <div className="xs muted">{r.property_name}</div>}</div> },
          { key: "doc_date", label: "تاريخ الوثيقة", sortable: true, value: (r) => r.doc_date ?? "", render: (r) => date(r.doc_date), hideOnMobile: true },
          { key: "uploader_name", label: "رفعها", hideOnMobile: true },
          { key: "status", label: "الحالة", value: (r) => docStatus[r.status]?.label, render: (r) => <StatusBadge map={docStatus} value={r.status} /> },
        ]} />
    </>
  );
}
