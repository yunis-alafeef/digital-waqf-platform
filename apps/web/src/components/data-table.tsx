"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Icon } from "./icons";
import { Button, EmptyState, ErrorState, SkeletonRows } from "./ui";
import type { IconName } from "./icons";

export type Column<T> = {
  key: string;
  label: string;
  render?: (row: T) => ReactNode;
  value?: (row: T) => string | number | null | undefined;
  align?: "start" | "end" | "center";
  sortable?: boolean;
  hideOnMobile?: boolean;
  width?: number | string;
  csv?: boolean;
};

type Props<T> = {
  rows: T[] | null | undefined;
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  onRowClick?: (row: T) => void;
  searchPlaceholder?: string;
  searchKeys?: (row: T) => string;
  filters?: ReactNode;
  toolbarEnd?: ReactNode;
  empty?: { icon?: IconName; title: string; description?: ReactNode; action?: ReactNode };
  pageSize?: number;
  exportName?: string;
  footer?: ReactNode;
  mobileTitle?: (row: T) => ReactNode;
  mobileBadge?: (row: T) => ReactNode;
  actions?: (row: T) => ReactNode;
  initialSort?: { key: string; dir: "asc" | "desc" };
};

const read = <T,>(row: T, col: Column<T>) => (col.value ? col.value(row) : (row as Record<string, unknown>)[col.key]) as string | number | null | undefined;

/** جدول بيانات: بحث فوري، فرز، ترقيم صفحات، تصدير CSV، طباعة، وتحويل لبطاقات على الجوال. */
export function DataTable<T>({ rows, columns, rowKey, loading, error, onRetry, onRowClick, searchPlaceholder = "بحث…", searchKeys, filters, toolbarEnd, empty, pageSize = 12, exportName, footer, mobileTitle, mobileBadge, actions, initialSort }: Props<T>) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState(initialSort ?? null);

  const filtered = useMemo(() => {
    let list = rows ?? [];
    const term = q.trim().toLowerCase();
    if (term) list = list.filter((r) => (searchKeys ? searchKeys(r) : columns.map((c) => String(read(r, c) ?? "")).join(" ")).toLowerCase().includes(term));
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col) list = [...list].sort((a, b) => {
        const [x, y] = [read(a, col), read(b, col)];
        const nx = Number(x), ny = Number(y);
        const cmp = !Number.isNaN(nx) && !Number.isNaN(ny) && x !== "" && y !== "" ? nx - ny : String(x ?? "").localeCompare(String(y ?? ""), "ar");
        return sort.dir === "asc" ? cmp : -cmp;
      });
    }
    return list;
  }, [rows, q, sort, columns, searchKeys]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages);
  const visible = filtered.slice((current - 1) * pageSize, current * pageSize);

  function exportCsv() {
    const cols = columns.filter((c) => c.csv !== false);
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [cols.map((c) => escape(c.label)).join(","), ...filtered.map((r) => cols.map((c) => escape(read(r, c))).join(","))];
    const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${exportName ?? "export"}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const toggleSort = (key: string) => setSort((s) => (s?.key === key ? (s.dir === "asc" ? { key, dir: "desc" } : null) : { key, dir: "asc" }));
  const mobileCols = columns.filter((c) => !c.hideOnMobile).slice(1, 5);

  return (
    <section className="card table-card">
      <div className="table-toolbar">
        <div className="input-icon"><Icon name="search" size={16} /><input className="input" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder={searchPlaceholder} aria-label="بحث في الجدول" /></div>
        {filters}
        <span className="spacer" />
        {toolbarEnd}
        {exportName && <Button size="sm" icon="download" onClick={exportCsv} disabled={!filtered.length}>تصدير</Button>}
        {exportName && <Button size="sm" icon="print" onClick={() => window.print()} className="hide-mobile" aria-label="طباعة" />}
      </div>

      {loading ? <SkeletonRows cols={Math.min(columns.length, 6)} /> : error ? <ErrorState error={error} onRetry={onRetry} /> : filtered.length === 0 ? (
        q ? <EmptyState icon="search" title="لا توجد نتائج مطابقة" description={`لم نجد ما يطابق «${q}». جرّب كلمة أخرى أو امسح عوامل التصفية.`} action={<Button size="sm" onClick={() => setQ("")}>مسح البحث</Button>} />
          : <EmptyState icon={empty?.icon} title={empty?.title ?? "لا توجد سجلات بعد"} description={empty?.description} action={empty?.action} />
      ) : (
        <>
          <div className="table-wrap responsive">
            <table className="table">
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} style={{ textAlign: c.align ?? "start", width: c.width }} aria-sort={sort?.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
                      {c.sortable !== false ? <button onClick={() => toggleSort(c.key)}>{c.label}<Icon name="chevronDown" size={12} style={{ opacity: sort?.key === c.key ? 1 : .3, transform: sort?.key === c.key && sort.dir === "asc" ? "rotate(180deg)" : undefined }} /></button> : c.label}
                    </th>
                  ))}
                  {actions && <th className="actions" aria-label="إجراءات" />}
                </tr>
              </thead>
              <tbody>
                {visible.map((r, i) => (
                  <tr key={rowKey(r)} className={onRowClick ? "clickable" : ""} onClick={onRowClick ? () => onRowClick(r) : undefined} style={{ animationDelay: `${Math.min(i, 10) * 18}ms` }} tabIndex={onRowClick ? 0 : undefined} onKeyDown={onRowClick ? (e) => { if (e.key === "Enter") onRowClick(r); } : undefined}>
                    {columns.map((c) => <td key={c.key} style={{ textAlign: c.align ?? "start" }}>{c.render ? c.render(r) : String(read(r, c) ?? "—")}</td>)}
                    {actions && <td className="actions" onClick={(e) => e.stopPropagation()}>{actions(r)}</td>}
                  </tr>
                ))}
              </tbody>
              {footer && <tfoot>{footer}</tfoot>}
            </table>
          </div>
          <div className="mobile-cards">
            {visible.map((r, i) => (
              <div key={rowKey(r)} className="mobile-card" onClick={onRowClick ? () => onRowClick(r) : undefined} style={{ animationDelay: `${i * 25}ms`, cursor: onRowClick ? "pointer" : undefined }}>
                <div className="row-between"><div className="grow">{mobileTitle ? mobileTitle(r) : columns[0].render ? columns[0].render(r) : String(read(r, columns[0]) ?? "")}</div>{mobileBadge?.(r)}</div>
                <dl>{mobileCols.map((c) => <div key={c.key}><dt>{c.label}</dt><dd>{c.render ? c.render(r) : String(read(r, c) ?? "—")}</dd></div>)}</dl>
                {actions && <div className="row wrap" onClick={(e) => e.stopPropagation()}>{actions(r)}</div>}
              </div>
            ))}
          </div>
          <div className="table-foot">
            <span>عرض <b className="num">{(current - 1) * pageSize + 1}–{Math.min(current * pageSize, filtered.length)}</b> من <b className="num">{filtered.length}</b></span>
            {pages > 1 && (
              <nav className="pager" aria-label="الصفحات">
                <button onClick={() => setPage(current - 1)} disabled={current === 1} aria-label="السابق"><Icon name="chevronRight" size={14} /></button>
                {Array.from({ length: pages }).map((_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - current) <= 1).map((p, i, arr) => (
                  <span key={p} className="row gap-1">{i > 0 && p - arr[i - 1] > 1 && <span className="subtle">…</span>}<button aria-current={p === current} onClick={() => setPage(p)} className="num">{p}</button></span>
                ))}
                <button onClick={() => setPage(current + 1)} disabled={current === pages} aria-label="التالي"><Icon name="chevronLeft" size={14} /></button>
              </nav>
            )}
          </div>
        </>
      )}
    </section>
  );
}
