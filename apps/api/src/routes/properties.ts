import { Router } from "express";
import { z } from "zod";
import { repo } from "../data/index.js";
import { centroid, isValidRing, polygonAreaSqm, toGeoJsonPolygon, type LngLat } from "../domain/geo.js";
import { reference } from "../domain/reference.js";
import { handle, HttpError, parse, requirePermission, today } from "../http/core.js";
import { audit, notifyStaff } from "../services/audit.js";
import { indexBy, name, search } from "../services/lookup.js";

export const propertiesRouter = Router();
const now = () => new Date().toISOString();
export const propertyTypes = ["agricultural", "plot", "built", "shop", "investment"] as const;

const propertyBody = z.object({
  waqf_id: z.coerce.number({ message: "اختر الوقف التابع له" }).int().positive("اختر الوقف التابع له"),
  property_name: z.string().trim().min(2, "اسم الأصل مطلوب").max(160),
  property_type: z.enum(propertyTypes, { message: "اختر نوع الأصل" }),
  address: z.string().trim().max(255).optional().nullable(),
  district: z.string().trim().max(80).optional().nullable(),
  area_sqm: z.coerce.number().nonnegative("المساحة لا تكون سالبة").optional().nullable(),
  estimated_value: z.coerce.number().nonnegative("القيمة لا تكون سالبة").optional().nullable(),
  status: z.enum(["vacant", "leased", "maintenance"]).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
});

async function enrich() {
  const [waqfs, parcels, contracts, tenants, encroachments] = await Promise.all([indexBy("waqfs"), repo.list("gis_parcels"), repo.list("lease_contracts"), indexBy("tenants"), repo.list("encroachments")]);
  return (p: Record<string, unknown>) => {
    const parcel = parcels.find((x) => x.property_id === p.property_id) ?? null;
    const contract = contracts.find((c) => c.property_id === p.property_id && c.contract_status === "active") ?? null;
    return {
      ...p,
      waqf_name: name(waqfs, p.waqf_id, "waqf_name"),
      parcel,
      surveyed: Boolean(parcel?.boundary_geojson),
      located: Boolean(parcel?.centroid_lat),
      active_contract: contract ? { contract_id: contract.contract_id, contract_number: contract.contract_number, tenant_name: name(tenants, contract.tenant_id, "full_name"), end_date: contract.end_date } : null,
      open_encroachments: encroachments.filter((e) => e.property_id === p.property_id && e.status !== "resolved").length,
    };
  };
}

propertiesRouter.get("/properties", handle(async (request) => {
  requirePermission(request, "waqfs.view");
  let rows = search(await repo.list("properties"), request.query.q, ["property_name", "property_code", "address", "district"]);
  if (request.query.waqf_id) rows = rows.filter((p) => String(p.waqf_id) === String(request.query.waqf_id));
  if (request.query.status) rows = rows.filter((p) => p.status === request.query.status);
  if (request.query.type) rows = rows.filter((p) => p.property_type === request.query.type);
  if (request.query.archived !== "1") rows = rows.filter((p) => !p.archived_at);
  const map = await enrich();
  return { data: rows.sort((a, b) => Number(b.property_id) - Number(a.property_id)).map(map) };
}));

propertiesRouter.get("/properties/:id", handle(async (request) => {
  requirePermission(request, "waqfs.view");
  const property = await repo.get("properties", Number(request.params.id));
  if (!property) throw new HttpError(404, "NOT_FOUND", "الأصل غير موجود");
  const map = await enrich();
  const [documents, encroachments, contracts, tenants] = await Promise.all([repo.list("documents", { property_id: property.property_id }), repo.list("encroachments", { property_id: property.property_id }), repo.list("lease_contracts", { property_id: property.property_id }), indexBy("tenants")]);
  return { data: { ...map(property), documents: documents.filter((d) => !d.archived_at), encroachments, contracts: contracts.map((c) => ({ ...c, tenant_name: name(tenants, c.tenant_id, "full_name") })) } };
}));

async function savePoint(propertyId: number, lat: number, lng: number) {
  const [parcel] = await repo.list("gis_parcels", { property_id: propertyId });
  if (parcel) return repo.update("gis_parcels", Number(parcel.parcel_id), { centroid_lat: lat, centroid_lng: lng });
  return repo.insert("gis_parcels", { property_id: propertyId, centroid_lat: lat, centroid_lng: lng, boundary_geojson: null, area_sqm: null, survey_date: today() });
}

propertiesRouter.post("/properties", handle(async (request, response) => {
  const actor = requirePermission(request, "waqfs.create");
  const { latitude, longitude, ...body } = parse(propertyBody, request.body);
  const waqf = await repo.get("waqfs", body.waqf_id);
  if (!waqf) throw new HttpError(400, "WAQF_NOT_FOUND", "الوقف المحدد غير موجود", { waqf_id: ["الوقف غير موجود"] });
  const created = await repo.insert("properties", { ...body, estimated_value: body.estimated_value?.toFixed(2) ?? null, status: body.status ?? "vacant", property_code: `TMP-${Date.now()}`, archived_at: null, updated_at: now() });
  const row = await repo.update("properties", Number(created.property_id), { property_code: reference("property", Number(created.property_id)) });
  if (latitude && longitude) await savePoint(Number(row.property_id), latitude, longitude);
  await audit(actor, "create", "properties", row.property_id, null, row, request.requestId);
  response.status(201);
  return { data: row };
}));

propertiesRouter.patch("/properties/:id", handle(async (request) => {
  const actor = requirePermission(request, "waqfs.update", "survey.write");
  const { latitude, longitude, ...body } = parse(propertyBody.partial(), request.body);
  const before = await repo.get("properties", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الأصل غير موجود");
  const after = await repo.update("properties", Number(before.property_id), { ...body, ...(body.estimated_value !== undefined ? { estimated_value: body.estimated_value?.toFixed(2) ?? null } : {}), updated_at: now() });
  if (latitude && longitude) await savePoint(Number(before.property_id), latitude, longitude);
  await audit(actor, "update", "properties", before.property_id, before, after, request.requestId);
  return { data: after };
}));

propertiesRouter.post("/properties/:id/archive", handle(async (request) => {
  const actor = requirePermission(request, "waqfs.archive");
  const before = await repo.get("properties", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الأصل غير موجود");
  const active = (await repo.list("lease_contracts", { property_id: before.property_id })).filter((c) => ["active", "draft"].includes(String(c.contract_status)));
  if (active.length) throw new HttpError(409, "HAS_ACTIVE_CONTRACTS", "لا يمكن تعطيل أصل عليه عقد ساري أو مسودة عقد.");
  const restore = request.body?.restore === true;
  const after = await repo.update("properties", Number(before.property_id), { archived_at: restore ? null : now(), updated_at: now() });
  await audit(actor, restore ? "restore" : "archive", "properties", before.property_id, before, after, request.requestId);
  return { data: after };
}));

propertiesRouter.put("/properties/:id/location", handle(async (request) => {
  const actor = requirePermission(request, "survey.write", "waqfs.update");
  const body = parse(z.object({ latitude: z.coerce.number().min(12).max(19, "الإحداثيات خارج نطاق اليمن"), longitude: z.coerce.number().min(41).max(55, "الإحداثيات خارج نطاق اليمن") }), request.body);
  const property = await repo.get("properties", Number(request.params.id));
  if (!property) throw new HttpError(404, "NOT_FOUND", "الأصل غير موجود");
  const parcel = await savePoint(Number(property.property_id), body.latitude, body.longitude);
  await audit(actor, "locate", "gis_parcels", parcel.parcel_id, null, parcel, request.requestId);
  return { data: parcel };
}));

/** حفظ مضلع الحدود: يُتحقق من صحته وتُحسب المساحة ومركز الثقل، ثم يحدث سجل الأصل بالمساحة. */
propertiesRouter.put("/properties/:id/parcel", handle(async (request) => {
  const actor = requirePermission(request, "survey.write", "waqfs.update");
  const body = parse(z.object({ ring: z.array(z.tuple([z.number(), z.number()])).min(3, "ارسم ثلاث نقاط على الأقل"), survey_date: z.string().optional() }), request.body);
  const ring = body.ring as LngLat[];
  if (!isValidRing(ring)) throw new HttpError(400, "INVALID_POLYGON", "إحداثيات المضلع غير صالحة");
  const property = await repo.get("properties", Number(request.params.id));
  if (!property) throw new HttpError(404, "NOT_FOUND", "الأصل غير موجود");
  const area = polygonAreaSqm(ring);
  if (area <= 0) throw new HttpError(400, "INVALID_POLYGON", "المضلع لا يكوّن مساحة صالحة");
  const [lng, lat] = centroid(ring);
  const [existing] = await repo.list("gis_parcels", { property_id: property.property_id });
  const patch = { boundary_geojson: toGeoJsonPolygon(ring), centroid_lat: lat, centroid_lng: lng, area_sqm: area, survey_date: body.survey_date ?? today(), surveyed_by: actor.user_id };
  const parcel = existing ? await repo.update("gis_parcels", Number(existing.parcel_id), patch) : await repo.insert("gis_parcels", { property_id: property.property_id, ...patch });
  await repo.update("properties", Number(property.property_id), { area_sqm: area, updated_at: now() });
  await audit(actor, "survey", "gis_parcels", parcel.parcel_id, existing ?? null, parcel, request.requestId);
  return { data: parcel, area_sqm: area };
}));

propertiesRouter.get("/map", handle(async (request) => {
  requirePermission(request, "waqfs.view");
  const map = await enrich();
  const properties = (await repo.list("properties")).filter((p) => !p.archived_at).map(map);
  const encroachments = await repo.list("encroachments");
  return { properties, encroachments };
}));

const encroachmentBody = z.object({
  property_id: z.coerce.number({ message: "اختر الأصل" }).int().positive("اختر الأصل"),
  title: z.string().trim().min(3, "عنوان الحالة مطلوب").max(160),
  description: z.string().trim().min(5, "صف الحالة باختصار").max(2000),
  observed_at: z.string().min(8, "تاريخ الرصد مطلوب"),
  severity: z.enum(["low", "medium", "high"]),
  status: z.enum(["open", "under_followup", "resolved"]).optional(),
  latitude: z.coerce.number().optional().nullable(),
  longitude: z.coerce.number().optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
  attachment_document_ids: z.array(z.string()).optional(),
});

propertiesRouter.get("/encroachments", handle(async (request) => {
  requirePermission(request, "waqfs.view");
  const [properties, users] = await Promise.all([indexBy("properties"), indexBy("users")]);
  let rows = search(await repo.list("encroachments"), request.query.q, ["title", "description"]);
  if (request.query.status) rows = rows.filter((r) => r.status === request.query.status);
  return { data: rows.sort((a, b) => String(b.observed_at).localeCompare(String(a.observed_at))).map((e) => ({ ...e, code: reference("encroachment", Number(e.encroachment_id)), property_name: name(properties, e.property_id, "property_name"), reporter_name: name(users, e.reported_by, "full_name") })) };
}));

propertiesRouter.post("/encroachments", handle(async (request, response) => {
  const actor = requirePermission(request, "survey.write");
  const body = parse(encroachmentBody, request.body);
  const property = await repo.get("properties", body.property_id);
  if (!property) throw new HttpError(400, "NOT_FOUND", "الأصل غير موجود", { property_id: ["الأصل غير موجود"] });
  const row = await repo.insert("encroachments", { ...body, status: body.status ?? "open", reported_by: actor.user_id, attachment_document_ids: body.attachment_document_ids ?? [] });
  await audit(actor, "create", "encroachments", row.encroachment_id, null, row, request.requestId);
  await notifyStaff("حالة تعدٍّ جديدة", `${body.title} — ${String(property.property_name)}`, "/dashboard/properties/encroachments");
  response.status(201);
  return { data: row };
}));

propertiesRouter.patch("/encroachments/:id", handle(async (request) => {
  const actor = requirePermission(request, "survey.write", "waqfs.update");
  const body = parse(encroachmentBody.partial(), request.body);
  const before = await repo.get("encroachments", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الحالة غير موجودة");
  const after = await repo.update("encroachments", Number(before.encroachment_id), body);
  await audit(actor, "update", "encroachments", before.encroachment_id, before, after, request.requestId);
  return { data: after };
}));
