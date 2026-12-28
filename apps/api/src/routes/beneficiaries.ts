import { Router } from "express";
import { z } from "zod";
import { repo } from "../data/index.js";
import { computeDistribution } from "../domain/distribution.js";
import { fromMinor, sumMinor, toMinor } from "../domain/money.js";
import { reference } from "../domain/reference.js";
import { handle, HttpError, maskTail, parse, requirePermission, today } from "../http/core.js";
import { audit, notify } from "../services/audit.js";
import { totals } from "../services/finance.js";
import { indexBy, name, search } from "../services/lookup.js";

export const beneficiariesRouter = Router();
const money = z.coerce.number().nonnegative("المبلغ لا يكون سالبًا");

const conditionBody = z.object({
  waqf_id: z.coerce.number({ message: "اختر الوقف" }).int().positive("اختر الوقف"),
  condition_title: z.string().trim().min(2, "عنوان الشرط مطلوب").max(160),
  condition_text: z.string().trim().min(5, "انقل نص الشرط حرفيًا كما في الوثيقة"),
  channel: z.string().trim().min(2, "حدد المصرف أو الجهة").max(120),
  priority_order: z.coerce.number().int().min(1, "الأولوية تبدأ من 1"),
  share_percentage: z.coerce.number().min(0).max(100, "النسبة لا تتجاوز 100").optional().nullable(),
  fixed_amount: money.optional().nullable(),
  reference_document_id: z.string().uuid().optional().nullable().or(z.literal("")),
}).refine((v) => (v.share_percentage ?? 0) > 0 || (v.fixed_amount ?? 0) > 0, { message: "حدد نسبة أو مقدارًا ثابتًا للمصرف", path: ["share_percentage"] });

async function checkPercentages(waqfId: number, excludeId: number | null, incoming: number) {
  const others = (await repo.list("waqif_conditions", { waqf_id: waqfId })).filter((c) => c.condition_id !== excludeId && !c.fixed_amount);
  const total = sumMinor(others.map((c) => toMinor(c.share_percentage))) + toMinor(incoming);
  if (total > 10_000) throw new HttpError(400, "PERCENT_OVERFLOW", `مجموع نسب مصارف هذا الوقف سيصبح ${fromMinor(total)}٪ ويتجاوز 100٪`, { share_percentage: ["المجموع يتجاوز 100٪"] });
}

beneficiariesRouter.get("/conditions", handle(async (request) => {
  requirePermission(request, "waqfs.view", "beneficiaries.manage");
  const [waqfs, documents, entitlements] = await Promise.all([indexBy("waqfs"), indexBy("documents"), repo.list("waqf_beneficiaries")]);
  let rows = search(await repo.list("waqif_conditions"), request.query.q, ["condition_title", "condition_text", "channel"]);
  if (request.query.waqf_id) rows = rows.filter((c) => String(c.waqf_id) === String(request.query.waqf_id));
  return { data: rows.sort((a, b) => Number(a.waqf_id) - Number(b.waqf_id) || Number(a.priority_order) - Number(b.priority_order)).map((c) => ({ ...c, waqf_name: name(waqfs, c.waqf_id, "waqf_name"), document_title: name(documents, c.reference_document_id, "title"), beneficiaries_count: entitlements.filter((e) => e.condition_id === c.condition_id).length })) };
}));

beneficiariesRouter.post("/conditions", handle(async (request, response) => {
  const actor = requirePermission(request, "beneficiaries.manage");
  const body = parse(conditionBody, request.body);
  if (!body.fixed_amount) await checkPercentages(body.waqf_id, null, body.share_percentage ?? 0);
  const row = await repo.insert("waqif_conditions", { ...body, share_percentage: body.fixed_amount ? null : body.share_percentage?.toFixed(2), fixed_amount: body.fixed_amount ? body.fixed_amount.toFixed(2) : null, reference_document_id: body.reference_document_id || null });
  await audit(actor, "create", "waqif_conditions", row.condition_id, null, row, request.requestId);
  response.status(201);
  return { data: row };
}));

beneficiariesRouter.patch("/conditions/:id", handle(async (request) => {
  const actor = requirePermission(request, "beneficiaries.manage");
  const before = await repo.get("waqif_conditions", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الشرط غير موجود");
  const body = parse(conditionBody, { ...before, ...request.body });
  if (!body.fixed_amount) await checkPercentages(body.waqf_id, Number(before.condition_id), body.share_percentage ?? 0);
  const after = await repo.update("waqif_conditions", Number(before.condition_id), { ...body, share_percentage: body.fixed_amount ? null : body.share_percentage?.toFixed(2), fixed_amount: body.fixed_amount ? body.fixed_amount.toFixed(2) : null, reference_document_id: body.reference_document_id || null });
  await audit(actor, "update", "waqif_conditions", before.condition_id, before, after, request.requestId);
  return { data: after };
}));

const beneficiaryBody = z.object({
  full_name: z.string().trim().min(3, "الاسم مطلوب").max(160),
  category: z.string().trim().min(2, "حدد صفة المستفيد").max(60),
  national_id: z.string().trim().max(20).optional().nullable(),
  phone: z.string().trim().max(20).optional().nullable(),
  bank_iban: z.string().trim().max(34).regex(/^([A-Z]{2}\d{2}[A-Z0-9]{8,30})?$/, "صيغة IBAN غير صحيحة").optional().nullable(),
  is_active: z.boolean().optional(),
  waqf_id: z.coerce.number().int().positive().optional(),
  condition_id: z.coerce.number().int().positive().optional().nullable(),
  share_percentage: z.coerce.number().gt(0).max(100).optional(),
});

beneficiariesRouter.get("/beneficiaries", handle(async (request) => {
  const actor = requirePermission(request, "waqfs.view", "beneficiaries.manage");
  const canSee = actor.permissions.includes("beneficiaries.manage");
  const [entitlements, waqfs, disbursements] = await Promise.all([repo.list("waqf_beneficiaries"), indexBy("waqfs"), repo.list("disbursements")]);
  let rows = search(await repo.list("beneficiaries"), request.query.q, ["full_name", "category", "phone"]);
  if (request.query.waqf_id) rows = rows.filter((b) => entitlements.some((e) => e.beneficiary_id === b.beneficiary_id && String(e.waqf_id) === String(request.query.waqf_id)));
  return {
    data: rows.map((b) => {
      const mine = entitlements.filter((e) => e.beneficiary_id === b.beneficiary_id);
      const paid = disbursements.filter((d) => mine.some((e) => e.entitlement_id === d.entitlement_id) && d.status === "paid");
      return { ...b, national_id: canSee ? b.national_id : maskTail(b.national_id), bank_iban: canSee ? b.bank_iban : maskTail(b.bank_iban), waqfs: [...new Set(mine.map((e) => name(waqfs, e.waqf_id, "waqf_name")))], entitlements_count: mine.length, total_received: fromMinor(sumMinor(paid.map((d) => toMinor(d.amount)))) };
    }),
  };
}));

beneficiariesRouter.post("/beneficiaries", handle(async (request, response) => {
  const actor = requirePermission(request, "beneficiaries.manage");
  const { waqf_id, condition_id, share_percentage, ...body } = parse(beneficiaryBody, request.body);
  if (body.national_id && (await repo.list("beneficiaries", { national_id: body.national_id })).length) throw new HttpError(409, "DUPLICATE", "يوجد مستفيد مسجل بنفس رقم الهوية", { national_id: ["مسجل مسبقًا"] });
  const row = await repo.insert("beneficiaries", { ...body, bank_iban: body.bank_iban || null, is_active: body.is_active ?? true, user_id: null });
  await audit(actor, "create", "beneficiaries", row.beneficiary_id, null, row, request.requestId);
  if (waqf_id && share_percentage) {
    const link = await repo.insert("waqf_beneficiaries", { waqf_id, beneficiary_id: row.beneficiary_id, condition_id: condition_id ?? null, share_percentage: share_percentage.toFixed(2) });
    await audit(actor, "create", "waqf_beneficiaries", link.entitlement_id, null, link, request.requestId);
  }
  response.status(201);
  return { data: row };
}));

beneficiariesRouter.patch("/beneficiaries/:id", handle(async (request) => {
  const actor = requirePermission(request, "beneficiaries.manage");
  const { waqf_id: _w, condition_id: _c, share_percentage: _s, ...body } = parse(beneficiaryBody.partial(), request.body);
  const before = await repo.get("beneficiaries", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "المستفيد غير موجود");
  const after = await repo.update("beneficiaries", Number(before.beneficiary_id), body);
  await audit(actor, "update", "beneficiaries", before.beneficiary_id, before, after, request.requestId);
  return { data: after };
}));

beneficiariesRouter.get("/entitlements", handle(async (request) => {
  requirePermission(request, "waqfs.view", "beneficiaries.manage");
  const [waqfs, beneficiaries, conditions] = await Promise.all([indexBy("waqfs"), indexBy("beneficiaries"), indexBy("waqif_conditions")]);
  let rows = await repo.list("waqf_beneficiaries");
  if (request.query.waqf_id) rows = rows.filter((e) => String(e.waqf_id) === String(request.query.waqf_id));
  return { data: rows.map((e) => ({ ...e, waqf_name: name(waqfs, e.waqf_id, "waqf_name"), beneficiary_name: name(beneficiaries, e.beneficiary_id, "full_name"), condition_title: name(conditions, e.condition_id, "condition_title") })) };
}));

beneficiariesRouter.post("/entitlements", handle(async (request, response) => {
  const actor = requirePermission(request, "beneficiaries.manage");
  const body = parse(z.object({ waqf_id: z.coerce.number().int().positive("اختر الوقف"), beneficiary_id: z.coerce.number().int().positive("اختر المستفيد"), condition_id: z.coerce.number().int().positive("اختر الشرط/المصرف"), share_percentage: z.coerce.number().gt(0, "النسبة مطلوبة").max(100) }), request.body);
  const same = (await repo.list("waqf_beneficiaries", { condition_id: body.condition_id }));
  if (same.some((e) => e.beneficiary_id === body.beneficiary_id)) throw new HttpError(409, "DUPLICATE", "المستفيد مرتبط بهذا المصرف مسبقًا");
  const total = sumMinor(same.map((e) => toMinor(e.share_percentage))) + toMinor(body.share_percentage);
  if (total > 10_000) throw new HttpError(400, "PERCENT_OVERFLOW", `مجموع نسب مستفيدي هذا المصرف سيصبح ${fromMinor(total)}٪`, { share_percentage: ["المجموع يتجاوز 100٪"] });
  const row = await repo.insert("waqf_beneficiaries", { ...body, share_percentage: body.share_percentage.toFixed(2) });
  await audit(actor, "create", "waqf_beneficiaries", row.entitlement_id, null, row, request.requestId);
  response.status(201);
  return { data: row };
}));

async function preview(waqfId: number, periodStart: string, periodEnd: string, override?: number | null) {
  const [conditions, entitlements, beneficiaries, transactions] = await Promise.all([repo.list("waqif_conditions", { waqf_id: waqfId }), repo.list("waqf_beneficiaries", { waqf_id: waqfId }), indexBy("beneficiaries"), repo.list("financial_transactions", { waqf_id: waqfId })]);
  const inPeriod = transactions.filter((t) => String(t.transaction_date) >= periodStart && String(t.transaction_date) <= periodEnd);
  const period = totals(inPeriod);
  const available = override ?? Math.max(0, Number(period.net));
  const result = computeDistribution(available.toFixed(2), conditions as never, entitlements.map((e) => ({ ...e, beneficiary_name: name(beneficiaries, e.beneficiary_id, "full_name") ?? "" })) as never);
  return { period, ...result };
}

const runBody = z.object({ waqf_id: z.coerce.number().int().positive("اختر الوقف"), period_start: z.string().min(8, "بداية الفترة مطلوبة"), period_end: z.string().min(8, "نهاية الفترة مطلوبة"), available_amount: z.coerce.number().nonnegative().optional().nullable() }).refine((v) => v.period_start <= v.period_end, { message: "بداية الفترة بعد نهايتها", path: ["period_end"] });

beneficiariesRouter.post("/distribution/preview", handle(async (request) => {
  requirePermission(request, "distribution.compute");
  const body = parse(runBody, request.body);
  return { data: await preview(body.waqf_id, body.period_start, body.period_end, body.available_amount) };
}));

beneficiariesRouter.post("/distribution/runs", handle(async (request, response) => {
  const actor = requirePermission(request, "distribution.compute");
  const body = parse(runBody, request.body);
  const result = await preview(body.waqf_id, body.period_start, body.period_end, body.available_amount);
  if (result.lines.length === 0) throw new HttpError(400, "NOTHING_TO_DISTRIBUTE", "لا توجد مبالغ أو مستفيدون للتوزيع في هذه الفترة");
  const created = await repo.insert("distribution_runs", { waqf_id: body.waqf_id, period_start: body.period_start, period_end: body.period_end, available_amount: result.available, allocated_amount: result.allocated, status: "draft", computed_by: actor.user_id, approved_by: null, approved_at: null, warnings: result.warnings, lines: result.lines, run_number: "" });
  const row = await repo.update("distribution_runs", Number(created.run_id), { run_number: reference("run", Number(created.run_id)) });
  await audit(actor, "compute", "distribution_runs", row.run_id, null, row, request.requestId);
  response.status(201);
  return { data: row };
}));

beneficiariesRouter.get("/distribution/runs", handle(async (request) => {
  requirePermission(request, "distribution.compute", "distribution.approve", "finance.reports");
  const [waqfs, users] = await Promise.all([indexBy("waqfs"), indexBy("users")]);
  const runs = await repo.list("distribution_runs");
  return { data: runs.sort((a, b) => Number(b.run_id) - Number(a.run_id)).map((r) => ({ ...r, waqf_name: name(waqfs, r.waqf_id, "waqf_name"), computed_by_name: name(users, r.computed_by, "full_name"), approved_by_name: name(users, r.approved_by, "full_name") })) };
}));

beneficiariesRouter.get("/distribution/runs/:id", handle(async (request) => {
  requirePermission(request, "distribution.compute", "distribution.approve", "finance.reports");
  const run = await repo.get("distribution_runs", Number(request.params.id));
  if (!run) throw new HttpError(404, "NOT_FOUND", "الكشف غير موجود");
  const [waqfs, beneficiaries, entitlements, disbursements] = await Promise.all([indexBy("waqfs"), indexBy("beneficiaries"), indexBy("waqf_beneficiaries"), repo.list("disbursements", { run_id: run.run_id })]);
  let lines = (run.lines as Record<string, unknown>[] | undefined) ?? [];
  if (!lines.length) lines = disbursements.map((d) => { const e = entitlements.get(String(d.entitlement_id)); return { entitlement_id: d.entitlement_id, beneficiary_id: e?.beneficiary_id, beneficiary_name: name(beneficiaries, e?.beneficiary_id, "full_name"), condition_title: "", amount: d.amount }; });
  return { data: { ...run, waqf_name: name(waqfs, run.waqf_id, "waqf_name"), lines: lines.map((l) => ({ ...l, iban: maskTail(beneficiaries.get(String(l.beneficiary_id))?.bank_iban), disbursement: disbursements.find((d) => d.entitlement_id === l.entitlement_id) ?? null })) } };
}));

/** الاعتماد منفصل عن الاحتساب: لا يعتمد من قام بالاحتساب، ويُنشئ أوامر صرف معلقة. */
beneficiariesRouter.post("/distribution/runs/:id/approve", handle(async (request) => {
  const actor = requirePermission(request, "distribution.approve");
  const run = await repo.get("distribution_runs", Number(request.params.id));
  if (!run) throw new HttpError(404, "NOT_FOUND", "الكشف غير موجود");
  if (run.status !== "draft") throw new HttpError(409, "ALREADY_APPROVED", "الكشف معتمد مسبقًا");
  if (run.computed_by === actor.user_id) throw new HttpError(403, "SEPARATION_OF_DUTIES", "لا يمكن اعتماد كشف قمت باحتسابه بنفسك");
  const lines = (run.lines as { entitlement_id: number; amount: string }[]) ?? [];
  for (const line of lines.filter((l) => toMinor(l.amount) > 0)) await repo.insert("disbursements", { run_id: run.run_id, entitlement_id: line.entitlement_id, amount: line.amount, status: "pending", approved_by: actor.user_id, disbursement_date: null });
  const after = await repo.update("distribution_runs", Number(run.run_id), { status: "approved", approved_by: actor.user_id, approved_at: new Date().toISOString() });
  await audit(actor, "approve", "distribution_runs", run.run_id, run, after, request.requestId);
  return { data: after };
}));

beneficiariesRouter.get("/disbursements", handle(async (request) => {
  requirePermission(request, "distribution.compute", "distribution.approve", "finance.reports");
  const [entitlements, beneficiaries, waqfs, runs] = await Promise.all([indexBy("waqf_beneficiaries"), indexBy("beneficiaries"), indexBy("waqfs"), indexBy("distribution_runs")]);
  const rows = await repo.list("disbursements");
  return { data: rows.sort((a, b) => Number(b.disbursement_id) - Number(a.disbursement_id)).map((d) => { const e = entitlements.get(String(d.entitlement_id)); return { ...d, beneficiary_name: name(beneficiaries, e?.beneficiary_id, "full_name"), waqf_name: name(waqfs, e?.waqf_id, "waqf_name"), run_number: name(runs, d.run_id, "run_number") }; }) };
}));

beneficiariesRouter.post("/disbursements/:id/pay", handle(async (request) => {
  const actor = requirePermission(request, "distribution.approve", "finance.record");
  const before = await repo.get("disbursements", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "أمر الصرف غير موجود");
  if (before.status === "paid") throw new HttpError(409, "ALREADY_PAID", "تم صرف هذا المبلغ مسبقًا");
  const entitlement = await repo.get("waqf_beneficiaries", Number(before.entitlement_id));
  const beneficiary = entitlement ? await repo.get("beneficiaries", Number(entitlement.beneficiary_id)) : null;
  const after = await repo.update("disbursements", Number(before.disbursement_id), { status: "paid", disbursement_date: today(), paid_by: actor.user_id });
  await repo.insert("financial_transactions", { transaction_type: "expense", category: "disbursement", amount: before.amount, transaction_date: today(), description: `صرف استحقاق - ${String(beneficiary?.full_name ?? "")}`, party_name: beneficiary?.full_name ?? null, waqf_id: entitlement?.waqf_id ?? null, property_id: null, contract_id: null, payment_id: null, recorded_by: actor.user_id, updated_at: new Date().toISOString() });
  await audit(actor, "disburse", "disbursements", before.disbursement_id, before, after, request.requestId);
  await notify(beneficiary?.user_id as string | null, "تم صرف استحقاقك", `صرف مبلغ ${String(before.amount)} ر.ي من ${String(entitlement?.waqf_id ? "الوقف" : "")}`, "/portal/me");
  return { data: after };
}));
