"use client";

import { useEffect, useRef, useState } from "react";
import type * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Icon } from "./icons";
import { Button } from "./ui";
import { propertyStatus, propertyTypes } from "@/lib/labels";

export type MapProperty = { property_id: number; property_name: string; property_code?: string; property_type: string; status: string; waqf_name?: string | null; parcel?: { boundary_geojson?: { coordinates: [number, number][][] } | null; centroid_lat?: number | null; centroid_lng?: number | null } | null; open_encroachments?: number };
export type MapEncroachment = { encroachment_id: number; title: string; latitude?: number | null; longitude?: number | null; status: string; severity: string; property_name?: string | null };

const colors: Record<string, string> = { leased: "#0f7a55", vacant: "#1d5fa8", maintenance: "#a86207" };
const IBB: [number, number] = [13.9667, 44.1833];

type Props = {
  properties?: MapProperty[];
  encroachments?: MapEncroachment[];
  height?: number | string;
  /** وضع الرسم: يرسم مضلع الحدود بالنقر، ويعيد الحلقة [lng, lat] */
  draw?: { initial?: [number, number][]; onChange: (ring: [number, number][]) => void };
  /** وضع تحديد نقطة */
  pick?: { value?: [number, number] | null; onChange: (latlng: [number, number]) => void };
  focusId?: number;
  linkBase?: string;
};

/** خريطة الحصر: OpenStreetMap + صور فضائية، مضلعات الأصول ملونة حسب الحالة، ونقاط التعديات. */
export function WaqfMap({ properties = [], encroachments = [], height = 460, draw, pick, focusId, linkBase = "/dashboard/properties" }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const lib = useRef<typeof L | null>(null);
  const layers = useRef<{ data?: L.LayerGroup; draw?: L.LayerGroup; base?: Record<string, L.TileLayer> }>({});
  const [ready, setReady] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const [ring, setRing] = useState<[number, number][]>(draw?.initial ?? []);

  useEffect(() => {
    let disposed = false;
    import("leaflet").then((leaflet) => {
      if (disposed || !el.current || map.current) return;
      lib.current = leaflet;
      const m = leaflet.map(el.current, { zoomControl: false, attributionControl: true }).setView(IBB, 14);
      leaflet.control.zoom({ position: "topright" }).addTo(m);
      const osm = leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" });
      const sat = leaflet.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 19, attribution: "© Esri" });
      osm.addTo(m);
      layers.current = { data: leaflet.layerGroup().addTo(m), draw: leaflet.layerGroup().addTo(m), base: { osm, sat } };
      map.current = m;
      setReady(true);
    });
    return () => { disposed = true; map.current?.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current, base = layers.current.base;
    if (!m || !base) return;
    if (satellite) { base.osm.remove(); base.sat.addTo(m); } else { base.sat.remove(); base.osm.addTo(m); }
  }, [satellite, ready]);

  // طبقة البيانات
  useEffect(() => {
    const leaflet = lib.current, group = layers.current.data, m = map.current;
    if (!ready || !leaflet || !group || !m) return;
    group.clearLayers();
    const bounds: L.LatLngExpression[] = [];
    for (const p of properties) {
      const color = colors[p.status] ?? "#6b6659";
      const coords = p.parcel?.boundary_geojson?.coordinates?.[0];
      const popup = `<div class="map-pop"><strong>${escapeHtml(p.property_name)}</strong><span>${escapeHtml(propertyTypes[p.property_type] ?? p.property_type)} · ${escapeHtml(propertyStatus[p.status]?.label ?? p.status)}</span>${p.waqf_name ? `<span>${escapeHtml(p.waqf_name)}</span>` : ""}${p.open_encroachments ? `<span style="color:#b42318">⚠ ${p.open_encroachments} تعدٍّ مفتوح</span>` : ""}<a href="${linkBase}/${p.property_id}">فتح ملف الأصل ←</a></div>`;
      if (coords?.length) {
        const latlngs = coords.map(([lng, lat]) => [lat, lng] as [number, number]);
        const poly = leaflet.polygon(latlngs, { color, weight: focusId === p.property_id ? 3 : 2, fillColor: color, fillOpacity: focusId === p.property_id ? 0.35 : 0.22 }).bindPopup(popup);
        poly.on("mouseover", () => poly.setStyle({ fillOpacity: 0.4 })).on("mouseout", () => poly.setStyle({ fillOpacity: focusId === p.property_id ? 0.35 : 0.22 }));
        poly.addTo(group);
        bounds.push(...latlngs);
      } else if (p.parcel?.centroid_lat && p.parcel?.centroid_lng) {
        const ll: [number, number] = [Number(p.parcel.centroid_lat), Number(p.parcel.centroid_lng)];
        leaflet.circleMarker(ll, { radius: 8, color: "#fff", weight: 2, fillColor: color, fillOpacity: 1 }).bindPopup(popup).addTo(group);
        bounds.push(ll);
      }
    }
    for (const e of encroachments) {
      if (!e.latitude || !e.longitude) continue;
      const icon = leaflet.divIcon({ className: "", html: `<div style="width:26px;height:26px;border-radius:50%;background:#b42318;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.3);display:grid;place-items:center;color:#fff;font-weight:800;font-size:13px">!</div>`, iconSize: [26, 26], iconAnchor: [13, 13] });
      leaflet.marker([Number(e.latitude), Number(e.longitude)], { icon }).bindPopup(`<div class="map-pop"><strong>${escapeHtml(e.title)}</strong><span>${escapeHtml(e.property_name ?? "")}</span></div>`).addTo(group);
    }
    const focus = properties.find((p) => p.property_id === focusId);
    const fc = focus?.parcel?.boundary_geojson?.coordinates?.[0];
    if (fc?.length) m.fitBounds(fc.map(([lng, lat]) => [lat, lng] as [number, number]), { padding: [40, 40], maxZoom: 18 });
    else if (focus?.parcel?.centroid_lat) m.setView([Number(focus.parcel.centroid_lat), Number(focus.parcel.centroid_lng)], 17);
    else if (bounds.length && !draw && !pick) m.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [40, 40], maxZoom: 16 });
  }, [ready, properties, encroachments, focusId, draw, pick, linkBase]);

  // وضع الرسم / التحديد
  useEffect(() => {
    const leaflet = lib.current, m = map.current, group = layers.current.draw;
    if (!ready || !leaflet || !m || !group || (!draw && !pick)) return;
    const onClick = (e: L.LeafletMouseEvent) => {
      if (draw) setRing((r) => [...r, [Number(e.latlng.lng.toFixed(7)), Number(e.latlng.lat.toFixed(7))]]);
      if (pick) pick.onChange([Number(e.latlng.lat.toFixed(7)), Number(e.latlng.lng.toFixed(7))]);
    };
    m.on("click", onClick);
    m.getContainer().style.cursor = "crosshair";
    return () => { m.off("click", onClick); m.getContainer().style.cursor = ""; };
  }, [ready, draw, pick]);

  useEffect(() => {
    const leaflet = lib.current, group = layers.current.draw, m = map.current;
    if (!ready || !leaflet || !group || !m) return;
    group.clearLayers();
    if (draw) {
      draw.onChange(ring);
      const latlngs = ring.map(([lng, lat]) => [lat, lng] as [number, number]);
      if (latlngs.length >= 3) leaflet.polygon(latlngs, { color: "#c6a04f", weight: 2.5, dashArray: "6 4", fillColor: "#c6a04f", fillOpacity: 0.25 }).addTo(group);
      else if (latlngs.length === 2) leaflet.polyline(latlngs, { color: "#c6a04f", weight: 2.5, dashArray: "6 4" }).addTo(group);
      latlngs.forEach((ll, i) => leaflet.circleMarker(ll, { radius: 6, color: "#0c1a2e", weight: 2, fillColor: i === 0 ? "#c6a04f" : "#fff", fillOpacity: 1 }).addTo(group));
    }
    if (pick?.value) {
      leaflet.circleMarker(pick.value, { radius: 9, color: "#fff", weight: 3, fillColor: "#c6a04f", fillOpacity: 1 }).addTo(group);
      m.setView(pick.value, Math.max(m.getZoom(), 16));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, ring, pick?.value]);

  useEffect(() => {
    if (draw?.initial?.length && lib.current && map.current) map.current.fitBounds(draw.initial.map(([lng, lat]) => [lat, lng] as [number, number]), { padding: [50, 50], maxZoom: 18 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return (
    <div className="map-frame" style={{ height }}>
      <div ref={el} style={{ position: "absolute", inset: 0 }} />
      {!ready && <div className="skeleton" style={{ position: "absolute", inset: 0, borderRadius: 0 }} />}
      <div className="map-toolbar">
        <Button size="sm" icon="layers" onClick={() => setSatellite((s) => !s)}>{satellite ? "خريطة" : "فضائي"}</Button>
        {draw && <><Button size="sm" icon="undo" onClick={() => setRing((r) => r.slice(0, -1))} disabled={!ring.length}>تراجع</Button><Button size="sm" icon="trash" onClick={() => setRing([])} disabled={!ring.length}>مسح</Button></>}
      </div>
      {!draw && !pick && (
        <div className="map-legend">
          <span><i style={{ background: colors.leased }} />مؤجر</span>
          <span><i style={{ background: colors.vacant }} />شاغر</span>
          <span><i style={{ background: colors.maintenance }} />تحت الصيانة</span>
          {encroachments.length > 0 && <span><i style={{ background: "#b42318", borderRadius: "50%" }} />تعدٍّ</span>}
        </div>
      )}
      {draw && <div className="map-legend"><span><Icon name="draw" size={14} />انقر على الخريطة لإضافة رؤوس الحدود ({ring.length} نقاط)</span></div>}
      {pick && <div className="map-legend"><span><Icon name="pin" size={14} />انقر لتحديد موقع الأصل</span></div>}
    </div>
  );
}

function escapeHtml(s: string) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string); }
