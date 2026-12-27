import dotenv from "dotenv";
import path from "node:path";
import { z } from "zod";

for (const envPath of [path.resolve(process.cwd(), "../web/.env.local"), path.resolve(process.cwd(), "apps/web/.env.local")]) dotenv.config({ path: envPath });
dotenv.config();

const envSchema = z.object({
  API_PORT: z.coerce.number().default(4000),
  API_CORS_ORIGIN: z.string().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

export const env = envSchema.parse({
  API_PORT: process.env.API_PORT,
  API_CORS_ORIGIN: process.env.API_CORS_ORIGIN,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});
