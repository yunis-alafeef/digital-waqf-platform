"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { Badge, Card, ErrorState, PageHeader, Skeleton, StatusBadge } from "@/components/ui";
import { WaqfMap, type MapEncroachment, type MapProperty } from "@/components/waqf-map";
import { useQuery } from "@/lib/hooks";
import { propertyStatus, propertyTypes } from "@/lib/labels";

export default function MapPage() {
  const map = useQuery<{ properties: (MapProperty & { surveyed?: boolean })[] }>("/map");
  const enc = useQuery<{ data: MapEncroachment[] }>("/encroachments");
  const [status, setStatus] = useState("");
  const [showEnc, setShowEnc] = useState(true);
  const [focus, setFocus] = useState<number>();
  const [q, setQ] = useState("");
  const list = useMemo(() => (map.data?.properties ?? []).filter((p) => (!status || p.status === status) && (!q || p.property_name.includes(q))), [map.data, status, q]);
  const surveyed = (map.data?.properties ?? []).filter((p) => p.parcel?.boundary_geojson).length;
  const total = map.data?.properties.length ?? 0;
  return (
    <>
      <PageHeader eyebrow="الأوقاف والأصول" title="خريطة الحصر الجغرافي" description={`${surveyed} من ${total} أصلًا محصورة بحدودها. انقر على أي أصل لعرض بطاقته.`} />
      {map.error ? <ErrorState error={map.error} onRetry={map.refetch} /> : (
        <div className="grid split-side" style={{ gridTemplateColumns: "minmax(0,1fr) 320px", alignItems: "start" }}>
          <Card pad={false}>
            <div className="map-toolbar" style={{ padding: 12, display: "flex", gap: 8, flexWrap: "wrap" }}>
              {["", "leased", "vacant", "maintenance"].map((s) => <button key={s} className={`chip ${status === s ? "active" : ""}`} onClick={() => setStatus(s)}>{s ? propertyStatus[s].label : "الكل"}</button>)}
              <button className={`chip ${showEnc ? "active" : ""}`} onClick={() => setShowEnc((x) => !x)}><Icon name="alert" size={13} />التعديات</button>
            </div>
            <div style={{ padding: "0 12px 12px" }}>{map.loading ? <Skeleton h={600} r={16} /> : <WaqfMap height="min(72vh, 680px)" properties={list} encroachments={showEnc ? enc.data?.data.filter((e) => e.status !== "resolved") : []} focusId={focus} />}</div>
          </Card>
          <Card pad={false} title="الأصول" description={`${list.length} نتيجة`}>
            <div style={{ padding: "0 14px 10px" }}><div className="input-icon"><Icon name="search" size={16} /><input className="input" placeholder="بحث باسم الأصل" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
            <div className="list" style={{ maxHeight: "62vh", overflowY: "auto" }}>{list.map((p) => (
              <button key={p.property_id} className="list-item w-full" style={{ border: 0, background: focus === p.property_id ? "var(--gold-50)" : "none", textAlign: "start" }} onClick={() => setFocus(p.property_id)}>
                <span className="grow"><strong>{p.property_name}</strong><span>{propertyTypes[p.property_type]} · {p.waqf_name}</span></span>
                <span className="stack" style={{ gap: 4, justifyItems: "end" }}><StatusBadge map={propertyStatus} value={p.status} />{!p.parcel?.boundary_geojson && <Badge plain>بدون حدود</Badge>}</span>
              </button>
            ))}</div>
            <div style={{ padding: 14 }}><Link href="/dashboard/properties" className="small gold semibold">سجل الأصول الكامل ←</Link></div>
          </Card>
        </div>
      )}
    </>
  );
}
