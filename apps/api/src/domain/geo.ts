/** نقطة [خط الطول, خط العرض] بنظام WGS84 (SRID 4326). */
export type LngLat = [number, number];

const EARTH_RADIUS = 6_378_137;
const rad = (deg: number) => (deg * Math.PI) / 180;

export function isValidRing(ring: LngLat[]): boolean {
  return ring.length >= 3 && ring.every(([lng, lat]) => Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180);
}

/** مساحة مضلع على سطح الكرة بالمتر المربع (Chamberlain & Duquette). قاعدة البيانات تعيد حسابها بـ ST_Area(geography). */
export function polygonAreaSqm(ring: LngLat[]): number {
  if (!isValidRing(ring)) return 0;
  let total = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lng1, lat1] = ring[i];
    const [lng2, lat2] = ring[(i + 1) % ring.length];
    total += rad(lng2 - lng1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
  }
  return Math.round(Math.abs((total * EARTH_RADIUS * EARTH_RADIUS) / 2) * 100) / 100;
}

export function centroid(ring: LngLat[]): LngLat {
  const lng = ring.reduce((s, p) => s + p[0], 0) / ring.length;
  const lat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
  return [Math.round(lng * 1e6) / 1e6, Math.round(lat * 1e6) / 1e6];
}

export function toGeoJsonPolygon(ring: LngLat[]) {
  const closed = [...ring, ring[0]];
  return { type: "Polygon" as const, coordinates: [closed] };
}
