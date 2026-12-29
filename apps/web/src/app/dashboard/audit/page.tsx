"use client";

import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { Modal } from "@/components/overlay";
import { Alert, Badge, Button, PageHeader } from "@/components/ui";
import { date } from "@/lib/format";
import { useQuery } from "@/lib/hooks";

type Log = { log_id: number; user_id?: string | null; actor_name: string; action_type: string; target_table: string; record_id?: string | null; old_value?: unknown; new_value?: unknown; created_at: string; request_id?: string | null; entry_hash?: string };
const actions: Record<string, string> = { create: "إنشاء", update: "تعديل", archive: "أرشفة", restore: "استعادة", activate: "اعتماد", renew: "تجديد", terminate: "إنهاء", issue_receipt: "سند قبض", approve: "اعتماد", pay: "صرف", status_change: "تغيير حالة", add_note: "ملاحظة", register: "تسجيل حساب", login: "دخول", suspend: "تعليق", reactivate: "تفعيل", review: "مراجعة", upload: "رفع", update_profile: "تحديث الملف", dispatch_alerts: "إرسال تنبيهات", compute: "احتساب", survey: "مسح ميداني" };
const tables: Record<string, string> = { waqfs: "الأوقاف", waqifs: "الواقفون", properties: "الأصول", gis_parcels: "الحدود", documents: "الوثائق", lease_contracts: "العقود", tenants: "المستأجرون", payments: "سندات القبض", financial_transactions: "المعاملات", beneficiaries: "المستفيدون", waqif_conditions: "الشروط", waqf_beneficiaries: "الاستحقاقات", distribution_runs: "التوزيع", disbursements: "الصرف", service_requests: "الطلبات", users: "الحسابات", encroachments: "التعديات" };

export default function AuditPage() {
  const [table, setTable] = useState("");
  const [view, setView] = useState<Log | null>(null);
  const { data, loading, error, refetch } = useQuery<{ data: Log[] }>(`/audit${table ? `?table=${table}` : ""}`);
  const verify = useQuery<{ data: { valid: boolean; broken_at: number | null; checked: number } }>("/audit/verify");
  const v = verify.data?.data;
  return (
    <>
      <PageHeader eyebrow="الإدارة" title="سجل التدقيق" description="كل عملية إنشاء أو تعديل أو اعتماد مسجلة بالقيم قبل وبعد، في سلسلة مترابطة بالبصمات تكشف أي عبث بالسجل." actions={<Button icon="shield" loading={verify.loading} onClick={verify.refetch}>التحقق من السلامة</Button>} />
      {v && <div className="mb-4"><Alert tone={v.valid ? "success" : "danger"} title={v.valid ? "سلسلة السجل سليمة" : "تم اكتشاف خلل في السلسلة"}>{v.valid ? `تم التحقق من ${v.checked} قيدًا دون أي تعديل خارج النظام.` : `أول قيد مختل: #${v.broken_at}`}</Alert></div>}
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.log_id} exportName="سجل-التدقيق" pageSize={25}
        filters={<select className="select" value={table} onChange={(e) => setTable(e.target.value)} aria-label="الجدول"><option value="">كل السجلات</option>{Object.entries(tables).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
        onRowClick={setView}
        mobileTitle={(r) => `${actions[r.action_type] ?? r.action_type} — ${tables[r.target_table] ?? r.target_table}`} mobileBadge={(r) => <span className="xs muted">{date(r.created_at, true)}</span>}
        empty={{ icon: "history", title: "لا توجد قيود" }}
        columns={[
          { key: "log_id", label: "#", render: (r) => <span className="mono xs">{r.log_id}</span> },
          { key: "created_at", label: "الوقت", value: (r) => date(r.created_at, true) },
          { key: "actor_name", label: "المستخدم", render: (r) => <b>{r.actor_name}</b> },
          { key: "action_type", label: "العملية", value: (r) => actions[r.action_type] ?? r.action_type, render: (r) => <Badge tone={["archive", "terminate", "suspend"].includes(r.action_type) ? "danger" : ["create", "activate", "approve"].includes(r.action_type) ? "success" : "neutral"}>{actions[r.action_type] ?? r.action_type}</Badge> },
          { key: "target_table", label: "السجل", value: (r) => `${tables[r.target_table] ?? r.target_table} ${r.record_id ?? ""}`, render: (r) => <span className="small">{tables[r.target_table] ?? r.target_table} <span className="mono xs muted">#{r.record_id ?? "—"}</span></span> },
        ]} />
      {view && <Modal open onClose={() => setView(null)} size="lg" title={`قيد #${view.log_id} — ${actions[view.action_type] ?? view.action_type}`} description={`${view.actor_name} · ${date(view.created_at, true)}`} icon="history">
        <div className="grid grid-2" style={{ gap: 12 }}>
          <div><div className="small muted mb-2">قبل</div><pre className="json-box">{view.old_value ? JSON.stringify(view.old_value, null, 2) : "—"}</pre></div>
          <div><div className="small muted mb-2">بعد</div><pre className="json-box">{view.new_value ? JSON.stringify(view.new_value, null, 2) : "—"}</pre></div>
        </div>
        {view.entry_hash && <div className="xs muted mt-3">البصمة: <span className="mono">{view.entry_hash}</span></div>}
      </Modal>}
    </>
  );
}
