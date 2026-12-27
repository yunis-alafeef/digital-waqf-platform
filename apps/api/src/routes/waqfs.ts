import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../supabase.js";

export const waqfsRouter = Router();
const createWaqfSchema = z.object({
  waqf_name: z.string().min(3).max(180),
  waqf_type: z.enum(["charitable", "family", "joint"]),
  deed_number: z.string().max(60).optional(),
  status: z.enum(["active", "inactive", "under_review"]).default("under_review"),
});

waqfsRouter.get("/waqfs", async (_request, response) => {
  const { data, error } = await supabaseAdmin.from("waqfs").select("waqf_id, waqf_name, waqf_type, deed_number, status, created_at").order("created_at", { ascending: false });
  if (error) return response.status(502).json({ code: "WAQFS_UNAVAILABLE", message: "تعذر تحميل سجل الأوقاف" });
  return response.json({ data });
});

waqfsRouter.post("/waqfs", async (request, response) => {
  const parsed = createWaqfSchema.safeParse(request.body);
  if (!parsed.success) return response.status(400).json({ code: "VALIDATION_ERROR", message: "بيانات الوقف غير صحيحة", details: parsed.error.flatten() });
  const { data, error } = await supabaseAdmin.from("waqfs").insert(parsed.data).select().single();
  if (error) return response.status(502).json({ code: "WAQF_CREATE_FAILED", message: "تعذر حفظ الوقف" });
  return response.status(201).json({ data });
});
