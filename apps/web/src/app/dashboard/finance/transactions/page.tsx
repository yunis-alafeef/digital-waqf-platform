"use client";

import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { TransactionModal, type Tx } from "@/components/forms/transaction-modal";
import { Badge, Button, Money, PageHeader, Tabs } from "@/components/ui";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { categoryLabel } from "@/lib/labels";
import { useLookups } from "@/lib/lookups";
import { useSession } from "@/lib/session";

export default function TransactionsPage() {
  const { can } = useSession();
  const lookups = useLookups();
  const [type, setType] = useState("");
  const [waqf, setWaqf] = useState("");
  const [modal, setModal] = useState<{ open: boolean; tx?: Tx | null; type?: "revenue" | "expense" }>({ open: false });
  const { data, loading, error, refetch } = useQuery<{ data: Tx[] }>(`/transactions?${type ? `type=${type}&` : ""}${waqf ? `waqf_id=${waqf}` : ""}`);
  const rows = data?.data ?? [];
  const rev = rows.filter((r) => r.transaction_type === "revenue").reduce((s, r) => s + Number(r.amount), 0);
  const exp = rows.filter((r) => r.transaction_type === "expense").reduce((s, r) => s + Number(r.amount), 0);
  return (
    <>
      <PageHeader eyebrow="المالية" title="الإيرادات والمصروفات" description="دفتر الحركة المالية لكل الأوقاف. معاملات سندات القبض والصرف تُنشأ تلقائيًا ولا تُعدل مباشرة." actions={can("finance.record") && <><Button icon="plus" variant="primary" onClick={() => setModal({ open: true, type: "revenue" })}>إيراد</Button><Button icon="plus" onClick={() => setModal({ open: true, type: "expense" })}>مصروف</Button></>} />
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.transaction_id} exportName="الحركة-المالية"
        filters={<><Tabs value={type} onChange={setType} items={[{ value: "", label: "الكل" }, { value: "revenue", label: "إيرادات" }, { value: "expense", label: "مصروفات" }]} /><select className="select" value={waqf} onChange={(e) => setWaqf(e.target.value)} aria-label="الوقف"><option value="">كل الأوقاف</option>{lookups?.waqfs.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}</select></>}
        mobileTitle={(r) => r.description} mobileBadge={(r) => <b style={{ color: r.transaction_type === "revenue" ? "var(--success)" : "var(--danger)" }}>{r.transaction_type === "revenue" ? "+" : "−"}<Money value={r.amount} /></b>}
        empty={{ icon: "wallet", title: "لا توجد معاملات" }}
        footer={<div className="row gap-3 small wrap"><span>الإيرادات: <b style={{ color: "var(--success)" }}><Money value={rev} /></b></span><span>المصروفات: <b style={{ color: "var(--danger)" }}><Money value={exp} /></b></span><span>الصافي: <b><Money value={rev - exp} /></b></span></div>}
        actions={can("finance.record") ? (r) => !r.payment_id && r.category !== "disbursement" ? <Button size="sm" variant="ghost" icon="edit" onClick={() => setModal({ open: true, tx: r })}>تعديل</Button> : <Badge plain>تلقائي</Badge> : undefined}
        columns={[
          { key: "reference", label: "المرجع", render: (r) => <span className="mono xs">{r.reference}</span> },
          { key: "transaction_date", label: "التاريخ", sortable: true, value: (r) => r.transaction_date, render: (r) => date(r.transaction_date) },
          { key: "description", label: "البيان", render: (r) => <div><b>{r.description}</b><div className="xs muted">{r.waqf_name}{r.property_name ? ` · ${r.property_name}` : ""}</div></div> },
          { key: "category", label: "التصنيف", value: (r) => categoryLabel(r.transaction_type, r.category), render: (r) => <Badge tone={r.transaction_type === "revenue" ? "success" : "danger"}>{categoryLabel(r.transaction_type, r.category)}</Badge> },
          { key: "party_name", label: "الطرف", hideOnMobile: true, value: (r) => r.party_name ?? "—" },
          { key: "amount", label: "المبلغ", align: "end", sortable: true, value: (r) => Number(r.amount), render: (r) => <b style={{ color: r.transaction_type === "revenue" ? "var(--success)" : "var(--danger)" }}>{r.transaction_type === "revenue" ? "+" : "−"}<Money value={r.amount} /></b> },
        ]} />
      {modal.open && <TransactionModal tx={modal.tx} defaultType={modal.type} onClose={() => setModal({ open: false })} onSaved={refetch} />}
    </>
  );
}
