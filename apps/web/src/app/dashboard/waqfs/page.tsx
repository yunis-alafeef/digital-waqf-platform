"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { Icon } from "@/components/icons";
import { ButtonLink, Money, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { qs } from "@/lib/api";
import { compact } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { recordStatus, waqfTypes } from "@/lib/labels";
import { useSession } from "@/lib/session";

export type WaqfRow = { waqf_id: number; code: string; waqf_name: string; waqf_type: string; deed_number?: string | null; district?: string | null; status: string; waqif_name?: string | null; nazir_name: string; properties_count: number; leased_count: number; documents_count: number; active_contracts: number; total_value: string; finance: { revenue: string; expense: string; net: string } };

export default function WaqfsPage() {
  const router = useRouter();
  const { can } = useSession();
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const { data, loading, error, refetch } = useQuery<{ data: WaqfRow[] }>(`/waqfs${qs({ status, type })}`);
  const rows = data?.data ?? [];
  return (
    <>
      <PageHeader eyebrow="الأوقاف والأصول" title="سجل الأوقاف" description="السجل الموحد لجميع الأوقاف المسجلة بالمحافظة مع أصولها ووثائقها وريعها." actions={<>
        <ButtonLink href="/dashboard/waqfs/report" icon="print">كشف الأوقاف</ButtonLink>
        {can("waqfs.create") && <ButtonLink href="/dashboard/waqfs/new" variant="primary" icon="plus">إضافة وقف</ButtonLink>}
      </>} />
      <div className="grid grid-4 stagger mb-4">
        <Stat label="إجمالي الأوقاف" value={rows.length} icon="waqf" />
        <Stat label="نشطة" value={rows.filter((r) => r.status === "active").length} icon="checkCircle" />
        <Stat label="عدد الأصول" value={rows.reduce((s, r) => s + r.properties_count, 0)} icon="asset" />
        <Stat label="القيمة التقديرية" value={compact(rows.reduce((s, r) => s + Number(r.total_value), 0))} unit="ر.ي" icon="coins" />
      </div>
      <DataTable
        rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.waqf_id} exportName="سجل-الأوقاف"
        onRowClick={(r) => router.push(`/dashboard/waqfs/${r.waqf_id}`)}
        searchPlaceholder="ابحث باسم الوقف، رقم الوثيقة، المديرية…"
        filters={<>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="الحالة"><option value="">كل الحالات</option>{Object.entries(recordStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          <select className="select" value={type} onChange={(e) => setType(e.target.value)} aria-label="النوع"><option value="">كل الأنواع</option>{Object.entries(waqfTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </>}
        empty={{ icon: "waqf", title: "لا توجد أوقاف مطابقة", description: "غيّر معايير البحث أو أضف وقفًا جديدًا.", action: can("waqfs.create") ? <ButtonLink href="/dashboard/waqfs/new" variant="primary" icon="plus">إضافة وقف</ButtonLink> : undefined }}
        mobileTitle={(r) => r.waqf_name} mobileBadge={(r) => <StatusBadge map={recordStatus} value={r.status} />}
        columns={[
          { key: "code", label: "الرمز", render: (r) => <span className="mono small">{r.code}</span>, width: 120 },
          { key: "waqf_name", label: "الوقف", sortable: true, render: (r) => <div><Link href={`/dashboard/waqfs/${r.waqf_id}`} className="semibold" onClick={(e) => e.stopPropagation()}>{r.waqf_name}</Link><div className="xs muted">{r.waqif_name ? `الواقف: ${r.waqif_name}` : "واقف غير محدد"}</div></div> },
          { key: "waqf_type", label: "النوع", value: (r) => waqfTypes[r.waqf_type], hideOnMobile: true },
          { key: "district", label: "المديرية", hideOnMobile: true },
          { key: "properties_count", label: "الأصول", align: "center", sortable: true, render: (r) => <span className="row gap-1" style={{ justifyContent: "center" }}><Icon name="asset" size={14} className="muted" /><b className="num">{r.properties_count}</b><span className="xs muted">({r.leased_count} مؤجر)</span></span> },
          { key: "net", label: "صافي الريع", align: "end", sortable: true, value: (r) => Number(r.finance.net), render: (r) => <Money value={r.finance.net} /> },
          { key: "nazir_name", label: "الناظر", hideOnMobile: true },
          { key: "status", label: "الحالة", value: (r) => recordStatus[r.status]?.label, render: (r) => <StatusBadge map={recordStatus} value={r.status} /> },
        ]}
      />
    </>
  );
}
