import Link from "next/link";

export function PageHeader({ eyebrow, title, description, action, href = "#" }: { eyebrow: string; title: string; description: string; action?: string; href?: string }) {
  return <div className="page-header"><div><p className="page-eyebrow">{eyebrow}</p><h1>{title}</h1><p className="page-description">{description}</p></div>{action && <Link className="primary-action" href={href}>＋ {action}</Link>}</div>;
}

export function StatCard({ label, value, note, tone = "green", trend }: { label: string; value: string; note: string; tone?: string; trend?: string }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}>{tone === "gold" ? "✦" : tone === "blue" ? "⌖" : tone === "orange" ? "◷" : "▥"}</div><div className="stat-body"><span>{label}</span><strong>{value}</strong><small className={trend?.startsWith("-") ? "negative" : ""}>{trend && <b>{trend}</b>} {note}</small></div></article>;
}

export function TableToolbar({ placeholder, filters = true }: { placeholder: string; filters?: boolean }) {
  return <div className="table-toolbar"><label className="search-box"><span>⌕</span><input placeholder={placeholder} aria-label={placeholder} /></label>{filters && <div className="toolbar-actions"><button className="secondary-action">تصفية <span>⌄</span></button><button className="secondary-action">تصدير <span>↓</span></button></div>}</div>;
}

export function StatusBadge({ children, tone = "neutral" }: { children: React.ReactNode; tone?: string }) {
  return <span className={`status-badge ${tone}`}><i />{children}</span>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: string }) {
  return <div className="empty-state"><div className="empty-icon">▤</div><h3>{title}</h3><p>{description}</p>{action && <button className="primary-action">＋ {action}</button>}</div>;
}

export function SectionTitle({ title, action }: { title: string; action?: string }) {
  return <div className="section-title"><h2>{title}</h2>{action && <Link href="#" className="text-link">{action} ←</Link>}</div>;
}

export function FormSection({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return <section className="form-section"><div className="form-section-heading"><h2>{title}</h2>{description && <p>{description}</p>}</div><div className="form-section-body">{children}</div></section>;
}

export function FormField({ label, hint, error, wide = false, children }: { label: string; hint?: string; error?: string; wide?: boolean; children: React.ReactNode }) {
  return <label className={`form-field${wide ? " wide" : ""}`}><span>{label}</span>{children}{error ? <small className="field-error">{error}</small> : hint ? <small className="field-hint">{hint}</small> : null}</label>;
}

export function FormActions({ back = "/dashboard", submit = "حفظ البيانات", submitting = false }: { back?: string; submit?: string; submitting?: boolean }) {
  return <div className="form-actions"><Link className="secondary-action" href={back}>إلغاء</Link><button className="primary-action" type="submit" disabled={submitting}>{submitting ? "جارٍ الحفظ..." : submit}</button></div>;
}
