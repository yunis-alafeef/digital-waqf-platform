import { Router } from "express";
import { z } from "zod";
import { repo } from "../data/index.js";
import { reference } from "../domain/reference.js";
import { handle, HttpError, maskTail, parse, requirePermission } from "../http/core.js";
import { audit } from "../services/audit.js";
import { totals } from "../services/finance.js";
import { indexBy, name, search } from "../services/lookup.js";

export const waqfsRouter = Router();
const now = () => new Date().toISOString();

const waqifBody = z.object({ full_name: z.string().trim().min(3, "اسم الواقف مطلوب").max(160), national_id: z.string().trim().max(20).optional().nullable(), waqf_date: z.string().optional().nullable(), phone: z.string().trim().max(20).optional().nullable() });

waqfsRouter.get("/waqifs", handle(async (request) => {
  const actor = requirePermission(request, "waqfs.view");
  const waqfs = await repo.list("waqfs");
  const rows = search(await repo.list("waqifs"), request.query.q, ["full_name", "national_id"]);
  return { data: rows.map((w) => ({ ...w, national_id: actor.permissions.includes("waqfs.update") ? w.national_id : maskTail(w.national_id), waqfs_count: waqfs.filter((x) => x.waqif_id === w.waqif_id).length })) };
}));

waqfsRouter.post("/waqifs", handle(async (request, response) => {
  const actor = requirePermission(request, "waqfs.create");
  const body = parse(waqifBody, request.body);
  const row = await repo.insert("waqifs", { ...body, waqf_date: body.waqf_date || null });
  await audit(actor, "create", "waqifs", row.waqif_id, null, row, request.requestId);
  response.status(201);
  return { data: row };
}));

waqfsRouter.patch("/waqifs/:id", handle(async (request) => {
  const actor = requirePermission(request, "waqfs.update");
  const body = parse(waqifBody.partial(), request.body);
  const before = await repo.get("waqifs", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الواقف غير موجود");
  const after = await repo.update("waqifs", Number(request.params.id), body);
  await audit(actor, "update", "waqifs", before.waqif_id, before, after, request.requestId);
  return { data: after };
}));

const waqfBody = z.object({
  waqf_name: z.string().trim().min(3, "اسم الوقف مطلوب (3 أحرف على الأقل)").max(180),
  waqf_type: z.enum(["charitable", "family", "joint"], { message: "اختر نوع الوقف" }),
  deed_number: z.string().trim().max(60).optional().nullable(),
  waqif_id: z.coerce.number().int().positive().optional().nullable(),
  nazir_user_id: z.string().uuid().optional().nullable().or(z.literal("")),
  district: z.string().trim().max(80).optional().nullable(),
  established_at: z.string().optional().nullable().or(z.literal("")),
  description: z.string().trim().max(2000).optional().nullable(),
  status: z.enum(["active", "inactive", "under_review"]).optional(),
});

async function enrich() {
  const [waqifs, users, properties, documents, contracts, transactions] = await Promise.all([indexBy("waqifs"), indexBy("users"), repo.list("properties"), repo.list("documents"), repo.list("lease_contracts"), repo.list("financial_transactions")]);
  return (w: Record<string, unknown>) => {
    const props = properties.filter((p) => p.waqf_id === w.waqf_id && !p.archived_at);
    return {
      ...w,
      code: reference("waqf", Number(w.waqf_id)),
      waqif_name: name(waqifs, w.waqif_id, "full_name"),
      nazir_name: name(users, w.nazir_user_id, "full_name") ?? "إدارة الأوقاف",
      properties_count: props.length,
      leased_count: props.filter((p) => p.status === "leased").length,
      documents_count: documents.filter((d) => d.waqf_id === w.waqf_id && !d.archived_at).length,
      active_contracts: contracts.filter((c) => c.contract_status === "active" && props.some((p) => p.property_id === c.property_id)).length,
      total_value: props.reduce((s, p) => s + Number(p.estimated_value ?? 0), 0).toFixed(2),
      finance: totals(transactions.filter((t) => t.waqf_id === w.waqf_id)),
    };
  };
}

waqfsRouter.get("/waqfs", handle(async (request) => {
  const actor = requirePermission(request, "waqfs.view");
  let rows = search(await repo.list("waqfs"), request.query.q, ["waqf_name", "deed_number", "district"]);
  if (actor.role === "nazir") rows = rows.filter((w) => w.nazir_user_id === actor.user_id);
  if (request.query.status) rows = rows.filter((w) => w.status === request.query.status);
  if (request.query.type) rows = rows.filter((w) => w.waqf_type === request.query.type);
  const map = await enrich();
  return { data: rows.sort((a, b) => Number(b.waqf_id) - Number(a.waqf_id)).map(map) };
}));

waqfsRouter.get("/waqfs/:id", handle(async (request) => {
  requirePermission(request, "waqfs.view");
  const waqf = await repo.get("waqfs", Number(request.params.id));
  if (!waqf) throw new HttpError(404, "NOT_FOUND", "الوقف غير موجود");
  const id = waqf.waqf_id;
  const [properties, documents, conditions, entitlements, beneficiaries, logs] = await Promise.all([repo.list("properties", { waqf_id: id }), repo.list("documents", { waqf_id: id }), repo.list("waqif_conditions", { waqf_id: id }), repo.list("waqf_beneficiaries", { waqf_id: id }), indexBy("beneficiaries"), repo.list("audit_logs")]);
  const map = await enrich();
  return {
    data: {
      ...map(waqf),
      properties,
      documents: documents.filter((d) => !d.archived_at),
      conditions: conditions.sort((a, b) => Number(a.priority_order) - Number(b.priority_order)),
      entitlements: entitlements.map((e) => ({ ...e, beneficiary_name: name(beneficiaries, e.beneficiary_id, "full_name") })),
      history: logs.filter((l) => l.target_table === "waqfs" && l.record_id === String(id)).slice(-10).reverse(),
    },
  };
}));

waqfsRouter.post("/waqfs", handle(async (request, response) => {
  const actor = requirePermission(request, "waqfs.create");
  const body = parse(waqfBody, request.body);
  const row = await repo.insert("waqfs", { ...body, nazir_user_id: body.nazir_user_id || null, established_at: body.established_at || null, status: body.status ?? "under_review", archived_at: null, updated_at: now() });
  await audit(actor, "create", "waqfs", row.waqf_id, null, row, request.requestId);
  response.status(201);
  return { data: { ...row, code: reference("waqf", Number(row.waqf_id)) } };
}));

waqfsRouter.patch("/waqfs/:id", handle(async (request) => {
  const actor = requirePermission(request, "waqfs.update");
  const body = parse(waqfBody.partial(), request.body);
  const before = await repo.get("waqfs", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الوقف غير موجود");
  const after = await repo.update("waqfs", Number(request.params.id), { ...body, nazir_user_id: body.nazir_user_id === "" ? null : body.nazir_user_id, established_at: body.established_at === "" ? null : body.established_at, updated_at: now() });
  await audit(actor, "update", "waqfs", before.waqf_id, before, after, request.requestId);
  return { data: after };
}));

/** التعطيل بدل الحذف: يفحص الارتباطات أولًا ويمنع التعطيل مع وجود عقود سارية. */
waqfsRouter.post("/waqfs/:id/archive", handle(async (request) => {
  const actor = requirePermission(request, "waqfs.archive");
  const before = await repo.get("waqfs", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الوقف غير موجود");
  const properties = await repo.list("properties", { waqf_id: before.waqf_id });
  const contracts = await repo.list("lease_contracts");
  const active = contracts.filter((c) => c.contract_status === "active" && properties.some((p) => p.property_id === c.property_id));
  if (active.length) throw new HttpError(409, "HAS_ACTIVE_CONTRACTS", `لا يمكن تعطيل الوقف لوجود ${active.length} عقد/عقود سارية على أصوله. أنهِ العقود أولًا.`);
  const restore = request.body?.restore === true;
  const after = await repo.update("waqfs", Number(before.waqf_id), { status: restore ? "active" : "inactive", archived_at: restore ? null : now(), updated_at: now() });
  await audit(actor, restore ? "restore" : "archive", "waqfs", before.waqf_id, before, after, request.requestId);
  return { data: after, linked: { properties: properties.length } };
}));
