import { Router } from "express";
import { z } from "zod";
import { repo } from "../data/index.js";
import { expiringSoon, findConflict } from "../domain/contracts.js";
import { reference } from "../domain/reference.js";
import { handle, HttpError, parse, requirePermission, today } from "../http/core.js";
import { audit, notify, notifyStaff } from "../services/audit.js";
import { contractFinance, generateInvoices } from "../services/finance.js";
import { indexBy, name, search } from "../services/lookup.js";

export const contractsRouter = Router();
const now = () => new Date().toISOString();
const frequency = z.enum(["monthly", "quarterly", "semiannual", "annual"], { message: "اختر دورية السداد" });

const tenantBody = z.object({ full_name: z.string().trim().min(3, "اسم المستأجر مطلوب").max(160), national_id_or_cr: z.string().trim().min(5, "رقم الهوية أو السجل التجاري مطلوب").max(25), phone: z.string().trim().regex(/^(7[01378]\d{7}|0\d{6,8})$/, "رقم الهاتف غير صحيح") });

contractsRouter.get("/tenants", handle(async (request) => {
  requirePermission(request, "contracts.manage", "finance.record", "contracts.approve");
  const contracts = await repo.list("lease_contracts");
  const rows = search(await repo.list("tenants"), request.query.q, ["full_name", "national_id_or_cr", "phone"]);
  return { data: rows.map((t) => ({ ...t, contracts_count: contracts.filter((c) => c.tenant_id === t.tenant_id).length, active_contracts: contracts.filter((c) => c.tenant_id === t.tenant_id && c.contract_status === "active").length })) };
}));

contractsRouter.post("/tenants", handle(async (request, response) => {
  const actor = requirePermission(request, "contracts.manage");
  const body = parse(tenantBody, request.body);
  if ((await repo.list("tenants", { national_id_or_cr: body.national_id_or_cr })).length) throw new HttpError(409, "DUPLICATE", "يوجد مستأجر بنفس رقم الهوية", { national_id_or_cr: ["مسجل مسبقًا"] });
  const [user] = await repo.list("users", { phone: body.phone });
  const row = await repo.insert("tenants", { ...body, user_id: user && user.role === "tenant" ? user.user_id : null });
  await audit(actor, "create", "tenants", row.tenant_id, null, row, request.requestId);
  response.status(201);
  return { data: row };
}));

contractsRouter.patch("/tenants/:id", handle(async (request) => {
  const actor = requirePermission(request, "contracts.manage");
  const body = parse(tenantBody.partial(), request.body);
  const before = await repo.get("tenants", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "المستأجر غير موجود");
  const after = await repo.update("tenants", Number(before.tenant_id), body);
  await audit(actor, "update", "tenants", before.tenant_id, before, after, request.requestId);
  return { data: after };
}));

async function enrich() {
  const [properties, tenants, waqfs, users] = await Promise.all([indexBy("properties"), indexBy("tenants"), indexBy("waqfs"), indexBy("users")]);
  return (c: Record<string, unknown>): Record<string, unknown> => {
    const property = properties.get(String(c.property_id));
    return { ...c, property_name: property?.property_name ?? null, property_code: property?.property_code ?? null, property_type: property?.property_type ?? null, waqf_id: property?.waqf_id ?? null, waqf_name: name(waqfs, property?.waqf_id, "waqf_name"), tenant_name: name(tenants, c.tenant_id, "full_name"), tenant_phone: name(tenants, c.tenant_id, "phone"), approved_by_name: name(users, c.approved_by, "full_name") };
  };
}

contractsRouter.get("/contracts", handle(async (request) => {
  requirePermission(request, "contracts.manage", "contracts.approve", "finance.record");
  const map = await enrich();
  let rows = (await repo.list("lease_contracts")).map(map);
  rows = search(rows, request.query.q, ["contract_number", "property_name", "tenant_name"]);
  if (request.query.status) rows = rows.filter((c) => c.contract_status === request.query.status);
  const withFinance = await Promise.all(rows.map(async (c): Promise<Record<string, unknown>> => ({ ...c, finance: (await contractFinance(Number(c.contract_id))).summary })));
  return { data: withFinance.sort((a, b) => Number(b.contract_id) - Number(a.contract_id)) };
}));

contractsRouter.get("/contracts/alerts", handle(async (request) => {
  requirePermission(request, "contracts.manage", "contracts.approve");
  const map = await enrich();
  const days = Number(request.query.days ?? 60);
  return { data: expiringSoon((await repo.list("lease_contracts")) as never, today(), days).map((c) => map(c as never)) };
}));

/** إرسال تنبيهات قرب الانتهاء: إشعار للموظفين وللمستأجر إن كان له حساب، مع تسجيل التنبيه. */
contractsRouter.post("/contracts/alerts/dispatch", handle(async (request) => {
  const actor = requirePermission(request, "contracts.manage");
  const map = await enrich();
  const tenants = await indexBy("tenants");
  const soon = expiringSoon((await repo.list("lease_contracts")) as never, today(), Number(request.body?.days ?? 60));
  for (const c of soon) {
    const contract = map(c as never);
    await notifyStaff("عقد يقترب من الانتهاء", `العقد ${String(contract.contract_number)} (${String(contract.property_name)}) ينتهي خلال ${c.days_left} يومًا.`, `/dashboard/contracts/${c.contract_id}`);
    await notify(tenants.get(String(contract.tenant_id))?.user_id as string | null, "عقدك يقترب من الانتهاء", `ينتهي عقد ${String(contract.property_name)} بتاريخ ${c.end_date}. تواصل مع إدارة الأوقاف للتجديد.`, "/portal/me");
    await repo.update("lease_contracts", c.contract_id, { last_alert_at: now() });
  }
  await audit(actor, "dispatch_alerts", "lease_contracts", null, null, { count: soon.length }, request.requestId);
  return { sent: soon.length };
}));

contractsRouter.get("/contracts/:id", handle(async (request) => {
  requirePermission(request, "contracts.manage", "contracts.approve", "finance.record");
  const contract = await repo.get("lease_contracts", Number(request.params.id));
  if (!contract) throw new HttpError(404, "NOT_FOUND", "العقد غير موجود");
  const map = await enrich();
  const [finance, payments, tenant, property, logs] = await Promise.all([contractFinance(Number(contract.contract_id)), repo.list("payments"), repo.get("tenants", Number(contract.tenant_id)), repo.get("properties", Number(contract.property_id)), repo.list("audit_logs")]);
  const invoiceIds = new Set(finance.invoices.map((i) => i.invoice_id));
  return { data: { ...map(contract), tenant, property, ...finance, payments: payments.filter((p) => invoiceIds.has(Number(p.invoice_id))).sort((a, b) => String(b.payment_date).localeCompare(String(a.payment_date))), history: logs.filter((l) => l.target_table === "lease_contracts" && l.record_id === String(contract.contract_id)).reverse() } };
}));

const contractBody = z.object({
  property_id: z.coerce.number({ message: "اختر الأصل" }).int().positive("اختر الأصل"),
  tenant_id: z.coerce.number({ message: "اختر المستأجر" }).int().positive("اختر المستأجر"),
  start_date: z.string().min(8, "تاريخ البداية مطلوب"),
  end_date: z.string().min(8, "تاريخ النهاية مطلوب"),
  annual_rent: z.coerce.number().positive("قيمة الإيجار السنوي مطلوبة"),
  payment_frequency: frequency,
  terms: z.string().trim().max(4000).optional().nullable(),
  activate: z.boolean().optional(),
}).refine((v) => v.start_date < v.end_date, { message: "تاريخ النهاية يجب أن يكون بعد البداية", path: ["end_date"] });

async function activate(contract: Record<string, unknown>, actorId: string) {
  await generateInvoices(contract);
  await repo.update("properties", Number(contract.property_id), { status: "leased", updated_at: now() });
  return repo.update("lease_contracts", Number(contract.contract_id), { contract_status: "active", approved_by: actorId, updated_at: now() });
}

contractsRouter.post("/contracts", handle(async (request, response) => {
  const actor = requirePermission(request, "contracts.manage");
  const body = parse(contractBody, request.body);
  const property = await repo.get("properties", body.property_id);
  if (!property || property.archived_at) throw new HttpError(400, "PROPERTY_UNAVAILABLE", "الأصل غير موجود أو معطل", { property_id: ["غير متاح"] });
  if (property.status === "maintenance") throw new HttpError(409, "PROPERTY_MAINTENANCE", "الأصل تحت الصيانة ولا يمكن تأجيره حاليًا", { property_id: ["تحت الصيانة"] });
  const conflict = findConflict(body, (await repo.list("lease_contracts")) as never);
  if (conflict) throw new HttpError(409, "CONTRACT_CONFLICT", `يتعارض مع العقد ${String((conflict as unknown as Record<string, unknown>).contract_number)} على الأصل نفسه في الفترة نفسها`, { start_date: ["فترة متعارضة"] });
  const { activate: shouldActivate, ...data } = body;
  const created = await repo.insert("lease_contracts", { ...data, annual_rent: data.annual_rent.toFixed(2), contract_type: property.property_type, contract_status: "draft", approved_by: null, contract_number: `TMP-${Date.now()}`, termination_date: null, termination_reason: null, renewed_from_id: null, updated_at: now() });
  let row = await repo.update("lease_contracts", Number(created.contract_id), { contract_number: reference("contract", Number(created.contract_id)) });
  if (shouldActivate && actor.permissions.includes("contracts.approve")) row = await activate(row, actor.user_id);
  await audit(actor, "create", "lease_contracts", row.contract_id, null, row, request.requestId);
  response.status(201);
  return { data: row };
}));

contractsRouter.patch("/contracts/:id", handle(async (request) => {
  const actor = requirePermission(request, "contracts.manage");
  const before = await repo.get("lease_contracts", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "العقد غير موجود");
  let patch: Record<string, unknown>;
  if (before.contract_status === "draft") {
    const body = parse(contractBody, { ...before, ...request.body });
    const conflict = findConflict({ ...body, contract_id: Number(before.contract_id) }, (await repo.list("lease_contracts")) as never);
    if (conflict) throw new HttpError(409, "CONTRACT_CONFLICT", "الفترة الجديدة تتعارض مع عقد آخر على الأصل نفسه");
    const { activate: _a, ...data } = body;
    patch = { ...data, annual_rent: data.annual_rent.toFixed(2) };
  } else {
    patch = parse(z.object({ terms: z.string().trim().max(4000) }), request.body);
  }
  const after = await repo.update("lease_contracts", Number(before.contract_id), { ...patch, updated_at: now() });
  await audit(actor, "update", "lease_contracts", before.contract_id, before, after, request.requestId);
  return { data: after };
}));

contractsRouter.post("/contracts/:id/activate", handle(async (request) => {
  const actor = requirePermission(request, "contracts.approve");
  const before = await repo.get("lease_contracts", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "العقد غير موجود");
  if (before.contract_status !== "draft") throw new HttpError(409, "NOT_DRAFT", "يمكن اعتماد المسودات فقط");
  const after = await activate(before, actor.user_id);
  await audit(actor, "approve", "lease_contracts", before.contract_id, before, after, request.requestId);
  return { data: after };
}));

contractsRouter.post("/contracts/:id/renew", handle(async (request, response) => {
  const actor = requirePermission(request, "contracts.manage");
  const before = await repo.get("lease_contracts", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "العقد غير موجود");
  if (!["active", "expired"].includes(String(before.contract_status))) throw new HttpError(409, "NOT_RENEWABLE", "يمكن تجديد العقود السارية أو المنتهية فقط");
  const body = parse(z.object({ end_date: z.string().min(8, "تاريخ نهاية التجديد مطلوب"), annual_rent: z.coerce.number().positive("القيمة مطلوبة"), payment_frequency: frequency }).refine((v) => v.end_date > String(before.end_date), { message: "نهاية التجديد يجب أن تكون بعد نهاية العقد الحالي", path: ["end_date"] }), request.body);
  const start_date = String(before.end_date);
  const conflict = findConflict({ property_id: Number(before.property_id), start_date, end_date: body.end_date, contract_id: Number(before.contract_id) }, (await repo.list("lease_contracts")) as never);
  if (conflict) throw new HttpError(409, "CONTRACT_CONFLICT", "فترة التجديد تتعارض مع عقد آخر");
  const created = await repo.insert("lease_contracts", { property_id: before.property_id, tenant_id: before.tenant_id, start_date, end_date: body.end_date, annual_rent: body.annual_rent.toFixed(2), payment_frequency: body.payment_frequency, terms: before.terms, contract_type: before.contract_type, contract_status: "draft", approved_by: null, contract_number: `TMP-${Date.now()}`, renewed_from_id: before.contract_id, termination_date: null, termination_reason: null, updated_at: now() });
  let renewed = await repo.update("lease_contracts", Number(created.contract_id), { contract_number: reference("contract", Number(created.contract_id)) });
  await repo.update("lease_contracts", Number(before.contract_id), { contract_status: "expired", updated_at: now() });
  if (actor.permissions.includes("contracts.approve")) renewed = await activate(renewed, actor.user_id);
  await audit(actor, "renew", "lease_contracts", before.contract_id, before, renewed, request.requestId);
  response.status(201);
  return { data: renewed };
}));

/** الإنهاء: يسجل التاريخ والسبب، يلغي الفواتير المستقبلية غير المدفوعة، ويعيد الأصل شاغرًا. */
contractsRouter.post("/contracts/:id/terminate", handle(async (request) => {
  const actor = requirePermission(request, "contracts.manage");
  const before = await repo.get("lease_contracts", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "العقد غير موجود");
  if (!["active", "draft"].includes(String(before.contract_status))) throw new HttpError(409, "NOT_ACTIVE", "العقد ليس ساريًا");
  const body = parse(z.object({ termination_date: z.string().min(8, "تاريخ الإنهاء مطلوب"), termination_reason: z.string().trim().min(5, "اذكر سبب الإنهاء") }), request.body);
  const finance = await contractFinance(Number(before.contract_id));
  for (const invoice of finance.invoices.filter((i) => i.due_date > body.termination_date && i.amount_paid === "0.00")) await repo.update("invoices", invoice.invoice_id, { cancelled_at: now() });
  const after = await repo.update("lease_contracts", Number(before.contract_id), { contract_status: before.contract_status === "draft" ? "cancelled" : "terminated", ...body, updated_at: now() });
  await repo.update("properties", Number(before.property_id), { status: "vacant", updated_at: now() });
  await audit(actor, "terminate", "lease_contracts", before.contract_id, before, after, request.requestId);
  return { data: after };
}));
