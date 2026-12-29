"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { Badge, ButtonLink, PageHeader, StatusBadge, Tabs } from "@/components/ui";
import { relative } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { requestStatus, requestTypes } from "@/lib/labels";

export type Req = { request_id: number; reference_number: string; request_type: string; subject: string; description: string; requester_name: string; requester_phone: string; request_status: string; submitted_at: string; updated_at: string; property_id?: number | null; property_name?: string | null; handler_name?: string | null; attachments_count?: number; requester_user_id?: string | null };

export default function RequestsInbox() {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const { data, loading, error, refetch } = useQuery<{ data: Req[] }>("/requests");
  const all = data?.data ?? [];
  const rows = all.filter((r) => (!status || r.request_status === status) && (!type || r.request_type === type));
  const count = (s: string) => all.filter((r) => r.request_status === s).length;
  return (
    <>
      <PageHeader eyebrow="الخدمات الإلكترونية" title="صندوق الطلبات" description="طلبات المواطنين والمستأجرين من البوابة، ومتابعة معالجتها حتى الإغلاق." actions={<ButtonLink href="/dashboard/requests/new" variant="primary" icon="plus">تسجيل طلب حضوري</ButtonLink>} />
      <DataTable rows={rows} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.request_id} exportName="الطلبات"
        filters={<><Tabs value={status} onChange={setStatus} items={[{ value: "", label: `الكل (${all.length})` }, { value: "new", label: `جديد (${count("new")})` }, { value: "in_review", label: `قيد المراجعة (${count("in_review")})` }, { value: "accepted", label: "مقبول" }, { value: "completed", label: "مكتمل" }, { value: "rejected", label: "مرفوض" }]} />
          <select className="select" value={type} onChange={(e) => setType(e.target.value)} aria-label="نوع الطلب"><option value="">كل الأنواع</option>{Object.entries(requestTypes).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></>}
        onRowClick={(r) => router.push(`/dashboard/requests/${r.request_id}`)}
        mobileTitle={(r) => r.subject} mobileBadge={(r) => <StatusBadge map={requestStatus} value={r.request_status} />}
        empty={{ icon: "inbox", title: "لا توجد طلبات", description: "ستظهر هنا الطلبات المقدمة من البوابة." }}
        columns={[
          { key: "reference_number", label: "المرجع", render: (r) => <span className="mono small">{r.reference_number}</span> },
          { key: "subject", label: "الطلب", render: (r) => <div><b>{r.subject}</b><div className="xs muted">{requestTypes[r.request_type]}{r.property_name ? ` · ${r.property_name}` : ""}{r.attachments_count ? ` · ${r.attachments_count} مرفق` : ""}</div></div> },
          { key: "requester_name", label: "مقدم الطلب", render: (r) => <div>{r.requester_name}<div className="xs muted mono">{r.requester_phone}</div></div> },
          { key: "submitted_at", label: "التقديم", sortable: true, value: (r) => r.submitted_at, render: (r) => <span className="small">{relative(r.submitted_at)}</span> },
          { key: "handler_name", label: "المعالج", hideOnMobile: true, value: (r) => r.handler_name ?? "—" },
          { key: "request_status", label: "الحالة", value: (r) => requestStatus[r.request_status]?.label, render: (r) => <span className="row gap-2"><StatusBadge map={requestStatus} value={r.request_status} />{r.requester_user_id && <Badge plain tone="info">بوابة</Badge>}</span> },
        ]} />
    </>
  );
}
