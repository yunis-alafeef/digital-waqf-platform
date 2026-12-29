"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { DataTable } from "@/components/data-table";
import { Icon } from "@/components/icons";
import { Badge, ButtonLink, Money, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { qs } from "@/lib/api";
import { area, compact } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { useLookups } from "@/lib/lookups";
import { propertyStatus, propertyTypes } from "@/lib/labels";
import { useSession } from "@/lib/session";
import type { MapProperty } from "@/components/waqf-map";

export type PropertyRow = MapProperty & { property_code: string; waqf_id: number; address?: string | null; district?: string | null; area_sqm?: string | null; estimated_value?: string | null; description?: string | null; surveyed: boolean; located: boolean; active_contract: { contract_id: number; contract_number: string; tenant_name: string; end_date: string } | null; open_encroachments: number; created_at: string; archived_at?: string | null };

function PropertiesList() {
  const router = useRouter();
  const params = useSearchParams();
  const { can } = useSession();
  const lookups = useLookups();
  const [waqf, setWaqf] = useState(params.get("waqf_id") ?? "");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const { data, loading, error, refetch } = useQuery<{ data: PropertyRow[] }>(`/properties${qs({ waqf_id: waqf, status, type })}`);
  const rows = data?.data ?? [];
  return (
    <>
      <PageHeader eyebrow="الأوقاف والأصول" title="سجل الأصول والممتلكات" description="الأراضي والمباني والمحلات الوقفية مع حالة الحصر والتأجير والتعديات." actions={<>
        <ButtonLink href="/dashboard/properties/map" icon="map">خريطة الحصر</ButtonLink>
        {can("waqfs.create") && <ButtonLink href="/dashboard/properties/new" variant="primary" icon="plus">إضافة أصل</ButtonLink>}
      </>} />
      <div className="grid grid-4 stagger mb-4">
        <Stat label="إجمالي الأصول" value={rows.length} icon="asset" />
        <Stat label="مؤجرة" value={rows.filter((r) => r.status === "leased").length} icon="contract" meta={<>شاغرة: <b className="num">{rows.filter((r) => r.status === "vacant").length}</b></>} />
        <Stat label="محصورة جغرافيًا" value={rows.filter((r) => r.surveyed).length} icon="map" meta={<>بدون حدود: <b className="num">{rows.filter((r) => !r.surveyed).length}</b></>} />
        <Stat label="القيمة التقديرية" value={compact(rows.reduce((s, r) => s + Number(r.estimated_value ?? 0), 0))} unit="ر.ي" icon="coins" />
      </div>
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.property_id} exportName="سجل-الأصول"
        onRowClick={(r) => router.push(`/dashboard/properties/${r.property_id}`)}
        searchPlaceholder="ابحث بالاسم، الرمز، العنوان…"
        filters={<>
          <select className="select" value={waqf} onChange={(e) => setWaqf(e.target.value)} aria-label="الوقف"><option value="">كل الأوقاف</option>{lookups?.waqfs.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}</select>
          <select className="select" value={type} onChange={(e) => setType(e.target.value)} aria-label="النوع"><option value="">كل الأنواع</option>{Object.entries(propertyTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="الحالة"><option value="">كل الحالات</option>{Object.entries(propertyStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        </>}
        empty={{ icon: "asset", title: "لا توجد أصول مطابقة" }}
        mobileTitle={(r) => r.property_name} mobileBadge={(r) => <StatusBadge map={propertyStatus} value={r.status} />}
        columns={[
          { key: "property_code", label: "الرمز", render: (r) => <span className="mono small">{r.property_code}</span>, width: 120 },
          { key: "property_name", label: "الأصل", sortable: true, render: (r) => <div><Link href={`/dashboard/properties/${r.property_id}`} onClick={(e) => e.stopPropagation()} className="semibold">{r.property_name}</Link><div className="xs muted">{r.waqf_name}</div></div> },
          { key: "property_type", label: "النوع", value: (r) => propertyTypes[r.property_type] },
          { key: "area_sqm", label: "المساحة", align: "end", sortable: true, value: (r) => Number(r.area_sqm ?? 0), render: (r) => area(r.area_sqm), hideOnMobile: true },
          { key: "estimated_value", label: "القيمة", align: "end", sortable: true, value: (r) => Number(r.estimated_value ?? 0), render: (r) => <Money value={r.estimated_value} />, hideOnMobile: true },
          { key: "tenant", label: "المستأجر", value: (r) => r.active_contract?.tenant_name ?? "", render: (r) => r.active_contract ? <span className="small">{r.active_contract.tenant_name}</span> : <span className="subtle small">—</span> },
          { key: "surveyed", label: "الحصر", value: (r) => (r.surveyed ? "محصور" : "غير محصور"), render: (r) => <span className="row gap-1">{r.surveyed ? <Badge tone="success" plain>محصور</Badge> : <Badge plain>بدون حدود</Badge>}{r.open_encroachments > 0 && <Badge tone="danger" plain><Icon name="alert" size={12} />{r.open_encroachments}</Badge>}</span> },
          { key: "status", label: "الحالة", value: (r) => propertyStatus[r.status]?.label, render: (r) => <StatusBadge map={propertyStatus} value={r.status} /> },
        ]} />
    </>
  );
}

export default function PropertiesPage() { return <Suspense><PropertiesList /></Suspense>; }
