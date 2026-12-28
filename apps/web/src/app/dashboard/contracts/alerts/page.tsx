"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { useOverlay } from "@/components/overlay";
import { Badge, Button, Money, PageHeader, Tabs } from "@/components/ui";
import { ApiError, post } from "@/lib/api";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import type { ContractRow } from "../page";

type Row = ContractRow & { days_left: number; last_alert_at?: string | null };

export default function AlertsPage() {
  const router = useRouter();
  const { can } = useSession();
  const { toast } = useOverlay();
  const [days, setDays] = useState("60");
  const [sending, setSending] = useState(false);
  const { data, loading, error, refetch } = useQuery<{ data: Row[] }>(`/contracts/alerts?days=${days}`);
  const dispatch = async () => {
    setSending(true);
    try { const r = await post<{ sent: number }>("/contracts/alerts/dispatch", { days: Number(days) }); toast({ tone: "success", title: `أُرسلت ${r.sent} تنبيهات`, description: "للموظفين وللمستأجرين أصحاب الحسابات" }); refetch(); }
    catch (e) { toast({ tone: "error", title: "تعذر الإرسال", description: e instanceof ApiError ? e.message : undefined }); }
    finally { setSending(false); }
  };
  return (
    <>
      <PageHeader eyebrow="العقود والإيجارات" title="تنبيهات قرب الانتهاء" description="العقود السارية التي تنتهي خلال الفترة المحددة، لمتابعة التجديد أو الإخلاء في وقته." actions={can("contracts.manage") && <Button variant="gold" icon="send" loading={sending} disabled={!data?.data.length} onClick={dispatch}>إرسال التنبيهات</Button>} />
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.contract_id} exportName="تنبيهات-العقود"
        filters={<Tabs value={days} onChange={setDays} items={[{ value: "30", label: "30 يومًا" }, { value: "60", label: "60 يومًا" }, { value: "90", label: "90 يومًا" }]} />}
        onRowClick={(r) => router.push(`/dashboard/contracts/${r.contract_id}`)}
        mobileTitle={(r) => r.property_name} mobileBadge={(r) => <Badge tone={r.days_left <= 15 ? "danger" : "warning"}>{r.days_left} يوم</Badge>}
        empty={{ icon: "bell", title: "لا توجد عقود تنتهي قريبًا", description: "كل العقود السارية خارج نطاق التنبيه." }}
        columns={[
          { key: "days_left", label: "المتبقي", sortable: true, render: (r) => <Badge tone={r.days_left <= 15 ? "danger" : r.days_left <= 30 ? "warning" : "gold"}>{r.days_left} يوم</Badge> },
          { key: "property_name", label: "الأصل", render: (r) => <div><b>{r.property_name}</b><div className="xs muted">{r.waqf_name}</div></div> },
          { key: "tenant_name", label: "المستأجر", render: (r) => <div>{r.tenant_name}<div className="xs muted mono">{r.tenant_phone}</div></div> },
          { key: "end_date", label: "تاريخ الانتهاء", value: (r) => date(r.end_date) },
          { key: "annual_rent", label: "الإيجار السنوي", align: "end", render: (r) => <Money value={r.annual_rent} /> },
          { key: "last_alert_at", label: "آخر تنبيه", hideOnMobile: true, value: (r) => (r.last_alert_at ? date(r.last_alert_at, true) : "لم يُرسل") },
        ]} />
    </>
  );
}
