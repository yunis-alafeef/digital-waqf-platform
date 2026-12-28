"use client";

import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { TenantModal, type Tenant } from "@/components/forms/tenant-modal";
import { Badge, Button, PageHeader } from "@/components/ui";
import { useQuery } from "@/lib/hooks";
import { useSession } from "@/lib/session";

export default function TenantsPage() {
  const { can } = useSession();
  const [modal, setModal] = useState<{ open: boolean; row?: Tenant | null }>({ open: false });
  const { data, loading, error, refetch } = useQuery<{ data: Tenant[] }>("/tenants");
  return (
    <>
      <PageHeader eyebrow="العقود والإيجارات" title="المستأجرون" description="سجل الأفراد والجهات المستأجرة لأصول الأوقاف." actions={can("contracts.manage") && <Button variant="primary" icon="plus" onClick={() => setModal({ open: true })}>مستأجر جديد</Button>} />
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.tenant_id} exportName="المستأجرون"
        mobileTitle={(r) => r.full_name} mobileBadge={(r) => r.active_contracts ? <Badge tone="success">{r.active_contracts} ساري</Badge> : null}
        empty={{ icon: "users", title: "لا يوجد مستأجرون" }}
        actions={can("contracts.manage") ? (r) => <Button size="sm" variant="ghost" icon="edit" onClick={() => setModal({ open: true, row: r })}>تعديل</Button> : undefined}
        columns={[
          { key: "full_name", label: "الاسم", render: (r) => <b>{r.full_name}</b> },
          { key: "national_id_or_cr", label: "الهوية / السجل", render: (r) => <span className="mono small">{r.national_id_or_cr}</span> },
          { key: "phone", label: "الهاتف", render: (r) => <a className="mono small" href={`tel:${r.phone}`}>{r.phone}</a> },
          { key: "contracts_count", label: "العقود", align: "end", sortable: true },
          { key: "active_contracts", label: "السارية", align: "end", sortable: true },
          { key: "user_id", label: "حساب البوابة", hideOnMobile: true, value: (r) => (r.user_id ? "مرتبط" : "—"), render: (r) => r.user_id ? <Badge tone="info">مرتبط</Badge> : <span className="subtle">—</span> },
        ]} />
      {modal.open && <TenantModal tenant={modal.row} onClose={() => setModal({ open: false })} onSaved={refetch} />}
    </>
  );
}
