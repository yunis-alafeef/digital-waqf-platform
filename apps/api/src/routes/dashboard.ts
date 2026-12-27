import { Router } from "express";
import { supabaseAdmin } from "../supabase.js";

export const dashboardRouter = Router();

dashboardRouter.get("/dashboard/summary", async (_request, response) => {
  const [waqfs, properties, contracts, invoices] = await Promise.all([
    supabaseAdmin.from("waqfs").select("waqf_id", { count: "exact", head: true }),
    supabaseAdmin.from("properties").select("property_id", { count: "exact", head: true }),
    supabaseAdmin.from("lease_contracts").select("contract_id", { count: "exact", head: true }).eq("contract_status", "active"),
    supabaseAdmin.from("invoices").select("amount_due", { count: "exact" }).in("invoice_status", ["due", "overdue", "partial"]),
  ]);

  const firstError = [waqfs, properties, contracts, invoices].find((result) => result.error)?.error;
  if (firstError) return response.status(502).json({ code: "DASHBOARD_DATA_UNAVAILABLE", message: "تعذر تحميل ملخص لوحة التحكم" });

  const arrears = (invoices.data ?? []).reduce((total, invoice) => total + Number(invoice.amount_due ?? 0), 0);
  return response.json({
    waqfs: waqfs.count ?? 0,
    properties: properties.count ?? 0,
    activeContracts: contracts.count ?? 0,
    arrears,
    generatedAt: new Date().toISOString(),
  });
});
