import { fromMinor, toMinor, sumMinor, type Minor } from "./money.js";

export type InvoiceStatus = "due" | "paid" | "overdue" | "partial";
export type PaymentFrequency = "monthly" | "quarterly" | "semiannual" | "annual";

export const frequencyMonths: Record<PaymentFrequency, number> = { monthly: 1, quarterly: 3, semiannual: 6, annual: 12 };

export interface InvoiceLike { invoice_id: number; contract_id: number; due_date: string; amount_due: unknown }
export interface PaymentLike { invoice_id: number; amount_paid: unknown }

export interface InvoiceBalance {
  invoice_id: number;
  contract_id: number;
  due_date: string;
  amount_due: string;
  amount_paid: string;
  remaining: string;
  status: InvoiceStatus;
  days_overdue: number;
}

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export function invoiceBalance(invoice: InvoiceLike, payments: PaymentLike[], today: string): InvoiceBalance {
  const due = toMinor(invoice.amount_due);
  const paid = sumMinor(payments.filter((p) => p.invoice_id === invoice.invoice_id).map((p) => toMinor(p.amount_paid)));
  const remaining = Math.max(due - paid, 0);
  const late = invoice.due_date < today;
  const status: InvoiceStatus = remaining === 0 ? "paid" : late ? "overdue" : paid > 0 ? "partial" : "due";
  return {
    invoice_id: invoice.invoice_id,
    contract_id: invoice.contract_id,
    due_date: invoice.due_date,
    amount_due: fromMinor(due),
    amount_paid: fromMinor(paid),
    remaining: fromMinor(remaining),
    status,
    days_overdue: remaining > 0 && late ? daysBetween(invoice.due_date, today) : 0,
  };
}

export interface CollectionSummary { total_due: string; collected: string; remaining: string; overdue: string; overdue_count: number; collection_rate: number }

export function summarize(balances: InvoiceBalance[]): CollectionSummary {
  const due = sumMinor(balances.map((b) => toMinor(b.amount_due)));
  const collected = sumMinor(balances.map((b) => toMinor(b.amount_paid)));
  const overdueItems = balances.filter((b) => b.status === "overdue");
  return {
    total_due: fromMinor(due),
    collected: fromMinor(collected),
    remaining: fromMinor(due - collected),
    overdue: fromMinor(sumMinor(overdueItems.map((b) => toMinor(b.remaining)))),
    overdue_count: overdueItems.length,
    collection_rate: due === 0 ? 0 : Math.round((collected / due) * 1000) / 10,
  };
}

function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return isoDate(target);
}

/** جدول الدفعات الدوري لعقد: كل دفعة تُستحق في بداية فترتها، والأخيرة تمتص فروق التقريب. */
export function buildSchedule(contract: { start_date: string; end_date: string; annual_rent: unknown; payment_frequency: PaymentFrequency }): { due_date: string; amount_due: string }[] {
  const months = frequencyMonths[contract.payment_frequency];
  const annual = toMinor(contract.annual_rent);
  const dates: string[] = [];
  for (let cursor = contract.start_date; cursor < contract.end_date; cursor = addMonths(cursor, months)) dates.push(cursor);
  if (dates.length === 0) return [];
  const totalMonths = Math.max(1, Math.round(daysBetween(contract.start_date, contract.end_date) / 30.4375));
  const total: Minor = Math.round((annual * totalMonths) / 12);
  const per = Math.floor(total / dates.length);
  return dates.map((due_date, index) => ({ due_date, amount_due: fromMinor(index === dates.length - 1 ? total - per * (dates.length - 1) : per) }));
}
