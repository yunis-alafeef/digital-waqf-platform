"use client";

import Link from "next/link";
import { forwardRef, useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Icon, type IconName } from "./icons";

export type Tone = "success" | "warning" | "danger" | "info" | "gold" | "navy" | "neutral";

/* ---------- Buttons ---------- */
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "gold" | "danger" | "ghost" | "soft" | "default"; size?: "sm" | "md" | "lg"; icon?: IconName; loading?: boolean; block?: boolean };
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = "default", size = "md", icon, loading, block, className = "", children, disabled, type = "button", ...rest }, ref) {
  const cls = ["btn", variant !== "default" && `btn-${variant}`, size !== "md" && `btn-${size}`, block && "btn-block", !children && "btn-icon", className].filter(Boolean).join(" ");
  return (
    <button ref={ref} type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <span className="spinner" aria-hidden /> : icon ? <Icon name={icon} size={size === "sm" ? 15 : 17} /> : null}
      {children}
    </button>
  );
});

export function ButtonLink({ href, variant = "default", size = "md", icon, children, className = "" }: { href: string; variant?: ButtonProps["variant"]; size?: ButtonProps["size"]; icon?: IconName; children?: ReactNode; className?: string }) {
  const cls = ["btn", variant !== "default" && `btn-${variant}`, size !== "md" && `btn-${size}`, !children && "btn-icon", className].filter(Boolean).join(" ");
  return <Link href={href} className={cls}>{icon && <Icon name={icon} size={size === "sm" ? 15 : 17} />}{children}</Link>;
}

/* ---------- Badges ---------- */
export function Badge({ tone = "neutral", children, plain }: { tone?: Tone; children: ReactNode; plain?: boolean }) {
  return <span className={`badge ${tone !== "neutral" ? tone : ""} ${plain ? "plain" : ""}`}>{children}</span>;
}
export function StatusBadge({ map, value }: { map: Record<string, { label: string; tone: Tone }>; value: unknown }) {
  const item = map[String(value)] ?? { label: String(value ?? "—"), tone: "neutral" as Tone };
  return <Badge tone={item.tone}>{item.label}</Badge>;
}

/* ---------- Layout ---------- */
export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Card({ title, description, actions, children, className = "", pad, footer }: { title?: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode; className?: string; pad?: boolean; footer?: ReactNode }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="card-head">
          <div>{title && <h2>{title}</h2>}{description && <p>{description}</p>}</div>
          {actions && <div className="row">{actions}</div>}
        </div>
      )}
      {pad === false ? children : <div className="card-body">{children}</div>}
      {footer && <div className="card-foot">{footer}</div>}
    </section>
  );
}

export function Stat({ label, value, unit, icon, meta, dark, href }: { label: string; value: ReactNode; unit?: string; icon?: IconName; meta?: ReactNode; dark?: boolean; href?: string }) {
  const body = (
    <>
      <div className="stat-top"><span className="stat-label">{label}</span>{icon && <span className="stat-icon"><Icon name={icon} size={18} /></span>}</div>
      <div className="stat-value">{value}{unit && <small>{unit}</small>}</div>
      {meta && <div className="stat-meta">{meta}</div>}
    </>
  );
  return href ? <Link href={href} className={`card stat card-link ${dark ? "dark" : ""}`}>{body}</Link> : <div className={`card stat ${dark ? "dark" : ""}`}>{body}</div>;
}

export function Progress({ value, tone }: { value: number; tone?: "navy" | "success" | "danger" }) {
  const v = Math.max(0, Math.min(100, value));
  return <div className={`progress ${tone ?? ""}`} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${v}%` }} /></div>;
}

export function Ring({ value, size = 64, light, label }: { value: number; size?: number; light?: boolean; label?: string }) {
  return <div className={`ring ${light ? "light" : ""}`} style={{ ["--p" as string]: Math.round(value), ["--size" as string]: `${size}px` }} role="img" aria-label={label ?? `${Math.round(value)}٪`}><span>{Math.round(value)}٪</span></div>;
}

export function Alert({ tone = "info", title, children, icon }: { tone?: "info" | "warning" | "danger" | "success" | "gold"; title?: ReactNode; children?: ReactNode; icon?: IconName }) {
  const defaultIcon: Record<string, IconName> = { info: "info", warning: "alert", danger: "xCircle", success: "checkCircle", gold: "sparkle" };
  return <div className={`alert ${tone}`} role={tone === "danger" ? "alert" : "status"}><Icon name={icon ?? defaultIcon[tone]} /><div>{title && <strong>{title}</strong>}{children}</div></div>;
}

/* ---------- States ---------- */
export function Skeleton({ h = 14, w = "100%", r }: { h?: number; w?: number | string; r?: number }) {
  return <span className="skeleton" style={{ height: h, width: w, borderRadius: r }} />;
}
export function SkeletonRows({ rows = 6, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div style={{ padding: "8px 16px 16px" }} aria-busy="true" aria-label="جاري التحميل">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: `2fr repeat(${cols - 1}, 1fr)`, gap: 20, padding: "14px 0", borderBottom: "1px solid #f2ede3", opacity: 1 - i * 0.12 }}>
          {Array.from({ length: cols }).map((__, j) => <Skeleton key={j} h={12} w={j === 0 ? "80%" : "60%"} />)}
        </div>
      ))}
    </div>
  );
}
export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="جاري تحميل الصفحة">
      <div style={{ display: "grid", gap: 10, marginBottom: 24 }}><Skeleton h={12} w={110} /><Skeleton h={28} w={280} /><Skeleton h={12} w={420} /></div>
      <div className="grid grid-4 mb-4">{[0, 1, 2, 3].map((i) => <div key={i} className="card stat"><Skeleton h={12} w={90} /><Skeleton h={28} w={130} /><Skeleton h={10} w={150} /></div>)}</div>
      <div className="card"><SkeletonRows /></div>
    </div>
  );
}

export function EmptyState({ icon = "inbox", title, description, action }: { icon?: IconName; title: string; description?: ReactNode; action?: ReactNode }) {
  return <div className="empty"><div className="empty-art"><Icon name={icon} size={30} strokeWidth={1.4} /></div><h3>{title}</h3>{description && <p>{description}</p>}{action && <div className="mt-2">{action}</div>}</div>;
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : "حدث خطأ غير متوقع";
  const forbidden = (error as { status?: number })?.status === 403;
  return (
    <div className="empty">
      <div className="empty-art" style={{ background: "var(--danger-bg)", color: "var(--danger)", borderColor: "#f5c6c1" }}><Icon name={forbidden ? "lock" : "alert"} size={28} /></div>
      <h3>{forbidden ? "لا تملك صلاحية الوصول" : "تعذر تحميل البيانات"}</h3>
      <p>{message}</p>
      {onRetry && !forbidden && <Button icon="refresh" onClick={onRetry}>إعادة المحاولة</Button>}
    </div>
  );
}

/* ---------- Form fields ---------- */
export function Field({ label, required, hint, error, children, className = "", htmlFor }: { label?: ReactNode; required?: boolean; hint?: ReactNode; error?: string; children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={`field ${className}`}>
      {label && <label htmlFor={htmlFor}>{label}{required && <span className="req" aria-hidden>*</span>}</label>}
      {children}
      {error ? <span className="field-error" role="alert"><Icon name="alert" size={13} />{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

type FieldBase = { label?: ReactNode; hint?: ReactNode; error?: string; required?: boolean; wrapClass?: string };

export function TextField({ label, hint, error, required, wrapClass, icon, addon, ...rest }: FieldBase & InputHTMLAttributes<HTMLInputElement> & { icon?: IconName; addon?: ReactNode }) {
  const id = useId();
  const input = <input id={id} className="input" aria-invalid={error ? true : undefined} required={required} {...rest} />;
  return (
    <Field label={label} hint={hint} error={error} required={required} className={wrapClass} htmlFor={id}>
      {icon ? <div className="input-icon"><Icon name={icon} size={16} />{input}</div> : addon ? <div className="input-group">{input}<span className="addon">{addon}</span></div> : input}
    </Field>
  );
}

export function SelectField({ label, hint, error, required, wrapClass, options, placeholder, ...rest }: FieldBase & SelectHTMLAttributes<HTMLSelectElement> & { options: { value: string | number; label: string }[] | Record<string, string>; placeholder?: string }) {
  const id = useId();
  const list = Array.isArray(options) ? options : Object.entries(options).map(([value, label]) => ({ value, label }));
  return (
    <Field label={label} hint={hint} error={error} required={required} className={wrapClass} htmlFor={id}>
      <select id={id} className="select" aria-invalid={error ? true : undefined} required={required} {...rest}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function TextArea({ label, hint, error, required, wrapClass, ...rest }: FieldBase & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return <Field label={label} hint={hint} error={error} required={required} className={wrapClass} htmlFor={id}><textarea id={id} className="textarea" aria-invalid={error ? true : undefined} required={required} {...rest} /></Field>;
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return <label className="switch"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} /><span className="track" /><span>{label}</span></label>;
}

export function Choice({ name, value, checked, onChange, title, description, icon }: { name: string; value: string; checked: boolean; onChange: (v: string) => void; title: string; description?: string; icon?: IconName }) {
  return (
    <label className="choice">
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} />
      {icon && <span className="choice-icon"><Icon name={icon} size={17} /></span>}
      <span><strong>{title}</strong>{description && <span>{description}</span>}</span>
    </label>
  );
}

/* ---------- Tabs ---------- */
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[] }) {
  return <div className="tabs" role="tablist">{items.map((i) => <button key={i.value} role="tab" className="tab" aria-selected={value === i.value} onClick={() => onChange(i.value)}>{i.label}</button>)}</div>;
}

/* ---------- Description list ---------- */
export function DL({ items, single }: { items: [ReactNode, ReactNode][]; single?: boolean }) {
  return <dl className={`dl ${single ? "single" : ""}`}>{items.map(([k, v], i) => <div key={i}><dt>{k}</dt><dd>{v ?? "—"}</dd></div>)}</dl>;
}

export function Money({ value, className = "", decimals }: { value: unknown; className?: string; decimals?: boolean }) {
  const n = Number(value ?? 0);
  return <span className={`num ${className}`}>{new Intl.NumberFormat("en-US", { minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: 2 }).format(n)} <span className="subtle xs">ر.ي</span></span>;
}
