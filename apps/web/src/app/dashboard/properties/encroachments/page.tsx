"use client";

import Link from "next/link";
import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { EncroachmentModal, type Encroachment } from "@/components/forms/encroachment-modal";
import { Button, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { qs } from "@/lib/api";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { encroachmentStatus, severity } from "@/lib/labels";
import { useSession } from "@/lib/session";

export default function EncroachmentsPage() {
  const { can } = useSession();
  const [status, setStatus] = useState("");
  const { data, loading, error, refetch } = useQuery<{ data: Encroachment[] }>(`/encroachments${qs({ status })}`);
  const all = useQuery<{ data: Encroachment[] }>("/encroachments");
  const [modal, setModal] = useState<{ open: boolean; row?: Encroachment | null }>({ open: false });
  const rows = all.data?.data ?? [];
  return (
    <>
      <PageHeader eyebrow="الأوقاف والأصول" title="التعديات والمخالفات" description="رصد ومتابعة التعديات على الأصول الوقفية حتى معالجتها." actions={can("survey.write") && <Button variant="danger" icon="alert" onClick={() => setModal({ open: true })}>الإبلاغ عن تعدٍ</Button>} />
      <div className="grid grid-4 stagger mb-4">
        <Stat label="إجمالي الحالات" value={rows.length} icon="shield" />
        <Stat label="مفتوحة" value={rows.filter((r) => r.status === "open").length} icon="alert" />
        <Stat label="قيد المتابعة" value={rows.filter((r) => r.status === "under_followup").length} icon="clock" />
        <Stat label="تمت معالجتها" value={rows.filter((r) => r.status === "resolved").length} icon="checkCircle" />
      </div>
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.encroachment_id} exportName="التعديات"
        onRowClick={can("survey.write", "waqfs.update") ? (r) => setModal({ open: true, row: r }) : undefined}
        filters={<select className="select" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">كل الحالات</option>{Object.entries(encroachmentStatus).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>}
        empty={{ icon: "shield", title: "لا توجد حالات" }}
        mobileTitle={(r) => r.title} mobileBadge={(r) => <StatusBadge map={encroachmentStatus} value={r.status} />}
        columns={[
          { key: "code", label: "الرقم", render: (r) => <span className="mono small">{r.code}</span> },
          { key: "title", label: "الحالة", render: (r) => <div><b>{r.title}</b><div className="xs muted truncate" style={{ maxWidth: 320 }}>{r.description}</div></div> },
          { key: "property_name", label: "الأصل", render: (r) => <Link href={`/dashboard/properties/${r.property_id}`} onClick={(e) => e.stopPropagation()} className="small semibold">{r.property_name}</Link> },
          { key: "observed_at", label: "تاريخ الرصد", sortable: true, value: (r) => r.observed_at, render: (r) => date(r.observed_at) },
          { key: "reporter_name", label: "المُبلِّغ", hideOnMobile: true },
          { key: "severity", label: "الخطورة", value: (r) => severity[r.severity]?.label, render: (r) => <StatusBadge map={severity} value={r.severity} /> },
          { key: "status", label: "الحالة", value: (r) => encroachmentStatus[r.status]?.label, render: (r) => <StatusBadge map={encroachmentStatus} value={r.status} /> },
        ]} />
      {modal.open && <EncroachmentModal initial={modal.row} onClose={() => setModal({ open: false })} onSaved={() => { refetch(); all.refetch(); }} />}
    </>
  );
}
