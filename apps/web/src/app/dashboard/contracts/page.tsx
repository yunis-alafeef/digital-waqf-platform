"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { ButtonLink, Money, PageHeader, Progress, Stat, StatusBadge, Tabs } from "@/components/ui";
import { compact, date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { contractStatus, frequencies, propertyTypes } from "@/lib/labels";
import { useSession } from "@/lib/session";

export type Summary = { total_due: string; collected: string; remaining: string; overdue: string; overdue_count: number; collection_rate: number };
export type ContractRow = { contract_id: number; contract_number: string; property_id: number; property_name: string; property_code?: string; property_type: string; waqf_id: number; waqf_name: string; tenant_id: number; tenant_name: string; tenant_phone: string; start_date: string; end_date: string; annual_rent: string; payment_frequency: string; contract_status: string; terms?: string | null; approved_by_name?: string | null; termination_date?: string | null; termination_reason?: string | null; renewed_from_id?: number | null; finance: Summary };

export default function ContractsPage() {
  const router = useRouter();
  const { can } = useSession();
  const [status, setStatus] = useState("");
  const { data, loading, error, refetch } = useQuery<{ data: ContractRow[] }>("/contracts");
  const all = data?.data ?? [];
  const rows = status ? all.filter((c) => c.contract_status === status) : all;
  const active = all.filter((c) => c.contract_status === "active");
  const sum = (k: keyof Summary) => active.reduce((s, c) => s + Number(c.finance[k]), 0);
  return (
    <>
      <PageHeader eyebrow="العقود والإيجارات" title="سجل العقود" description="جميع عقود تأجير أصول الأوقاف، مع موقف السداد لكل عقد حتى اليوم." actions={can("contracts.manage") && <ButtonLink href="/dashboard/contracts/new" variant="primary" icon="plus">عقد جديد</ButtonLink>} />
      <div className="grid grid-4 stagger mb-4">
        <Stat label="عقود سارية" value={active.length} icon="contract" meta={<>{all.filter((c) => c.contract_status === "draft").length} مسودة بانتظار الاعتماد</>} />
        <Stat label="الإيجار السنوي للسارية" value={compact(active.reduce((s, c) => s + Number(c.annual_rent), 0))} unit="ر.ي" icon="coins" />
        <Stat label="المحصل حتى اليوم" value={compact(sum("collected"))} unit="ر.ي" icon="checkCircle" />
        <Stat label="متأخرات العقود" value={compact(sum("overdue"))} unit="ر.ي" icon="alert" dark />
      </div>
      <DataTable rows={rows} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.contract_id} exportName="سجل-العقود"
        filters={<Tabs value={status} onChange={setStatus} items={[{ value: "", label: `الكل (${all.length})` }, ...Object.entries(contractStatus).map(([k, v]) => ({ value: k, label: `${v.label} (${all.filter((c) => c.contract_status === k).length})` }))]} />}
        searchKeys={(r) => `${r.contract_number} ${r.tenant_name} ${r.property_name} ${r.waqf_name}`}
        onRowClick={(r) => router.push(`/dashboard/contracts/${r.contract_id}`)}
        mobileTitle={(r) => r.property_name} mobileBadge={(r) => <StatusBadge map={contractStatus} value={r.contract_status} />}
        empty={{ icon: "contract", title: "لا توجد عقود", description: "ابدأ بتسجيل أول عقد تأجير." }}
        columns={[
          { key: "contract_number", label: "رقم العقد", render: (r) => <span className="mono small">{r.contract_number}</span> },
          { key: "property_name", label: "الأصل", render: (r) => <div><b>{r.property_name}</b><div className="xs muted">{propertyTypes[r.property_type]} · {r.waqf_name}</div></div> },
          { key: "tenant_name", label: "المستأجر" },
          { key: "period", label: "المدة", hideOnMobile: true, value: (r) => `${date(r.start_date)} — ${date(r.end_date)}` },
          { key: "annual_rent", label: "الإيجار السنوي", align: "end", sortable: true, value: (r) => Number(r.annual_rent), render: (r) => <div><Money value={r.annual_rent} /><div className="xs muted">{frequencies[r.payment_frequency]}</div></div> },
          { key: "collection", label: "التحصيل", hideOnMobile: true, value: (r) => r.finance.collection_rate, render: (r) => <div style={{ minWidth: 110 }}><Progress value={r.finance.collection_rate} tone={Number(r.finance.overdue) > 0 ? "danger" : "success"} /><div className="xs muted mt-1">متبقٍ <Money value={r.finance.remaining} /></div></div> },
          { key: "contract_status", label: "الحالة", value: (r) => contractStatus[r.contract_status]?.label, render: (r) => <StatusBadge map={contractStatus} value={r.contract_status} /> },
        ]} />
    </>
  );
}
