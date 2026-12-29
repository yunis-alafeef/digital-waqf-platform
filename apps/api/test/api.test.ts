import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.env.DATA_SOURCE = "memory";
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "waqf-test-"));

let base = "";
let close: () => void = () => {};
const cookies: Record<string, string> = {};

async function call(method: string, url: string, body?: unknown, as?: string) {
  const response = await fetch(`${base}${url}`, { method, headers: { "Content-Type": "application/json", ...(as && cookies[as] ? { Cookie: cookies[as] } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, body: await response.json().catch(() => null), cookie: response.headers.get("set-cookie") };
}
async function login(as: string, phone: string) {
  const r = await call("POST", "/auth/login", { phone, password: "Waqf@2026" });
  expect(r.status).toBe(200);
  cookies[as] = String(r.cookie).split(";")[0];
}

beforeAll(async () => {
  const { createApp } = await import("../src/server.js");
  const server = createApp().listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  close = () => server.close();
  await login("admin", "777000001");
  await login("field", "777000003");
  await login("officer", "777000002");
  await login("nazir", "777000004");
});
afterAll(() => close());

describe("API", () => {
  it("يرفض الدخول بكلمة مرور خاطئة ويرفض الحساب المعلّق", async () => {
    expect((await call("POST", "/auth/login", { phone: "777000001", password: "x" })).status).toBe(401);
    expect((await call("POST", "/auth/login", { phone: "777000007", password: "Waqf@2026" })).status).toBe(403);
  });
  it("يطبق الصلاحيات حسب الدور", async () => {
    expect((await call("GET", "/transactions", undefined, "field")).status).toBe(403);
    expect((await call("GET", "/transactions", undefined, "officer")).status).toBe(200);
    expect((await call("GET", "/dashboard")).status).toBe(401);
  });
  it("لا يقبل سند قبض بمبلغ أكبر من المتبقي", async () => {
    const invoices = await call("GET", "/invoices", undefined, "officer");
    const open = invoices.body.data.find((i: { remaining: string }) => Number(i.remaining) > 0);
    const over = await call("POST", "/receipts", { invoice_id: open.invoice_id, amount: Number(open.remaining) + 1, payment_method: "cash", payer_name: "اختبار" }, "officer");
    expect(over.status).toBe(400);
    const ok = await call("POST", "/receipts", { invoice_id: open.invoice_id, amount: Number(open.remaining), payment_method: "cash", payer_name: "اختبار", idempotency_key: "test-key-123" }, "officer");
    expect(ok.status).toBe(201);
    expect(ok.body.remaining_after).toBe("0.00");
    const repeat = await call("POST", "/receipts", { invoice_id: open.invoice_id, amount: Number(open.remaining), payment_method: "cash", payer_name: "اختبار", idempotency_key: "test-key-123" }, "officer");
    expect(repeat.body.data.payment_id).toBe(ok.body.data.payment_id);
  });
  it("يمنع إنشاء عقد متداخل على أصل مؤجر", async () => {
    const contracts = await call("GET", "/contracts?status=active", undefined, "officer");
    const c = contracts.body.data[0];
    const r = await call("POST", "/contracts", { property_id: c.property_id, tenant_id: c.tenant_id, start_date: c.start_date, end_date: c.end_date, annual_rent: 1000, payment_frequency: "annual" }, "officer");
    expect(r.status).toBe(409);
  });
  it("فصل المهام: من يحتسب التوزيع لا يعتمده", async () => {
    const run = await call("POST", "/distribution/runs", { waqf_id: 1, period_start: "2026-01-01", period_end: "2026-12-31" }, "nazir");
    expect(run.status).toBe(201);
    expect((await call("POST", `/distribution/runs/${run.body.data.run_id}/approve`, {}, "nazir")).status).toBe(403);
    expect((await call("POST", `/distribution/runs/${run.body.data.run_id}/approve`, {}, "admin")).status).toBe(200);
  });
  it("الاستعلام العام يتطلب تطابق الهاتف ولا يكشف بيانات غيره", async () => {
    expect((await call("POST", "/portal/inquiry", { identifier: "01013344556", phone: "700000000" })).status).toBe(404);
    const r = await call("POST", "/portal/inquiry", { identifier: "01013344556", phone: "733100200" });
    expect(r.status).toBe(200);
    expect(r.body.holder.id_masked).toMatch(/•/);
    expect(r.body.totals).toHaveProperty("remaining");
  });
  it("تقديم طلب عام وتتبعه", async () => {
    const r = await call("POST", "/portal/requests", { request_type: "inquiry", subject: "استفسار عن أرض", description: "أرغب بمعرفة الأراضي المتاحة للتأجير", requester_name: "محمد صالح", requester_phone: "777111222" });
    expect(r.status).toBe(201);
    const t = await call("POST", "/portal/track", { reference_number: r.body.reference_number, phone: "777111222" });
    expect(t.body.request_status).toBe("new");
  });
  it("سلسلة سجل التدقيق سليمة بعد العمليات", async () => {
    const v = await call("GET", "/audit/verify", undefined, "admin");
    expect(v.body.data.valid).toBe(true);
    expect(v.body.data.checked).toBeGreaterThan(3);
  });
});
