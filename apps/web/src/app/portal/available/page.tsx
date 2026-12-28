"use client";

import { Icon } from "@/components/icons";
import { PortalShell } from "@/components/portal";
import { ButtonLink, EmptyState, SkeletonRows } from "@/components/ui";
import { area } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { propertyTypes } from "@/lib/labels";

type P = { property_id: number; property_name: string; property_type: string; district?: string; village?: string; area_sqm?: string; waqf_name: string };

export default function AvailablePage() {
  const { data, loading } = useQuery<{ data: P[] }>("/portal/available");
  return (
    <PortalShell wide>
      <div><h1 className="display" style={{ fontSize: "1.6rem" }}>أصول وقفية متاحة للتأجير</h1><p className="muted small mt-1">قدّم طلب استئجار إلكترونيًا، وتتولى الإدارة دراسته والتواصل معك.</p></div>
      {loading && !data ? <div className="p-card"><SkeletonRows rows={4} cols={2} /></div> : !data?.data.length ? <div className="p-card"><EmptyState icon="building" title="لا توجد أصول شاغرة حاليًا" /></div> : (
        <div className="avail-grid stagger">{data.data.map((p) => (
          <article key={p.property_id} className="p-card">
            <div className="p-card-head static"><span className="icon-tile gold"><Icon name={p.property_type === "agricultural" ? "leaf" : p.property_type === "shop" ? "store" : p.property_type === "plot" ? "land" : "building"} size={18} /></span><span className="grow"><strong>{p.property_name}</strong><span>{propertyTypes[p.property_type]}</span></span></div>
            <div className="p-meta"><span><Icon name="pin" size={13} /> {[p.district, p.village].filter(Boolean).join(" — ") || "—"}</span><span>{area(p.area_sqm)}</span><span>{p.waqf_name}</span></div>
            <ButtonLink href={`/portal/request?type=rental&property_id=${p.property_id}&subject=${encodeURIComponent(`طلب استئجار: ${p.property_name}`)}`} variant="primary" icon="contract">طلب استئجار</ButtonLink>
          </article>))}</div>
      )}
    </PortalShell>
  );
}
