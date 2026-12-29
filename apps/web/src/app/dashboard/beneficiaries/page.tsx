"use client";

import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { Badge, Button, Money, PageHeader, SelectField, Stat, Switch, TextField } from "@/components/ui";
import { patch, post } from "@/lib/api";
import { compact } from "@/lib/format";
import { useForm, useQuery } from "@/lib/hooks";
import { invalidateLookups, useLookups } from "@/lib/lookups";
import { useSession } from "@/lib/session";

type Row = { beneficiary_id: number; full_name: string; category: string; national_id?: string | null; phone?: string | null; bank_iban?: string | null; is_active: boolean; user_id?: string | null; waqfs: string[]; entitlements_count: number; total_received: string };
const categories = ["فقير", "أرملة", "يتيم", "طالب علم", "إمام مسجد", "مؤذن", "معلم قرآن", "ذرية الواقف", "جهة خيرية", "أخرى"];

export default function BeneficiariesPage() {
  const { can } = useSession();
  const { data, loading, error, refetch } = useQuery<{ data: Row[] }>("/beneficiaries");
  const [modal, setModal] = useState<{ open: boolean; row?: Row }>({ open: false });
  const rows = data?.data ?? [];
  return (
    <>
      <PageHeader eyebrow="المصارف والاستحقاق" title="سجل المستفيدين" description="الأشخاص والجهات المستحقة لريع الأوقاف وفق شروط الواقفين." actions={can("beneficiaries.manage") && <Button variant="primary" icon="plus" onClick={() => setModal({ open: true })}>إضافة مستفيد</Button>} />
      <div className="grid grid-4 stagger mb-4">
        <Stat label="المستفيدون" value={rows.length} icon="heart" />
        <Stat label="نشطون" value={rows.filter((r) => r.is_active).length} icon="checkCircle" />
        <Stat label="لهم حساب في البوابة" value={rows.filter((r) => r.user_id).length} icon="user" />
        <Stat label="إجمالي المصروف" value={compact(rows.reduce((s, r) => s + Number(r.total_received), 0))} unit="ر.ي" icon="coins" />
      </div>
      <DataTable rows={data?.data} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.beneficiary_id} exportName="المستفيدون"
        onRowClick={can("beneficiaries.manage") ? (r) => setModal({ open: true, row: r }) : undefined}
        mobileTitle={(r) => r.full_name} mobileBadge={(r) => (r.is_active ? <Badge tone="success">نشط</Badge> : <Badge>موقوف</Badge>)}
        empty={{ icon: "heart", title: "لا يوجد مستفيدون" }}
        columns={[
          { key: "full_name", label: "المستفيد", sortable: true, render: (r) => <div><b>{r.full_name}</b><div className="xs muted">{r.category}</div></div> },
          { key: "national_id", label: "الهوية", render: (r) => <span className="mono small">{r.national_id ?? "—"}</span>, hideOnMobile: true },
          { key: "phone", label: "الهاتف", render: (r) => <span className="mono small">{r.phone ?? "—"}</span> },
          { key: "waqfs", label: "الأوقاف", value: (r) => r.waqfs.join("، "), render: (r) => <div className="row wrap gap-1">{r.waqfs.length ? r.waqfs.map((w) => <Badge key={w} plain>{w}</Badge>) : <span className="subtle small">غير مرتبط</span>}</div> },
          { key: "total_received", label: "المصروف له", align: "end", sortable: true, value: (r) => Number(r.total_received), render: (r) => <Money value={r.total_received} /> },
          { key: "is_active", label: "الحالة", value: (r) => (r.is_active ? "نشط" : "موقوف"), render: (r) => (r.is_active ? <Badge tone="success">نشط</Badge> : <Badge>موقوف</Badge>) },
        ]} />
      {modal.open && <BeneficiaryModal row={modal.row} onClose={() => setModal({ open: false })} onSaved={refetch} />}
    </>
  );
}

function BeneficiaryModal({ row, onClose, onSaved }: { row?: Row; onClose: () => void; onSaved: () => void }) {
  const { toast } = useOverlay();
  const lookups = useLookups();
  const [active, setActive] = useState(row?.is_active ?? true);
  const form = useForm({ full_name: row?.full_name ?? "", category: row?.category ?? "", national_id: row?.national_id ?? "", phone: row?.phone ?? "", bank_iban: row?.bank_iban ?? "", waqf_id: "", condition_id: "", share_percentage: "" });
  const conds = (lookups?.conditions ?? []).filter((c) => String(c.waqf_id) === form.values.waqf_id);
  const submit = () => form.submit(async (v) => {
    const base = { full_name: v.full_name, category: v.category, national_id: v.national_id || null, phone: v.phone || null, bank_iban: v.bank_iban.replace(/\s/g, "").toUpperCase() || null, is_active: active };
    if (row) await patch(`/beneficiaries/${row.beneficiary_id}`, base);
    else await post("/beneficiaries", { ...base, ...(v.waqf_id && v.share_percentage ? { waqf_id: Number(v.waqf_id), condition_id: v.condition_id ? Number(v.condition_id) : null, share_percentage: Number(v.share_percentage) } : {}) });
    invalidateLookups();
    toast({ tone: "success", title: row ? "تم تحديث المستفيد" : "تمت إضافة المستفيد", description: v.full_name });
    onSaved(); onClose();
  });
  return (
    <Modal open onClose={onClose} title={row ? "تعديل مستفيد" : "إضافة مستفيد"} icon="heart" size="lg" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel={row ? "حفظ" : "إضافة المستفيد"} />}>
      <div className="form-section">
        <div className="form-section-title"><span>1</span>البيانات الشخصية</div>
        <div className="form-grid">
          <TextField label="الاسم الكامل" required {...form.bind("full_name")} />
          <SelectField label="صفة الاستحقاق" required placeholder="اختر" options={categories.map((c) => ({ value: c, label: c }))} {...form.bind("category")} />
          <TextField label="رقم الهوية" dir="ltr" {...form.bind("national_id")} />
          <TextField label="رقم الهاتف" dir="ltr" hint="يُستخدم لربط حساب البوابة" {...form.bind("phone")} />
          <TextField wrapClass="span-2" label="رقم الحساب البنكي (IBAN)" dir="ltr" placeholder="YE00XXXX…" {...form.bind("bank_iban")} />
          {row && <div className="span-2"><Switch checked={active} onChange={setActive} label="المستفيد نشط ويدخل في كشوف التوزيع" /></div>}
        </div>
      </div>
      {!row && <div className="form-section">
        <div className="form-section-title"><span>2</span>ربط الاستحقاق (اختياري)</div>
        <div className="form-grid">
          <SelectField label="الوقف" placeholder="بدون ربط الآن" options={lookups?.waqfs ?? []} {...form.bind("waqf_id")} />
          <SelectField label="المصرف / الشرط" placeholder="اختر" options={conds} {...form.bind("condition_id")} disabled={!form.values.waqf_id} />
          <TextField label="النسبة من نصيب المصرف" type="number" addon="٪" min={0} max={100} disabled={!form.values.waqf_id} {...form.bind("share_percentage")} />
        </div>
      </div>}
    </Modal>
  );
}
