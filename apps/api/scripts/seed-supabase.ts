/**
 * يملأ قاعدة Supabase بالبيانات التجريبية نفسها المستخدمة في الوضع المحلي.
 * الاستخدام: DATA_SOURCE=supabase npm run seed:supabase -w @waqf/api  (بعد تطبيق الترحيلات)
 */
import { createClient } from "@supabase/supabase-js";
import { buildSeed } from "../src/data/seed.js";
import { env } from "../src/env.js";
import { tables, type Table } from "../src/data/tables.js";

if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY مطلوبان");
const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const seed = buildSeed();
const order: Table[] = ["users", "waqifs", "waqfs", "properties", "gis_parcels", "encroachments", "documents", "waqif_conditions", "beneficiaries", "waqf_beneficiaries", "tenants", "lease_contracts", "invoices", "payments", "financial_transactions", "distribution_runs", "disbursements", "service_requests", "request_notes", "notifications"];
for (const table of order) {
  const rows = seed[table];
  if (!rows?.length) continue;
  const { error } = await client.from(table).upsert(rows, { onConflict: tables[table] });
  if (error) throw new Error(`${table}: ${error.message}`);
  console.log(`✓ ${table} (${rows.length})`);
}
const { error } = await client.rpc("sync_identity_sequences");
if (error) throw new Error(`sync_identity_sequences: ${error.message}`);
console.log("تمت تعبئة البيانات التجريبية.");
