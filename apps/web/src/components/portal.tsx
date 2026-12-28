"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Icon, Seal, type IconName } from "./icons";
import { Badge, Money, Progress, Ring, StatusBadge } from "./ui";
import { date, money } from "@/lib/format";
import { contractStatus, disbursementStatus, frequencies, invoiceStatus, paymentMethods, propertyTypes } from "@/lib/labels";
import { useSession } from "@/lib/session";

const tabs: { href: string; label: string; icon: IconName }[] = [
  { href: "/", label: "الرئيسية", icon: "dashboard" },
  { href: "/portal/inquiry", label: "استعلام", icon: "search" },
  { href: "/portal/request", label: "تقديم طلب", icon: "plus" },
  { href: "/portal/track", label: "تتبع", icon: "clock" },
  { href: "/portal/me", label: "حسابي", icon: "user" },
];

/** إطار البوابة العامة: شريط علوي وشريط تبويبات سفلي على الجوال. */
export function PortalShell({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const path = usePathname();
  const { user } = useSession();
  return (
    <div className="portal-shell">
      <header className="portal-top">
        <Link href="/" className="row gap-2"><span className="brand-seal sm"><Seal /></span><b className="display">الأوقاف الرقمية</b></Link>
        <nav className="portal-links">{tabs.slice(1).map((t) => <Link key={t.href} href={t.href} className={path === t.href ? "active" : ""}>{t.label}</Link>)}<Link href="/portal/available" className={path === "/portal/available" ? "active" : ""}>أصول متاحة</Link></nav>
        {user ? <Link href={user.is_staff ? "/dashboard" : "/portal/me"} className="btn btn-sm btn-gold">{user.is_staff ? "لوحة التحكم" : user.full_name.split(" ")[0]}</Link> : <Link href="/login" className="btn btn-sm btn-glass">دخول</Link>}
      </header>
      <main className={`portal-main ${wide ? "wide" : ""}`}>{children}</main>
      <nav className="portal-tabs" aria-label="تنقل البوابة">{tabs.map((t) => <Link key={t.href} href={t.href} className={path === t.href ? "active" : ""}><Icon name={t.icon} size={20} />{t.label}</Link>)}</nav>
    </div>
  );
}

export type TenantStatementData = { contracts: { contract_id: number; contract_number: string; contract_status: string; start_date: string; end_date: string; annual_rent: string; payment_frequency: string; property_name: string; property_type: string; location: string; waqf_name: string; days_left: number; summary: { total_due: string; collected: string; remaining: string; overdue: string; overdue_count: number; collection_rate: number }; next_due: { invoice_number: string; due_date: string; remaining: string; status: string } | null; invoices: { invoice_number: string; due_date: string; amount_due: string; amount_paid: string; remaining: string; status: string; days_overdue: number }[]; receipts: { receipt_number: string; payment_date: string; amount_paid: string; payment_method: string }[] }[]; totals: { total_due: string; collected: string; remaining: string; overdue: string; overdue_count: number; collection_rate: number; remaining_full_term: string; contracts_active: number } };
export type BeneficiaryStatementData = { entitlements: { waqf_name: string; channel?: string | null; condition_title?: string | null; share_percentage?: string | null }[]; disbursements: { amount: string; status: string; disbursement_date?: string | null; waqf_name: string }[]; totals: { received: string; pending: string } };

/** بطاقة الرصيد الرئيسية: كم المتبقي على المستأجر الآن، وكم بقي حتى نهاية العقود. */
export function BalanceHero({ name, idMasked, t }: { name: string; idMasked?: string; t: TenantStatementData["totals"] }) {
  const clear = Number(t.remaining) <= 0;
  return (
    <section className={`balance-hero ${clear ? "clear" : Number(t.overdue) > 0 ? "late" : ""}`}>
      <div className="row-between"><div><span className="xs" style={{ color: "#a9b8cc" }}>مرحبًا</span><div className="semibold">{name}</div>{idMasked && <span className="mono xs" style={{ color: "#7f93ad" }}>{idMasked}</span>}</div><Ring value={t.collection_rate} light size={58} /></div>
      <div className="bh-amount"><span>{clear ? "لا توجد مبالغ مستحقة عليك" : "المستحق عليك حتى اليوم"}</span><strong>{clear ? "✓ ذمتك بريئة" : money(t.remaining)}</strong></div>
      {Number(t.overdue) > 0 && <div className="bh-alert"><Icon name="alert" size={15} />منها <b>{money(t.overdue)}</b> متأخرة ({t.overdue_count} قسط) — يرجى المبادرة بالسداد</div>}
      <div className="bh-grid">
        <div><span>المسدد</span><b>{money(t.collected)}</b></div>
        <div><span>المتبقي حتى نهاية العقود</span><b>{money(t.remaining_full_term)}</b></div>
        <div><span>عقود سارية</span><b>{t.contracts_active}</b></div>
      </div>
    </section>
  );
}

export function ContractCard({ c, index = 0 }: { c: TenantStatementData["contracts"][number]; index?: number }) {
  const [open, setOpen] = useState(index === 0);
  const [view, setView] = useState<"installments" | "receipts">("installments");
  const pct = Number(c.summary.total_due) ? (Number(c.summary.collected) / Number(c.summary.total_due)) * 100 : 100;
  return (
    <article className="p-card" style={{ animationDelay: `${index * 70}ms` }}>
      <button className="p-card-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="icon-tile gold"><Icon name={c.property_type === "agricultural" ? "leaf" : c.property_type === "shop" ? "store" : "building"} size={18} /></span>
        <span className="grow"><strong>{c.property_name}</strong><span>{propertyTypes[c.property_type]} · {c.location || c.waqf_name}</span></span>
        <StatusBadge map={contractStatus} value={c.contract_status} />
        <Icon name="chevronDown" size={18} className={open ? "rot" : ""} />
      </button>
      <div className="p-card-sum">
        <div><span>المتبقي</span><b className={Number(c.summary.remaining) > 0 ? "danger-text" : ""}><Money value={c.summary.remaining} /></b></div>
        <div><span>القسط القادم</span><b>{c.next_due ? <><Money value={c.next_due.remaining} /><em>{date(c.next_due.due_date)}</em></> : "—"}</b></div>
        <div><span>ينتهي بعد</span><b>{c.days_left > 0 ? `${c.days_left} يوم` : "منتهٍ"}</b></div>
      </div>
      <Progress value={pct} tone={Number(c.summary.overdue) > 0 ? "danger" : "success"} />
      {open && <div className="p-card-body">
        <div className="p-meta"><span className="mono">{c.contract_number}</span><span>{date(c.start_date)} ← {date(c.end_date)}</span><span><Money value={c.annual_rent} /> سنويًا · {frequencies[c.payment_frequency]}</span></div>
        <div className="seg"><button aria-pressed={view === "installments"} onClick={() => setView("installments")}>الأقساط ({c.invoices.length})</button><button aria-pressed={view === "receipts"} onClick={() => setView("receipts")}>السندات ({c.receipts.length})</button></div>
        {view === "installments" ? <ol className="inst-list">{c.invoices.map((i) => {
          const future = i.due_date > new Date().toISOString().slice(0, 10);
          return <li key={i.invoice_number} className={`inst ${i.status} ${future && i.status === "due" ? "future" : ""}`}><span className="dot" /><span className="grow"><b>{date(i.due_date)}</b><span className="xs muted">{i.status === "partial" ? <>دُفع <Money value={i.amount_paid} /> من <Money value={i.amount_due} /></> : i.days_overdue > 0 ? `متأخر ${i.days_overdue} يومًا` : future ? "قادم" : ""}</span></span><span style={{ textAlign: "end" }}><b><Money value={i.status === "paid" ? i.amount_due : i.remaining} /></b>{future && i.status === "due" ? <div className="xs muted">قادم</div> : <div><StatusBadge map={invoiceStatus} value={i.status} /></div>}</span></li>;
        })}</ol> : c.receipts.length === 0 ? <p className="muted small" style={{ padding: 12 }}>لا توجد سندات بعد.</p> : <ul className="inst-list">{c.receipts.map((r) => <li key={r.receipt_number} className="inst paid"><span className="dot" /><span className="grow"><b className="mono small">{r.receipt_number}</b><span className="xs muted">{date(r.payment_date)} · {paymentMethods[r.payment_method]}</span></span><b><Money value={r.amount_paid} /></b></li>)}</ul>}
      </div>}
    </article>
  );
}

export function TenantStatement({ name, idMasked, data }: { name: string; idMasked?: string; data: TenantStatementData }) {
  return <div className="stack stagger"><BalanceHero name={name} idMasked={idMasked} t={data.totals} />{data.contracts.map((c, i) => <ContractCard key={c.contract_id} c={c} index={i} />)}</div>;
}

export function BeneficiaryStatement({ name, idMasked, data }: { name: string; idMasked?: string; data: BeneficiaryStatementData }) {
  return (
    <div className="stack stagger">
      <section className="balance-hero clear">
        <div><span className="xs" style={{ color: "#a9b8cc" }}>مرحبًا</span><div className="semibold">{name}</div>{idMasked && <span className="mono xs" style={{ color: "#7f93ad" }}>{idMasked}</span>}</div>
        <div className="bh-amount"><span>إجمالي ما استلمته من الريع</span><strong>{money(data.totals.received)}</strong></div>
        <div className="bh-grid" style={{ gridTemplateColumns: "1fr 1fr" }}><div><span>مستحقات معتمدة بانتظار الصرف</span><b>{money(data.totals.pending)}</b></div><div><span>الأوقاف المستحق منها</span><b>{data.entitlements.length}</b></div></div>
      </section>
      <article className="p-card"><div className="p-card-head static"><span className="icon-tile gold"><Icon name="heart" size={18} /></span><span className="grow"><strong>استحقاقاتي</strong><span>وفق شروط الواقفين</span></span></div>
        <ul className="inst-list">{data.entitlements.map((e, i) => <li key={i} className="inst"><span className="dot" /><span className="grow"><b>{e.waqf_name}</b><span className="xs muted">{e.condition_title ?? e.channel ?? ""}</span></span>{e.share_percentage && <Badge tone="gold">{Number(e.share_percentage)}٪ من المصرف</Badge>}</li>)}</ul></article>
      <article className="p-card"><div className="p-card-head static"><span className="icon-tile"><Icon name="coins" size={18} /></span><span className="grow"><strong>سجل الصرف</strong></span></div>
        {data.disbursements.length === 0 ? <p className="muted small" style={{ padding: 16 }}>لم يُصرف لك شيء بعد.</p> : <ul className="inst-list">{data.disbursements.map((d, i) => <li key={i} className={`inst ${d.status === "paid" ? "paid" : "due"}`}><span className="dot" /><span className="grow"><b>{d.waqf_name}</b><span className="xs muted">{d.disbursement_date ? date(d.disbursement_date) : "بانتظار الصرف"}</span></span><span style={{ textAlign: "end" }}><b><Money value={d.amount} /></b><div><StatusBadge map={disbursementStatus} value={d.status} /></div></span></li>)}</ul>}</article>
    </div>
  );
}
