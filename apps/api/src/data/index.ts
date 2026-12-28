import { env } from "../env.js";
import { MemoryRepository } from "./memory.js";
import { SupabaseRepository } from "./supabase.js";
import type { Repository } from "./tables.js";

function create(): Repository {
  if (env.DATA_SOURCE === "supabase") {
    if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("DATA_SOURCE=supabase يتطلب NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY");
    return new SupabaseRepository(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  }
  return new MemoryRepository(env.DATA_DIR);
}

export const repo: Repository = create();
export * from "./tables.js";
