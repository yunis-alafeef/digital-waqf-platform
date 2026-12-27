import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../supabase.js";

export const resourcesRouter = Router();

const resources = {
  properties: { table: "properties", select: "property_id, waqf_id, property_code, property_type, address, area_sqm, estimated_value, status, created_at", order: "created_at" },
  contracts: { table: "lease_contracts", select: "contract_id, property_id, tenant_id, contract_number, start_date, end_date, annual_rent, contract_status, created_at", order: "created_at" },
  requests: { table: "service_requests", select: "request_id, property_id, request_type, request_status, subject, description, submitted_at", order: "submitted_at" },
} as const;

for (const [path, config] of Object.entries(resources)) {
  resourcesRouter.get(`/${path}`, async (_request, response) => {
    const client = supabaseAdmin as unknown as { from: (table: string) => any };
    const { data, error } = await client.from(config.table).select(config.select).order(config.order, { ascending: false });
    if (error) return response.status(502).json({ code: `${path.toUpperCase()}_UNAVAILABLE`, message: "تعذر تحميل السجلات" });
    return response.json({ data });
  });
}

const propertySchema = z.object({ waqf_id: z.coerce.number().int().positive(), property_code: z.string().min(2).max(40), property_type: z.string().min(2).max(50), address: z.string().max(255).optional(), area_sqm: z.coerce.number().nonnegative().optional(), estimated_value: z.coerce.number().nonnegative().optional(), status: z.enum(["vacant", "leased", "maintenance"]).default("vacant") });
const requestSchema = z.object({ request_type: z.string().min(2).max(60), subject: z.string().min(3).max(180), description: z.string().max(4000).optional(), property_id: z.coerce.number().int().positive().optional() });

resourcesRouter.post("/properties", async (request, response) => {
  const parsed = propertySchema.safeParse(request.body);
  if (!parsed.success) return response.status(400).json({ code: "VALIDATION_ERROR", details: parsed.error.flatten() });
  const { data, error } = await supabaseAdmin.from("properties").insert(parsed.data).select().single();
  if (error) return response.status(502).json({ code: "PROPERTY_CREATE_FAILED", message: "تعذر حفظ الأصل الوقفي" });
  return response.status(201).json({ data });
});

resourcesRouter.post("/requests", async (request, response) => {
  const parsed = requestSchema.safeParse(request.body);
  if (!parsed.success) return response.status(400).json({ code: "VALIDATION_ERROR", details: parsed.error.flatten() });
  const { data, error } = await supabaseAdmin.from("service_requests").insert({ ...parsed.data, requester_user_id: request.header("x-user-id") ?? null }).select().single();
  if (error) return response.status(502).json({ code: "REQUEST_CREATE_FAILED", message: "تعذر حفظ الطلب" });
  return response.status(201).json({ data });
});
