import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { tables, uuidTables, type Repository, type Row, type Table } from "./tables.js";
import { buildSeed } from "./seed.js";

type State = { rows: Record<Table, Row[]>; sequences: Record<string, number> };

/**
 * مستودع في الذاكرة لوضع العرض التجريبي: يعمل دون Supabase، ويحفظ التغييرات في ملف محلي
 * (apps/api/.data) حتى لا تضيع بين مرات التشغيل. لا يستخدم في الإنتاج.
 */
export class MemoryRepository implements Repository {
  readonly kind = "memory" as const;
  private state: State;
  private timer: NodeJS.Timeout | null = null;

  constructor(private readonly dataDir: string) {
    const file = path.join(dataDir, "memory-store.json");
    if (fs.existsSync(file)) {
      this.state = JSON.parse(fs.readFileSync(file, "utf8")) as State;
    } else {
      const seed = buildSeed();
      const sequences: Record<string, number> = {};
      for (const table of Object.keys(tables) as Table[]) {
        const idColumn = tables[table];
        sequences[table] = Math.max(0, ...seed[table].map((row) => (typeof row[idColumn] === "number" ? (row[idColumn] as number) : 0)));
      }
      this.state = { rows: seed, sequences };
      this.persist();
    }
  }

  private persist() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      fs.mkdirSync(this.dataDir, { recursive: true });
      fs.writeFileSync(path.join(this.dataDir, "memory-store.json"), JSON.stringify(this.state));
    }, 150);
  }

  async list(table: Table, filter?: Row) {
    const rows = this.state.rows[table] ?? [];
    if (!filter) return rows.map((row) => ({ ...row }));
    return rows.filter((row) => Object.entries(filter).every(([key, value]) => row[key] === value)).map((row) => ({ ...row }));
  }

  async get(table: Table, id: string | number) {
    const idColumn = tables[table];
    const row = this.state.rows[table].find((item) => String(item[idColumn]) === String(id));
    return row ? { ...row } : null;
  }

  async insert(table: Table, row: Row) {
    const idColumn = tables[table];
    const now = new Date().toISOString();
    let id: string | number;
    if (uuidTables.includes(table)) id = (row[idColumn] as string | undefined) ?? randomUUID();
    else id = ++this.state.sequences[table];
    const stored: Row = { created_at: now, ...row, [idColumn]: id };
    this.state.rows[table].push(stored);
    this.persist();
    return { ...stored };
  }

  async update(table: Table, id: string | number, patch: Row) {
    const idColumn = tables[table];
    const index = this.state.rows[table].findIndex((item) => String(item[idColumn]) === String(id));
    if (index < 0) throw Object.assign(new Error("not found"), { status: 404 });
    const next = { ...this.state.rows[table][index], ...patch, [idColumn]: this.state.rows[table][index][idColumn] };
    if ("updated_at" in next) next.updated_at = new Date().toISOString();
    this.state.rows[table][index] = next;
    this.persist();
    return { ...next };
  }

  async saveFile(relativePath: string, content: Buffer) {
    const target = path.join(this.dataDir, "files", relativePath);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }

  async readFile(relativePath: string) {
    const target = path.join(this.dataDir, "files", relativePath);
    return fs.existsSync(target) ? fs.readFileSync(target) : null;
  }
}
