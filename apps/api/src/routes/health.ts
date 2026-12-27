import { Router } from "express";
import { supabaseAdmin } from "../supabase.js";

export const healthRouter = Router();

healthRouter.get("/health", async (_request, response) => {
  const startedAt = Date.now();
  const { error } = await supabaseAdmin.from("roles").select("role_id", { head: true, count: "exact" });
  response.status(error ? 503 : 200).json({
    status: error ? "degraded" : "ok",
    service: "waqf-api",
    database: error ? "unavailable" : "connected",
    latencyMs: Date.now() - startedAt,
    timestamp: new Date().toISOString(),
  });
});
