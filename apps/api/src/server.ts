import { randomUUID } from "node:crypto";
import express from "express";
import cors from "cors";
import { env } from "./env.js";
import { HttpError, loadActor } from "./http/core.js";
import { authRouter } from "./routes/auth.js";
import { usersRouter } from "./routes/users.js";
import { waqfsRouter } from "./routes/waqfs.js";
import { propertiesRouter } from "./routes/properties.js";
import { documentsRouter } from "./routes/documents.js";
import { beneficiariesRouter } from "./routes/beneficiaries.js";
import { contractsRouter } from "./routes/contracts.js";
import { financeRouter } from "./routes/finance.js";
import { requestsRouter } from "./routes/requests.js";
import { systemRouter } from "./routes/system.js";
import { portalRouter } from "./routes/portal.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(cors({ origin: env.API_CORS_ORIGIN.split(","), credentials: true }));
  // الوثائق ترفع كـ base64 (حد 15MB للملف ≈ 20MB مشفرًا)
  app.use(express.json({ limit: "22mb" }));
  app.use((request, response, next) => {
    request.requestId = request.header("X-Request-Id") ?? randomUUID();
    response.setHeader("X-Request-Id", request.requestId);
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "same-origin");
    next();
  });
  app.use(loadActor);
  for (const router of [systemRouter, authRouter, usersRouter, waqfsRouter, propertiesRouter, documentsRouter, beneficiariesRouter, contractsRouter, financeRouter, requestsRouter, portalRouter]) app.use("/api/v1", router);
  app.use((_request, response) => response.status(404).json({ code: "NOT_FOUND", message: "المسار غير موجود" }));
  app.use((error: unknown, request: express.Request, response: express.Response, _next: express.NextFunction) => {
    if (error instanceof HttpError) return response.status(error.status).json({ code: error.code, message: error.message, details: error.details, requestId: request.requestId });
    if (error && typeof error === "object" && "type" in error && (error as { type: string }).type === "entity.too.large") return response.status(413).json({ code: "PAYLOAD_TOO_LARGE", message: "حجم الملف أكبر من المسموح (15 ميجابايت)", requestId: request.requestId });
    console.error(`[${request.requestId}]`, error);
    return response.status(500).json({ code: "INTERNAL_ERROR", message: "حدث خطأ غير متوقع، حاول مرة أخرى", requestId: request.requestId });
  });
  return app;
}

if (process.env.VITEST !== "true") {
  createApp().listen(env.API_PORT, () => console.log(`Waqf API (${env.DATA_SOURCE}) → http://localhost:${env.API_PORT}/api/v1`));
}
