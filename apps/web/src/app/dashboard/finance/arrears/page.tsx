"use client";

import { DataTable } from "@/components/data-table";
import { ReportHead } from "@/components/sheet";
import { Badge, Button, Money, PageHeader, Stat } from "@/components/ui";
import { compact } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import type { Summary } from "../../contracts/page";

type Row = Summary & { tenant_id: number; tenant_name: string; tenant_phone: string; contracts: string[]; max_days_overdue: number };

export default function ArrearsPage() {
  const { data, loading, error, refetch } = useQuery<{ data: Row[]; summary: Summary }>("/finance/arrears");
  const s = data?.summary;
  return (
    <>
      <PageHeader eyebrow="المالية" title="كشف المتأخرات" description="المتبقي على كل مستأجر حتى اليوم، مرتبًا حسب قيمة المتأخر." actions={<Button icon="print" onClick={() => window.print()}>طباعة الكشف</Button>} />
      <div className="print-only"><ReportHead title="كشف متأخرات المستأجرين" subtitle="المستحق حتى تاريخه" /></div>
      {s && <div className="grid grid-4 stagger mb-4">
        <Stat label="المستحق حتى اليوم" value={compact(s.total_due)} unit="ر.ي" icon="invoice" />
        <Stat label="المحصل" value={compact(s.collected)} unit="ر.ي" icon="checkCircle" />
        <Stat label="المتبقي" value={compact(s.remaining)} unit="ر.ي" icon="clock" />
        <Stat label="المتأخر" value={compact(s.overdue)} unit="ر.ي" icon="alert" dark meta={<>نسبة التحصيل {s.collection_rate}٪</>} />
      </div>}
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.tenant_id} exportName="كشف-المتأخرات" pageSize={50}
        mobileTitle={(r) => r.tenant_name} mobileBadge={(r) => <b style={{ color: "var(--danger)" }}><Money value={r.remaining} /></b>}
        empty={{ icon: "checkCircle", title: "لا توجد متأخرات", description: "جميع المستأجرين ملتزمون بالسداد." }}
        columns={[
          { key: "tenant_name", label: "المستأجر", render: (r) => <div><b>{r.tenant_name}</b><div className="xs muted mono">{r.tenant_phone}</div></div> },
          { key: "contracts", label: "العقود", value: (r) => r.contracts.join("، "), render: (r) => <span className="mono xs">{r.contracts.join("، ")}</span> },
          { key: "total_due", label: "المستحق", align: "end", render: (r) => <Money value={r.total_due} /> },
          { key: "collected", label: "المحصل", align: "end", render: (r) => <Money value={r.collected} /> },
          { key: "remaining", label: "المتبقي", align: "end", sortable: true, value: (r) => Number(r.remaining), render: (r) => <b style={{ color: "var(--danger)" }}><Money value={r.remaining} /></b> },
          { key: "max_days_overdue", label: "أقدم تأخير", sortable: true, render: (r) => r.max_days_overdue ? <Badge tone={r.max_days_overdue > 90 ? "danger" : "warning"}>{r.max_days_overdue} يوم</Badge> : "—" },
        ]} />
    </>
  );
}
