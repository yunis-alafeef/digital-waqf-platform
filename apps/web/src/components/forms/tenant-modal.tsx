"use client";

import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { TextField } from "@/components/ui";
import { patch, post } from "@/lib/api";
import { useForm } from "@/lib/hooks";
import { invalidateLookups } from "@/lib/lookups";

export type Tenant = { tenant_id: number; full_name: string; national_id_or_cr: string; phone: string; contracts_count?: number; active_contracts?: number; user_id?: string | null; created_at?: string };

export function TenantModal({ tenant, onClose, onSaved }: { tenant?: Tenant | null; onClose: () => void; onSaved?: (t: Tenant) => void }) {
  const { toast } = useOverlay();
  const form = useForm({ full_name: tenant?.full_name ?? "", national_id_or_cr: tenant?.national_id_or_cr ?? "", phone: tenant?.phone ?? "" });
  const submit = () => form.submit(async (v) => {
    const { data } = tenant ? await patch<{ data: Tenant }>(`/tenants/${tenant.tenant_id}`, v) : await post<{ data: Tenant }>("/tenants", v);
    invalidateLookups();
    toast({ tone: "success", title: tenant ? "تم تحديث بيانات المستأجر" : "تمت إضافة المستأجر" });
    onSaved?.(data); onClose();
  }, (x) => ({ full_name: x.full_name.trim().length < 3 ? "الاسم مطلوب" : undefined, national_id_or_cr: x.national_id_or_cr.trim().length < 5 ? "رقم الهوية أو السجل مطلوب" : undefined, phone: !/^(7[01378]\d{7}|0\d{6,8})$/.test(x.phone.trim()) ? "رقم هاتف يمني صحيح مثل 77xxxxxxx" : undefined }));
  return (
    <Modal open onClose={onClose} title={tenant ? "تعديل مستأجر" : "مستأجر جديد"} description="فرد أو جهة تستأجر أصلًا وقفيًا" icon="user" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel="حفظ" />}>
      <div className="stack">
        <TextField label="الاسم الكامل أو اسم الجهة" required autoFocus {...form.bind("full_name")} />
        <div className="form-grid">
          <TextField label="رقم الهوية / السجل التجاري" required inputMode="numeric" {...form.bind("national_id_or_cr")} />
          <TextField label="رقم الهاتف" required inputMode="tel" placeholder="77xxxxxxx" icon="phone" {...form.bind("phone")} />
        </div>
      </div>
    </Modal>
  );
}
