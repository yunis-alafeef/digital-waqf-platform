"use client";

import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { WaqifModal, type Waqif } from "@/components/forms/waqif-modal";
import { Button, PageHeader } from "@/components/ui";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { useSession } from "@/lib/session";

type Row = Waqif & { waqfs_count: number };

export default function WaqifsPage() {
  const { can } = useSession();
  const { data, loading, error, refetch } = useQuery<{ data: Row[] }>("/waqifs");
  const [modal, setModal] = useState<{ open: boolean; row?: Row | null }>({ open: false });
  return (
    <>
      <PageHeader eyebrow="الأوقاف والأصول" title="الواقفون" description="أصحاب الأوقاف الأصليون؛ تُربط بهم الأوقاف والشروط." actions={can("waqfs.create") && <Button variant="primary" icon="plus" onClick={() => setModal({ open: true })}>إضافة واقف</Button>} />
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.waqif_id} exportName="الواقفون"
        onRowClick={can("waqfs.update") ? (r) => setModal({ open: true, row: r }) : undefined}
        mobileTitle={(r) => r.full_name}
        empty={{ icon: "user", title: "لا يوجد واقفون مسجلون" }}
        columns={[
          { key: "full_name", label: "اسم الواقف", sortable: true, render: (r) => <b>{r.full_name}</b> },
          { key: "national_id", label: "رقم الهوية", render: (r) => <span className="mono small">{r.national_id ?? "—"}</span> },
          { key: "phone", label: "الهاتف", render: (r) => <span className="mono small">{r.phone ?? "—"}</span>, hideOnMobile: true },
          { key: "waqf_date", label: "تاريخ الوقف", value: (r) => date(r.waqf_date) },
          { key: "waqfs_count", label: "عدد الأوقاف", align: "center", sortable: true },
        ]} />
      {modal.open && <WaqifModal open initial={modal.row} onClose={() => setModal({ open: false })} onSaved={refetch} />}
    </>
  );
}
