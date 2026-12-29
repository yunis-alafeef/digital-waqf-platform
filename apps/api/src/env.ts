import dotenv from "dotenv";
import path from "node:path";
import { z } from "zod";

for (const envPath of [path.resolve(process.cwd(), ".env"), path.resolve(process.cwd(), "../web/.env.local"), path.resolve(process.cwd(), "apps/api/.env"), path.resolve(process.cwd(), "apps/web/.env.local")]) dotenv.config({ path: envPath });

const envSchema = z.object({
  API_PORT: z.coerce.number().default(4000),
  API_CORS_ORIGIN: z.string().default("http://localhost:3000"),
  DATA_SOURCE: z.enum(["memory", "supabase"]).optional(),
  DATA_DIR: z.string().default(path.resolve(process.cwd(), ".data")),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional().or(z.literal("")),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SESSION_SECRET: z.string().min(16).optional(),
  NODE_ENV: z.string().default("development"),
});

const parsed = envSchema.parse(process.env);
const hasSupabase = Boolean(parsed.NEXT_PUBLIC_SUPABASE_URL && parsed.SUPABASE_SERVICE_ROLE_KEY);

if (parsed.NODE_ENV === "production" && !parsed.SESSION_SECRET) throw new Error("SESSION_SECRET مطلوب في بيئة الإنتاج");

export const env = {
  ...parsed,
  DATA_SOURCE: parsed.DATA_SOURCE ?? (hasSupabase ? "supabase" : "memory"),
  SESSION_SECRET: parsed.SESSION_SECRET ?? "dev-only-session-secret-change-me",
  isProduction: parsed.NODE_ENV === "production",
};
