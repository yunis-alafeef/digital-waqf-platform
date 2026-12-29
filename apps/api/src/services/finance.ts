import { repo, type Row } from "../data/index.js";
import { buildSchedule, invoiceBalance, summarize, type InvoiceBalance, type PaymentFrequency } from "../domain/finance.js";
import { fromMinor, sumMinor, toMinor } from "../domain/money.js";
import { reference } from "../domain/reference.js";
import { today } from "../http/core.js";

export async function balances(filter?: (invoice: Row) => boolean): Promise<(InvoiceBalance & { invoice_number: string })[]> {
  const [invoices, payments] = await Promise.all([repo.list("invoices"), repo.list("payments")]);
  const now = today();
  return invoices
    .filter((invoice) => !invoice.cancelled_at && (!filter || filter(invoice)))
    .map((invoice) => ({ ...invoiceBalance(invoice as never, payments as never, now), invoice_number: String(invoice.invoice_number ?? reference("invoice", Number(invoice.invoice_id))) }))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
}

export async function contractFinance(contractId: number) {
  const items = await balances((invoice) => Number(invoice.contract_id) === contractId);
  const upToToday = items.filter((item) => item.due_date <= today());
  const next = items.find((item) => item.status !== "paid" && item.due_date > today()) ?? null;
  return { invoices: items, summary: summarize(upToToday), contract_total: summarize(items), next_due: next };
}

export async function generateInvoices(contract: Row) {
  const schedule = buildSchedule({ start_date: String(contract.start_date), end_date: String(contract.end_date), annual_rent: contract.annual_rent, payment_frequency: contract.payment_frequency as PaymentFrequency });
  const created: Row[] = [];
  for (const item of schedule) {
    const row = await repo.insert("invoices", { contract_id: contract.contract_id, due_date: item.due_date, amount_due: item.amount_due });
    const invoice_number = reference("invoice", Number(row.invoice_id), new Date(item.due_date).getFullYear());
    created.push(await repo.update("invoices", Number(row.invoice_id), { invoice_number }));
  }
  return created;
}

export function monthKey(date: string) { return date.slice(0, 7); }

export function monthlySeries(transactions: Row[], months = 12) {
  const now = new Date();
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    keys.push(d.toISOString().slice(0, 7));
  }
  return keys.map((key) => {
    const inMonth = transactions.filter((t) => monthKey(String(t.transaction_date)) === key);
    const revenue = sumMinor(inMonth.filter((t) => t.transaction_type === "revenue").map((t) => toMinor(t.amount)));
    const expense = sumMinor(inMonth.filter((t) => t.transaction_type === "expense").map((t) => toMinor(t.amount)));
    return { month: key, revenue: fromMinor(revenue), expense: fromMinor(expense), net: fromMinor(revenue - expense) };
  });
}

export function totals(transactions: Row[]) {
  const revenue = sumMinor(transactions.filter((t) => t.transaction_type === "revenue").map((t) => toMinor(t.amount)));
  const expense = sumMinor(transactions.filter((t) => t.transaction_type === "expense").map((t) => toMinor(t.amount)));
  return { revenue: fromMinor(revenue), expense: fromMinor(expense), net: fromMinor(revenue - expense) };
}
