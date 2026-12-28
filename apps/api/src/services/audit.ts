import { createHash } from "node:crypto";
import { repo, type Row, type Table } from "../data/index.js";
import type { Actor } from "../http/core.js";

let lastHash: string | null = null;

/** تسلسل JSON بمفاتيح مرتبة، لأن jsonb في PostgreSQL يعيد ترتيب المفاتيح. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value as object).sort().filter((k) => (value as Row)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical((value as Row)[k])}`).join(",")}}`;
  return JSON.stringify(value ?? null);
}

const stamp = (created: unknown) => new Date(String(created)).toISOString();

function diff(before: Row | null, after: Row | null) {
  if (!before || !after) return { before, after };
  const changed: Record<string, { from: unknown; to: unknown }> = {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (["updated_at", "password_hash"].includes(key)) continue;
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) changed[key] = { from: before[key], to: after[key] };
  }
  return { changed };
}

const sanitize = (row: Row | null) => {
  if (!row) return null;
  const { password_hash: _ignored, file_base64: _file, ...rest } = row;
  return rest;
};

/**
 * سجل تتبع مسلسل بـ SHA-256: كل قيد يحمل بصمة القيد السابق، فأي تعديل لاحق على السجل يكسر السلسلة
 * ويظهر عند التحقق من /audit/verify.
 */
export async function audit(actor: Actor | undefined, action: string, table: Table, recordId: unknown, before: Row | null, after: Row | null, requestId?: string) {
  if (lastHash === null) {
    const logs = await repo.list("audit_logs");
    logs.sort((a, b) => Number(a.log_id) - Number(b.log_id));
    lastHash = logs.length ? String(logs[logs.length - 1].entry_hash ?? "") : "";
  }
  const created_at = new Date().toISOString();
  const metadata = { ...diff(sanitize(before), sanitize(after)), actor_name: actor?.full_name ?? "النظام", request_id: requestId };
  const payload = { user_id: actor?.user_id ?? null, action_type: action, target_table: table, record_id: recordId === undefined || recordId === null ? null : String(recordId), metadata, created_at };
  const entry_hash = createHash("sha256").update(lastHash + canonical({ ...payload, created_at: stamp(created_at) })).digest("hex");
  const row = await repo.insert("audit_logs", { ...payload, prev_hash: lastHash, entry_hash });
  lastHash = entry_hash;
  return row;
}

export function verifyChain(logs: Row[]) {
  const ordered = [...logs].sort((a, b) => Number(a.log_id) - Number(b.log_id));
  let previous = "";
  for (const log of ordered) {
    const payload = { user_id: log.user_id ?? null, action_type: log.action_type, target_table: log.target_table, record_id: log.record_id ?? null, metadata: log.metadata, created_at: log.created_at };
    const expected = createHash("sha256").update(previous + canonical({ ...payload, created_at: stamp(log.created_at) })).digest("hex");
    if (log.prev_hash !== previous || log.entry_hash !== expected) return { valid: false, broken_at: log.log_id, checked: ordered.length };
    previous = String(log.entry_hash);
  }
  return { valid: true, broken_at: null, checked: ordered.length };
}

export async function notify(user_id: string | null | undefined, title: string, body: string, link?: string) {
  if (!user_id) return;
  await repo.insert("notifications", { user_id, title, body, link: link ?? null, is_read: false });
}

export async function notifyStaff(title: string, body: string, link?: string) {
  const users = await repo.list("users");
  await Promise.all(users.filter((u) => u.is_active && ["system_admin", "waqf_officer"].includes(String(u.role))).map((u) => notify(String(u.user_id), title, body, link)));
}
