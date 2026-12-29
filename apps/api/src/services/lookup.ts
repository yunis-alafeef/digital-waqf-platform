import { repo, type Row, type Table } from "../data/index.js";
import { tables } from "../data/tables.js";

/** خرائط أسماء للربط السريع بين الجداول في الاستجابات. */
export async function indexBy(table: Table): Promise<Map<string, Row>> {
  const rows = await repo.list(table);
  return new Map(rows.map((row) => [String(row[tables[table]]), row]));
}

export function name(map: Map<string, Row>, id: unknown, field: string): string | null {
  if (id === null || id === undefined) return null;
  const row = map.get(String(id));
  return row ? String(row[field] ?? "") : null;
}

export function search(rows: Row[], q: unknown, fields: string[]): Row[] {
  const term = String(q ?? "").trim().toLowerCase();
  if (!term) return rows;
  return rows.filter((row) => fields.some((field) => String(row[field] ?? "").toLowerCase().includes(term)));
}
