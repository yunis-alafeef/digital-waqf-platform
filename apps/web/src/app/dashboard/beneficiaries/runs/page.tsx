"use client";

import { useRouter } from "next/navigation";
import { DataTable } from "@/components/data-table";
import { ButtonLink, Money, PageHeader, StatusBadge } from "@/components/ui";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { runStatus } from "@/lib/labels";
import { useSession } from "@/lib/session";

export type Run = { run_id: number; run_number: string; waqf_id: number; waqf_name: string; period_start: string; period_end: string; available_amount: string; allocated_amount: string; status: string; computed_by: string; computed_by_name: string; approved_by_name?: string | null; approved_at?: string | null; created_at: string; warnings?: string[] };

export default function RunsPage() {
  const router = useRouter();
  const { can } = useSession();
  const { data, loading, error, refetch } = useQuery<{ data: Run[] }>("/distribution/runs");
  return (
    <>
      <PageHeader eyebrow="المصارف والاستحقاق" title="كشوف التوزيع" description="كل كشف يُحتسب ثم يعتمده الناظر (مع فصل المهام: لا يعتمد من احتسب)، وبعد الاعتماد تصدر أوامر الصرف." actions={can("distribution.compute") && <ButtonLink href="/dashboard/beneficiaries/distribution" variant="primary" icon="split">احتساب جديد</ButtonLink>} />
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.run_id} exportName="كشوف-التوزيع"
        onRowClick={(r) => router.push(`/dashboard/beneficiaries/runs/${r.run_id}`)}
        mobileTitle={(r) => r.waqf_name} mobileBadge={(r) => <StatusBadge map={runStatus} value={r.status} />}
        empty={{ icon: "split", title: "لا توجد كشوف توزيع بعد" }}
        columns={[
          { key: "run_number", label: "رقم الكشف", render: (r) => <span className="mono small">{r.run_number}</span> },
          { key: "waqf_name", label: "الوقف", render: (r) => <b>{r.waqf_name}</b> },
          { key: "period", label: "الفترة", value: (r) => `${date(r.period_start)} — ${date(r.period_end)}` },
          { key: "allocated_amount", label: "الموزع", align: "end", render: (r) => <Money value={r.allocated_amount} /> },
          { key: "computed_by_name", label: "احتسبه", hideOnMobile: true },
          { key: "approved_by_name", label: "اعتمده", hideOnMobile: true, value: (r) => r.approved_by_name ?? "—" },
          { key: "status", label: "الحالة", value: (r) => runStatus[r.status]?.label, render: (r) => <StatusBadge map={runStatus} value={r.status} /> },
        ]} />
    </>
  );
}
