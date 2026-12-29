import { Router } from "express";
import { repo } from "../data/index.js";
import { expiringSoon } from "../domain/contracts.js";
import { summarize } from "../domain/finance.js";
import { fromMinor, sumMinor, toMinor } from "../domain/money.js";
import { env } from "../env.js";
import { handle, HttpError, requireAuth, requirePermission, today } from "../http/core.js";
import { verifyChain } from "../services/audit.js";
import { balances, monthlySeries, totals } from "../services/finance.js";
import { indexBy, name, search } from "../services/lookup.js";

export const systemRouter = Router();

systemRouter.get("/health", handle(async () => {
  const startedAt = Date.now();
  try {
    await repo.list("waqfs");
    return { status: "ok", service: "waqf-api", data_source: repo.kind, database: "connected", latencyMs: Date.now() - startedAt, timestamp: new Date().toISOString() };
  } catch {
    return { status: "degraded", service: "waqf-api", data_source: repo.kind, database: "unavailable", latencyMs: Date.now() - startedAt, timestamp: new Date().toISOString() };
  }
}));

systemRouter.get("/meta", handle(async () => ({ data_source: env.DATA_SOURCE, demo: env.DATA_SOURCE === "memory" })));

systemRouter.get("/dashboard", handle(async (request) => {
  requirePermission(request, "waqfs.view");
  const [waqfs, properties, parcels, contracts, transactions, requests, encroachments, documents, logs, users, beneficiaries] = await Promise.all([repo.list("waqfs"), repo.list("properties"), repo.list("gis_parcels"), repo.list("lease_contracts"), repo.list("financial_transactions"), repo.list("service_requests"), repo.list("encroachments"), repo.list("documents"), repo.list("audit_logs"), indexBy("users"), repo.list("beneficiaries")]);
  const liveProps = properties.filter((p) => !p.archived_at);
  const invoiceRows = (await balances()).filter((b) => b.due_date <= today());
  const year = String(new Date().getFullYear());
  const yearTx = transactions.filter((t) => String(t.transaction_date).startsWith(year));
  const lastYearTx = transactions.filter((t) => String(t.transaction_date).startsWith(String(Number(year) - 1)));
  const tenants = await indexBy("tenants");
  const propIndex = new Map(properties.map((p) => [String(p.property_id), p]));
  return {
    kpis: {
      waqfs: waqfs.length,
      active_waqfs: waqfs.filter((w) => w.status === "active").length,
      properties: liveProps.length,
      surveyed: liveProps.filter((p) => parcels.some((x) => x.property_id === p.property_id && x.boundary_geojson)).length,
      leased: liveProps.filter((p) => p.status === "leased").length,
      vacant: liveProps.filter((p) => p.status === "vacant").length,
      maintenance: liveProps.filter((p) => p.status === "maintenance").length,
      active_contracts: contracts.filter((c) => c.contract_status === "active").length,
      documents: documents.filter((d) => !d.archived_at).length,
      beneficiaries: beneficiaries.length,
      open_requests: requests.filter((r) => ["new", "in_review"].includes(String(r.request_status))).length,
      open_encroachments: encroachments.filter((e) => e.status !== "resolved").length,
      portfolio_value: fromMinor(sumMinor(liveProps.map((p) => toMinor(p.estimated_value)))),
    },
    finance: { year: totals(yearTx), last_year: totals(lastYearTx), collection: summarize(invoiceRows), monthly: monthlySeries(transactions) },
    requests_by_status: ["new", "in_review", "accepted", "rejected", "completed"].map((s) => ({ status: s, count: requests.filter((r) => r.request_status === s).length })),
    property_types: ["agricultural", "plot", "built", "shop", "investment"].map((t) => ({ type: t, count: liveProps.filter((p) => p.property_type === t).length })),
    expiring: expiringSoon(contracts as never, today(), 60).slice(0, 5).map((c) => ({ ...c, property_name: propIndex.get(String(c.property_id))?.property_name, tenant_name: name(tenants, (c as unknown as Record<string, unknown>).tenant_id, "full_name") })),
    top_arrears: invoiceRows.filter((b) => b.status === "overdue").sort((a, b) => toMinor(b.remaining) - toMinor(a.remaining)).slice(0, 5).map((b) => { const c = contracts.find((x) => x.contract_id === b.contract_id); return { ...b, contract_number: c?.contract_number, tenant_name: name(tenants, c?.tenant_id, "full_name"), property_name: propIndex.get(String(c?.property_id))?.property_name }; }),
    activity: logs.sort((a, b) => Number(b.log_id) - Number(a.log_id)).slice(0, 8).map((l) => ({ ...l, actor_name: name(users, l.user_id, "full_name") ?? "النظام" })),
    recent_requests: requests.sort((a, b) => String(b.submitted_at).localeCompare(String(a.submitted_at))).slice(0, 4),
  };
}));

systemRouter.get("/notifications", handle(async (request) => {
  const actor = requireAuth(request);
  const rows = await repo.list("notifications", { user_id: actor.user_id });
  return { data: rows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 50), unread: rows.filter((n) => !n.is_read).length };
}));

systemRouter.post("/notifications/read-all", handle(async (request) => {
  const actor = requireAuth(request);
  const rows = await repo.list("notifications", { user_id: actor.user_id });
  await Promise.all(rows.filter((n) => !n.is_read).map((n) => repo.update("notifications", Number(n.notification_id), { is_read: true })));
  return { ok: true };
}));

systemRouter.post("/notifications/:id/read", handle(async (request) => {
  const actor = requireAuth(request);
  const row = await repo.get("notifications", Number(request.params.id));
  if (!row || row.user_id !== actor.user_id) throw new HttpError(404, "NOT_FOUND", "الإشعار غير موجود");
  return { data: await repo.update("notifications", Number(row.notification_id), { is_read: true }) };
}));

systemRouter.get("/audit", handle(async (request) => {
  requirePermission(request, "audit.view");
  const users = await indexBy("users");
  let rows = (await repo.list("audit_logs")).map((l): Record<string, unknown> => ({ ...l, actor_name: name(users, l.user_id, "full_name") ?? "النظام" }));
  rows = search(rows, request.query.q, ["action_type", "target_table", "record_id", "actor_name"]);
  if (request.query.table) rows = rows.filter((l) => l.target_table === request.query.table);
  if (request.query.action) rows = rows.filter((l) => l.action_type === request.query.action);
  return { data: rows.sort((a, b) => Number(b.log_id) - Number(a.log_id)).slice(0, 1000) };
}));

systemRouter.get("/audit/verify", handle(async (request) => {
  requirePermission(request, "audit.view");
  return { data: verifyChain(await repo.list("audit_logs")) };
}));

/** قوائم مختصرة لتعبئة حقول الاختيار في النماذج (بدون بيانات حساسة). */
systemRouter.get("/lookups", handle(async (request) => {
  const actor = requireAuth(request);
  if (!actor.permissions.length) throw new HttpError(403, "FORBIDDEN", "لا تملك صلاحية");
  const [waqfs, properties, tenants, beneficiaries, conditions, users, waqifs, invoices] = await Promise.all([repo.list("waqfs"), repo.list("properties"), repo.list("tenants"), repo.list("beneficiaries"), repo.list("waqif_conditions"), repo.list("users"), repo.list("waqifs"), balances()]);
  const contracts = await indexBy("lease_contracts");
  const tenantIdx = new Map(tenants.map((t) => [String(t.tenant_id), t]));
  return {
    waqfs: waqfs.filter((w) => !w.archived_at).map((w) => ({ value: w.waqf_id, label: w.waqf_name, status: w.status })),
    properties: properties.filter((p) => !p.archived_at).map((p) => ({ value: p.property_id, label: `${String(p.property_name)} — ${String(p.property_code)}`, waqf_id: p.waqf_id, type: p.property_type, status: p.status })),
    tenants: tenants.map((t) => ({ value: t.tenant_id, label: t.full_name, phone: t.phone })),
    beneficiaries: beneficiaries.filter((b) => b.is_active !== false).map((b) => ({ value: b.beneficiary_id, label: b.full_name, category: b.category })),
    conditions: conditions.map((c) => ({ value: c.condition_id, label: `${String(c.condition_title)} (${String(c.channel ?? "")})`, waqf_id: c.waqf_id })),
    nazirs: users.filter((u) => u.role === "nazir" && u.is_active).map((u) => ({ value: u.user_id, label: u.full_name })),
    staff: users.filter((u) => !["tenant", "beneficiary"].includes(String(u.role)) && u.is_active).map((u) => ({ value: u.user_id, label: u.full_name })),
    waqifs: waqifs.map((w) => ({ value: w.waqif_id, label: w.full_name })),
    open_invoices: invoices.filter((i) => i.status !== "paid").map((i) => { const c = contracts.get(String(i.contract_id)); return { value: i.invoice_id, label: `${i.invoice_number} — ${String(tenantIdx.get(String(c?.tenant_id))?.full_name ?? "")}`, remaining: i.remaining, due_date: i.due_date, status: i.status, contract_id: i.contract_id, tenant_name: tenantIdx.get(String(c?.tenant_id))?.full_name ?? null }; }).sort((a, b) => a.due_date.localeCompare(b.due_date)),
  };
}));
