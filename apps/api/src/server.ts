import "dotenv/config";
import { randomUUID } from "node:crypto";
import express from "express";
import cors from "cors";
import { env } from "./env.js";
import { healthRouter } from "./routes/health.js";
import { dashboardRouter } from "./routes/dashboard.js";
import { waqfsRouter } from "./routes/waqfs.js";
import { resourcesRouter } from "./routes/resources.js";

const app = express();
app.disable("x-powered-by");
app.use(cors({ origin: env.API_CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use((request, response, next) => { response.setHeader("X-Request-Id", request.header("X-Request-Id") ?? randomUUID()); next(); });
app.use("/api/v1", healthRouter);
app.use("/api/v1", dashboardRouter);
app.use("/api/v1", waqfsRouter);
app.use("/api/v1", resourcesRouter);
app.use((_request, response) => response.status(404).json({ code: "NOT_FOUND", message: "المسار غير موجود" }));
app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => { console.error(error); response.status(500).json({ code: "INTERNAL_ERROR", message: "حدث خطأ غير متوقع" }); });

app.listen(env.API_PORT, () => console.log(`Waqf API listening on http://localhost:${env.API_PORT}`));
