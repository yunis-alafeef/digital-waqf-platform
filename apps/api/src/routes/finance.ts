import { Router } from "express";
import { z } from "zod";
import { repo } from "../data/index.js";
import { summarize } from "../domain/finance.js";
import { fromMinor, sumMinor, toMinor } from "../domain/money.js";
import { reference } from "../domain/reference.js";
import { handle, HttpError, parse, requirePermission, today } from "../http/core.js";
import { audit, notify } from "../services/audit.js";
import { balances, monthlySeries, totals } from "../services/finance.js";
import { indexBy, name, search } from "../services/lookup.js";

export const financeRouter = Router();
const now = () => new Date().toISOString();
const idempotency = new Map<string, unknown>();

async function invoiceContext() {
  const [contracts, properties, tenants, waqfs] = await Promise.all([indexBy("lease_contracts"), indexBy("properties"), indexBy("tenants"), indexBy("waqfs")]);
  return (contractId: unknown) => {
    const contract = contracts.get(String(contractId));
    const property = properties.get(String(contract?.property_id));
    return { contract_number: contract?.contract_number ?? null, property_name: property?.property_name ?? null, waqf_id: property?.waqf_id ?? null, waqf_name: name(waqfs, property?.waqf_id, "waqf_name"), tenant_id: contract?.tenant_id ?? null, tenant_name: name(tenants, contract?.tenant_id, "full_name"), tenant_phone: name(tenants, contract?.tenant_id, "phone") };
  };
}

financeRouter.get("/invoices", handle(async (request) => {
  requirePermission(request, "finance.record", "finance.reports");
  const ctx = await invoiceContext();
  let rows = (await balances()).map((b) => ({ ...b, ...ctx(b.contract_id) }));
  rows = search(rows as never, request.query.q, ["invoice_number", "contract_number", "tenant_name", "property_name"]) as typeof rows;
  if (request.query.status) rows = rows.filter((r) => r.status === request.query.status);
  if (request.query.contract_id) rows = rows.filter((r) => String(r.contract_id) === String(request.query.contract_id));
  if (request.query.upcoming !== "1") rows = rows.filter((r) => r.due_date <= today() || r.status !== "due");
  return { data: rows.sort((a, b) => b.due_date.localeCompare(a.due_date)) };
}));

/** المتأخرات مجمعة حسب المستأجر: المستحق حتى اليوم، المحصل، المتبقي، وأقدم تأخير. */
financeRouter.get("/finance/arrears", handle(async (request) => {
  requirePermission(request, "finance.record", "finance.reports");
  const ctx = await invoiceContext();
  const rows = (await balances()).filter((b) => b.due_date <= today()).map((b) => ({ ...b, ...ctx(b.contract_id) }));
  const byTenant = new Map<string, typeof rows>();
  for (const row of rows) byTenant.set(String(row.tenant_id), [...(byTenant.get(String(row.tenant_id)) ?? []), row]);
  const data = [...byTenant.values()].map((items) => {
    const s = summarize(items);
    return { tenant_id: items[0].tenant_id, tenant_name: items[0].tenant_name, tenant_phone: items[0].tenant_phone, contracts: [...new Set(items.map((i) => i.contract_number))], ...s, max_days_overdue: Math.max(0, ...items.map((i) => i.days_overdue)) };
  }).filter((r) => toMinor(r.remaining) > 0).sort((a, b) => toMinor(b.overdue) - toMinor(a.overdue));
  return { data, summary: summarize(rows) };
}));

financeRouter.get("/finance/summary", handle(async (request) => {
  requirePermission(request, "finance.record", "finance.reports");
  const from = String(request.query.from ?? `${new Date().getFullYear()}-01-01`);
  const to = String(request.query.to ?? today());
  const waqfId = request.query.waqf_id ? String(request.query.waqf_id) : null;
  const [transactions, waqfs] = await Promise.all([repo.list("financial_transactions"), repo.list("waqfs")]);
  const scoped = transactions.filter((t) => !t.voided_at && (!waqfId || String(t.waqf_id) === waqfId));
  const inRange = scoped.filter((t) => String(t.transaction_date) >= from && String(t.transaction_date) <= to);
  const ctx = await invoiceContext();
  const invoiceRows = (await balances()).map((b) => ({ ...b, ...ctx(b.contract_id) })).filter((b) => b.due_date <= today() && (!waqfId || String(b.waqf_id) === waqfId));
  const categories = new Map<string, number>();
  for (const t of inRange) categories.set(`${String(t.transaction_type)}:${String(t.category)}`, (categories.get(`${String(t.transaction_type)}:${String(t.category)}`) ?? 0) + toMinor(t.amount));
  return {
    data: {
      range: { from, to },
      totals: totals(inRange),
      collection: summarize(invoiceRows),
      monthly: monthlySeries(scoped),
      by_category: [...categories.entries()].map(([key, value]) => ({ type: key.split(":")[0], category: key.split(":")[1], amount: fromMinor(value) })).sort((a, b) => toMinor(b.amount) - toMinor(a.amount)),
      by_waqf: waqfs.map((w) => ({ waqf_id: w.waqf_id, waqf_name: w.waqf_name, ...totals(inRange.filter((t) => t.waqf_id === w.waqf_id)) })).filter((w) => w.revenue !== "0.00" || w.expense !== "0.00"),
    },
  };
}));

const transactionBody = z.object({
  transaction_type: z.enum(["revenue", "expense"], { message: "اختر نوع المعاملة" }),
  category: z.string().trim().min(2, "اختر التصنيف"),
  amount: z.coerce.number().positive("المبلغ يجب أن يكون أكبر من صفر"),
  transaction_date: z.string().min(8, "التاريخ مطلوب"),
  description: z.string().trim().min(3, "الوصف مطلوب").max(500),
  party_name: z.string().trim().max(160).optional().nullable(),
  waqf_id: z.coerce.number({ message: "اختر الوقف" }).int().positive("اختر الوقف"),
  property_id: z.coerce.number().int().positive().optional().nullable(),
  contract_id: z.coerce.number().int().positive().optional().nullable(),
});

financeRouter.get("/transactions", handle(async (request) => {
  requirePermission(request, "finance.record", "finance.reports");
  const [waqfs, properties, users] = await Promise.all([indexBy("waqfs"), indexBy("properties"), indexBy("users")]);
  let rows = search(await repo.list("financial_transactions"), request.query.q, ["description", "party_name", "category"]);
  if (request.query.type) rows = rows.filter((t) => t.transaction_type === request.query.type);
  if (request.query.waqf_id) rows = rows.filter((t) => String(t.waqf_id) === String(request.query.waqf_id));
  if (request.query.from) rows = rows.filter((t) => String(t.transaction_date) >= String(request.query.from));
  if (request.query.to) rows = rows.filter((t) => String(t.transaction_date) <= String(request.query.to));
  return { data: rows.sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)) || Number(b.transaction_id) - Number(a.transaction_id)).map((t) => ({ ...t, reference: reference("transaction", Number(t.transaction_id), new Date(String(t.transaction_date)).getFullYear()), waqf_name: name(waqfs, t.waqf_id, "waqf_name"), property_name: name(properties, t.property_id, "property_name"), recorded_by_name: name(users, t.recorded_by, "full_name") })) };
}));

financeRouter.post("/transactions", handle(async (request, response) => {
  const actor = requirePermission(request, "finance.record");
  const body = parse(transactionBody, request.body);
  const row = await repo.insert("financial_transactions", { ...body, amount: body.amount.toFixed(2), payment_id: null, recorded_by: actor.user_id, updated_at: now() });
  await audit(actor, "create", "financial_transactions", row.transaction_id, null, row, request.requestId);
  response.status(201);
  return { data: row };
}));

financeRouter.patch("/transactions/:id", handle(async (request) => {
  const actor = requirePermission(request, "finance.record");
  const before = await repo.get("financial_transactions", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "المعاملة غير موجودة");
  if (before.payment_id) throw new HttpError(409, "LINKED_TO_RECEIPT", "المعاملة مرتبطة بسند قبض ولا تعدل مباشرة؛ أصدر سندًا تصحيحيًا");
  const body = parse(transactionBody.partial().extend({ edit_reason: z.string().trim().min(3, "سبب التعديل مطلوب") }), request.body);
  const { edit_reason, ...patch } = body;
  const after = await repo.update("financial_transactions", Number(before.transaction_id), { ...patch, ...(patch.amount !== undefined ? { amount: patch.amount.toFixed(2) } : {}), updated_at: now() });
  await audit(actor, "update", "financial_transactions", before.transaction_id, before, { ...after, edit_reason }, request.requestId);
  return { data: after };
}));

financeRouter.get("/receipts", handle(async (request) => {
  requirePermission(request, "finance.record", "finance.reports");
  const [invoices, users] = await Promise.all([indexBy("invoices"), indexBy("users")]);
  const ctx = await invoiceContext();
  const rows = search(await repo.list("payments"), request.query.q, ["receipt_number", "payer_name"]);
  return { data: rows.sort((a, b) => String(b.payment_date).localeCompare(String(a.payment_date))).map((p) => ({ ...p, invoice_number: invoices.get(String(p.invoice_id))?.invoice_number ?? null, ...ctx(invoices.get(String(p.invoice_id))?.contract_id), collector_name: name(users, p.collected_by, "full_name") })) };
}));

financeRouter.get("/receipts/:id", handle(async (request) => {
  requirePermission(request, "finance.record", "finance.reports");
  const payment = await repo.get("payments", Number(request.params.id));
  if (!payment) throw new HttpError(404, "NOT_FOUND", "السند غير موجود");
  const invoice = await repo.get("invoices", Number(payment.invoice_id));
  const ctx = await invoiceContext();
  const users = await indexBy("users");
  const [balance] = await balances((i) => i.invoice_id === payment.invoice_id);
  return { data: { ...payment, invoice, balance, ...ctx(invoice?.contract_id), collector_name: name(users, payment.collected_by, "full_name") } };
}));

/** إصدار سند قبض: يتحقق من أن المبلغ لا يتجاوز المتبقي، يمنع التكرار بمفتاح idempotency، ويسجل إيرادًا مرتبطًا. */
financeRouter.post("/receipts", handle(async (request, response) => {
  const actor = requirePermission(request, "finance.record");
  const body = parse(z.object({ invoice_id: z.coerce.number({ message: "اختر الفاتورة" }).int().positive("اختر الفاتورة"), amount: z.coerce.number().positive("المبلغ مطلوب"), payment_method: z.enum(["cash", "bank_transfer", "cheque", "mobile_wallet"]), payer_name: z.string().trim().min(3, "اسم الدافع مطلوب"), notes: z.string().trim().max(500).optional().nullable(), idempotency_key: z.string().min(8).optional() }), request.body);
  const key = body.idempotency_key ?? request.header("idempotency-key");
  if (key && idempotency.has(key)) return idempotency.get(key);
  const [balance] = await balances((i) => Number(i.invoice_id) === body.invoice_id);
  if (!balance) throw new HttpError(404, "NOT_FOUND", "الفاتورة غير موجودة", { invoice_id: ["غير موجودة"] });
  if (toMinor(balance.remaining) === 0) throw new HttpError(409, "INVOICE_SETTLED", "هذه الفاتورة مسددة بالكامل", { invoice_id: ["مسددة"] });
  const amount = toMinor(body.amount.toFixed(2));
  if (amount > toMinor(balance.remaining)) throw new HttpError(400, "AMOUNT_EXCEEDS_BALANCE", `المبلغ أكبر من المتبقي على الفاتورة (${balance.remaining} ر.ي)`, { amount: ["أكبر من المتبقي"] });
  const created = await repo.insert("payments", { invoice_id: body.invoice_id, collected_by: actor.user_id, amount_paid: fromMinor(amount), payment_date: now(), payment_method: body.payment_method, payer_name: body.payer_name, notes: body.notes ?? null, receipt_number: `TMP-${Date.now()}` });
  const payment = await repo.update("payments", Number(created.payment_id), { receipt_number: reference("receipt", Number(created.payment_id)) });
  const ctx = (await invoiceContext())(balance.contract_id);
  const contract = await repo.get("lease_contracts", balance.contract_id);
  await repo.insert("financial_transactions", { transaction_type: "revenue", category: "rent", amount: fromMinor(amount), transaction_date: today(), description: `تحصيل إيجار - ${String(ctx.property_name)} (${String(balance.invoice_number)})`, party_name: body.payer_name, waqf_id: ctx.waqf_id, property_id: contract?.property_id ?? null, contract_id: balance.contract_id, payment_id: payment.payment_id, recorded_by: actor.user_id, updated_at: now() });
  await audit(actor, "issue_receipt", "payments", payment.payment_id, null, payment, request.requestId);
  const tenant = contract ? await repo.get("tenants", Number(contract.tenant_id)) : null;
  await notify(tenant?.user_id as string | null, "تم استلام دفعتك", `سند قبض ${String(payment.receipt_number)} بمبلغ ${fromMinor(amount)} ر.ي`, "/portal/me");
  const result = { data: payment, remaining_after: fromMinor(toMinor(balance.remaining) - amount) };
  if (key) idempotency.set(key, result);
  response.status(201);
  return result;
}));

financeRouter.get("/finance/totals", handle(async (request) => {
  requirePermission(request, "finance.record", "finance.reports");
  const payments = await repo.list("payments");
  return { receipts: payments.length, collected: fromMinor(sumMinor(payments.map((p) => toMinor(p.amount_paid)))) };
}));
