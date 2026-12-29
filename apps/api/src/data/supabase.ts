import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { tables, type Repository, type Row, type Table } from "./tables.js";

/** مستودع Supabase/PostgreSQL. يستخدم مفتاح الخدمة على الخادم فقط، والتحقق من الصلاحيات يتم في طبقة الـ API. */
export class SupabaseRepository implements Repository {
  readonly kind = "supabase" as const;
  private client: SupabaseClient;

  constructor(url: string, serviceKey: string, private readonly bucket = "documents") {
    this.client = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  }

  private fail(table: string, error: { message: string; code?: string }): never {
    const err = new Error(`[${table}] ${error.message}`) as Error & { status: number; code?: string };
    err.status = error.code === "23505" ? 409 : 502;
    err.code = error.code;
    throw err;
  }

  async list(table: Table, filter?: Row) {
    let query = this.client.from(table).select("*").limit(5000);
    for (const [key, value] of Object.entries(filter ?? {})) query = value === null ? query.is(key, null) : query.eq(key, value as string);
    const { data, error } = await query;
    if (error) this.fail(table, error);
    return (data ?? []) as Row[];
  }

  async get(table: Table, id: string | number) {
    const { data, error } = await this.client.from(table).select("*").eq(tables[table], id).maybeSingle();
    if (error) this.fail(table, error);
    return (data as Row) ?? null;
  }

  async insert(table: Table, row: Row) {
    const { data, error } = await this.client.from(table).insert(row).select("*").single();
    if (error) this.fail(table, error);
    return data as Row;
  }

  async update(table: Table, id: string | number, patch: Row) {
    const { data, error } = await this.client.from(table).update(patch).eq(tables[table], id).select("*").single();
    if (error) this.fail(table, error);
    return data as Row;
  }

  async saveFile(path: string, content: Buffer, mime: string) {
    const { error } = await this.client.storage.from(this.bucket).upload(path, content, { contentType: mime, upsert: false });
    if (error) this.fail("storage", error);
  }

  async readFile(path: string) {
    const { data, error } = await this.client.storage.from(this.bucket).download(path);
    if (error || !data) return null;
    return Buffer.from(await data.arrayBuffer());
  }
}
