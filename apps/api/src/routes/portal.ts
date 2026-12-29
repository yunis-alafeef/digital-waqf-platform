import { Router } from "express";
import { z } from "zod";
import { repo } from "../data/index.js";
import { summarize } from "../domain/finance.js";
import { fromMinor, sumMinor, toMinor } from "../domain/money.js";
import { handle, HttpError, maskTail, parse, rateLimit, requireAuth, today } from "../http/core.js";
import { balances, contractFinance } from "../services/finance.js";
import { indexBy, name } from "../services/lookup.js";
import { createRequest, requestBody, statusLabels } from "./requests.js";

/** البوابة العامة وبوابة المستأجر/المستفيد: تعرض فقط ما يخص صاحب الاستعلام، وبدون بيانات حساسة. */
export const portalRouter = Router();
const normalizePhone = (phone: string) => phone.replace(/\D/g, "").replace(/^967/, "");

async function tenantStatement(tenantId: number) {
  const [contracts, properties, waqfs, payments] = await Promise.all([repo.list("lease_contracts", { tenant_id: tenantId }), indexBy("properties"), indexBy("waqfs"), repo.list("payments")]);
  const items = await Promise.all(contracts.filter((c) => c.contract_status !== "cancelled").map(async (c) => {
    const finance = await contractFinance(Number(c.contract_id));
    const property = properties.get(String(c.property_id));
    const ids = new Set(finance.invoices.map((i) => i.invoice_id));
    const next = finance.invoices.find((i) => i.status !== "paid" && toMinor(i.remaining) > 0);
    return {
      contract_id: c.contract_id, contract_number: c.contract_number, contract_status: c.contract_status, start_date: c.start_date, end_date: c.end_date, annual_rent: c.annual_rent, payment_frequency: c.payment_frequency,
      property_name: property?.property_name ?? null, property_type: property?.property_type ?? null, location: [property?.district, property?.village].filter(Boolean).join(" — "), waqf_name: name(waqfs, property?.waqf_id, "waqf_name"),
      days_left: Math.ceil((new Date(String(c.end_date)).getTime() - new Date(today()).getTime()) / 86_400_000),
      summary: finance.summary, next_due: next ?? null,
      invoices: finance.invoices.map((i) => ({ invoice_number: i.invoice_number, due_date: i.due_date, amount_due: i.amount_due, amount_paid: i.amount_paid, remaining: i.remaining, status: i.status, days_overdue: i.days_overdue })),
      receipts: payments.filter((p) => ids.has(Number(p.invoice_id))).sort((a, b) => String(b.payment_date).localeCompare(String(a.payment_date))).map((p) => ({ receipt_number: p.receipt_number, payment_date: p.payment_date, amount_paid: p.amount_paid, payment_method: p.payment_method })),
    };
  }));
  const active = items.filter((i) => i.contract_status === "active" || i.contract_status === "expired" || i.contract_status === "terminated");
  const all = (await balances((i) => contracts.some((c) => c.contract_id === i.contract_id))).filter((b) => b.due_date <= today());
  const upcoming = (await balances((i) => contracts.some((c) => c.contract_id === i.contract_id)));
  return { contracts: items, totals: { ...summarize(all), remaining_full_term: fromMinor(sumMinor(upcoming.map((b) => toMinor(b.remaining)))), contracts_active: active.filter((i) => i.contract_status === "active").length } };
}

async function beneficiaryStatement(beneficiaryId: number) {
  const [entitlements, waqfs, conditions, disbursements] = await Promise.all([repo.list("waqf_beneficiaries", { beneficiary_id: beneficiaryId }), indexBy("waqfs"), indexBy("waqif_conditions"), repo.list("disbursements")]);
  const mine = disbursements.filter((d) => entitlements.some((e) => e.entitlement_id === d.entitlement_id));
  return {
    entitlements: entitlements.map((e) => ({ waqf_name: name(waqfs, e.waqf_id, "waqf_name"), channel: conditions.get(String(e.condition_id))?.channel ?? null, condition_title: name(conditions, e.condition_id, "condition_title"), share_percentage: e.share_percentage })),
    disbursements: mine.sort((a, b) => Number(b.disbursement_id) - Number(a.disbursement_id)).map((d) => ({ amount: d.amount, status: d.status, disbursement_date: d.disbursement_date, waqf_name: name(waqfs, entitlements.find((e) => e.entitlement_id === d.entitlement_id)?.waqf_id, "waqf_name") })),
    totals: { received: fromMinor(sumMinor(mine.filter((d) => d.status === "paid").map((d) => toMinor(d.amount)))), pending: fromMinor(sumMinor(mine.filter((d) => d.status !== "paid").map((d) => toMinor(d.amount)))) },
  };
}

/** الاستعلام العام: رقم العقد أو رقم الهوية + رقم الهاتف المسجل. لا يكشف وجود السجل عند عدم التطابق. */
portalRouter.post("/portal/inquiry", rateLimit("inquiry", 12, 60_000), handle(async (request) => {
  const body = parse(z.object({ identifier: z.string().trim().min(4, "أدخل رقم العقد أو رقم الهوية"), phone: z.string().trim().min(7, "أدخل رقم الهاتف المسجل") }), request.body);
  const phone = normalizePhone(body.phone);
  const tenants = await repo.list("tenants");
  const contracts = await repo.list("lease_contracts");
  const byContract = contracts.find((c) => String(c.contract_number).toUpperCase() === body.identifier.toUpperCase());
  const tenant = byContract ? tenants.find((t) => t.tenant_id === byContract.tenant_id) : tenants.find((t) => t.national_id_or_cr === body.identifier);
  if (tenant && normalizePhone(String(tenant.phone)) === phone) {
    return { kind: "tenant", holder: { name: tenant.full_name, id_masked: maskTail(tenant.national_id_or_cr) }, ...(await tenantStatement(Number(tenant.tenant_id))) };
  }
  const beneficiaries = await repo.list("beneficiaries");
  const beneficiary = beneficiaries.find((b) => b.national_id === body.identifier && normalizePhone(String(b.phone ?? "")) === phone);
  if (beneficiary) return { kind: "beneficiary", holder: { name: beneficiary.full_name, id_masked: maskTail(beneficiary.national_id) }, ...(await beneficiaryStatement(Number(beneficiary.beneficiary_id))) };
  throw new HttpError(404, "NO_MATCH", "لم نجد بيانات مطابقة. تأكد من الرقم ومن رقم الهاتف المسجل لدى الإدارة");
}));

portalRouter.get("/portal/me", handle(async (request) => {
  const actor = requireAuth(request);
  const [tenant] = await repo.list("tenants", { user_id: actor.user_id });
  const [beneficiary] = await repo.list("beneficiaries", { user_id: actor.user_id });
  const requests = (await repo.list("service_requests", { requester_user_id: actor.user_id })).sort((a, b) => String(b.submitted_at).localeCompare(String(a.submitted_at)));
  return {
    user: { full_name: actor.full_name, phone: actor.phone, role: actor.role },
    tenant: tenant ? await tenantStatement(Number(tenant.tenant_id)) : null,
    beneficiary: beneficiary ? await beneficiaryStatement(Number(beneficiary.beneficiary_id)) : null,
    requests: requests.map((r) => ({ request_id: r.request_id, reference_number: r.reference_number, subject: r.subject, request_type: r.request_type, request_status: r.request_status, status_label: statusLabels[String(r.request_status)], submitted_at: r.submitted_at })),
  };
}));

portalRouter.post("/portal/requests", rateLimit("public-request", 6, 60_000), handle(async (request, response) => {
  const body = parse(requestBody, request.body);
  const row = await createRequest(body, request.actor?.user_id ?? null);
  response.status(201);
  return { reference_number: row.reference_number, status: row.request_status, submitted_at: row.submitted_at };
}));

/** تتبع الطلب برقم المرجع + الهاتف، ويعرض الملاحظات العامة فقط. */
portalRouter.post("/portal/track", rateLimit("track", 15, 60_000), handle(async (request) => {
  const body = parse(z.object({ reference_number: z.string().trim().min(4, "أدخل رقم الطلب"), phone: z.string().trim().min(7, "أدخل رقم الهاتف") }), request.body);
  const [row] = await repo.list("service_requests", { reference_number: body.reference_number.toUpperCase() });
  if (!row || normalizePhone(String(row.requester_phone)) !== normalizePhone(body.phone)) throw new HttpError(404, "NO_MATCH", "لا يوجد طلب بهذا الرقم مرتبط بهذا الهاتف");
  const notes = (await repo.list("request_notes", { request_id: row.request_id })).filter((n) => n.is_public);
  return { reference_number: row.reference_number, subject: row.subject, request_type: row.request_type, request_status: row.request_status, status_label: statusLabels[String(row.request_status)], submitted_at: row.submitted_at, updated_at: row.updated_at, timeline: notes.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))).map((n) => ({ note: n.note, status_to: n.status_to, created_at: n.created_at })) };
}));

portalRouter.get("/portal/stats", handle(async () => {
  const [waqfs, properties, requests] = await Promise.all([repo.list("waqfs"), repo.list("properties"), repo.list("service_requests")]);
  return { waqfs: waqfs.filter((w) => w.status === "active").length, properties: properties.filter((p) => !p.archived_at).length, districts: new Set(properties.map((p) => p.district).filter(Boolean)).size, requests_completed: requests.filter((r) => r.request_status === "completed").length };
}));

/** قائمة الأصول المتاحة للتأجير للعامة (بدون بيانات مالية أو شخصية). */
portalRouter.get("/portal/available", handle(async () => {
  const [properties, waqfs] = await Promise.all([repo.list("properties", { status: "vacant" }), indexBy("waqfs")]);
  return { data: properties.filter((p) => !p.archived_at).map((p) => ({ property_id: p.property_id, property_name: p.property_name, property_type: p.property_type, district: p.district, village: p.village, area_sqm: p.area_sqm, waqf_name: name(waqfs, p.waqf_id, "waqf_name") })) };
}));
