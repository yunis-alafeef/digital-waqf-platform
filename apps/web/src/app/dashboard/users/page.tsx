"use client";

import { useState } from "react";
import { DataTable } from "@/components/data-table";
import { FormFooter, Modal, useOverlay } from "@/components/overlay";
import { Badge, Button, PageHeader, SelectField, Switch, Tabs, TextField } from "@/components/ui";
import { ApiError, patch, post } from "@/lib/api";
import { initials, relative } from "@/lib/format";
import { useForm, useQuery } from "@/lib/hooks";
import { useSession } from "@/lib/session";

type U = { user_id: string; full_name: string; phone: string; email?: string | null; national_id?: string | null; role: string; role_label: string; is_active: boolean; custom_permissions: string[] | null; permissions: string[]; created_at: string };
type Perms = { catalog: Record<string, string>; roles: { role: string; label: string; permissions: string[] }[] };

export default function UsersPage() {
  const { user: me } = useSession();
  const { toast, confirm } = useOverlay();
  const [tab, setTab] = useState<"staff" | "public">("staff");
  const [modal, setModal] = useState<{ open: boolean; row?: U | null }>({ open: false });
  const { data, loading, error, refetch } = useQuery<{ data: U[] }>("/users");
  const perms = useQuery<Perms>("/users/permissions").data;
  const publicRoles = ["tenant", "beneficiary", "citizen"];
  const rows = (data?.data ?? []).filter((u) => (tab === "public") === publicRoles.includes(u.role));
  const toggle = async (u: U) => {
    const r = await confirm({ title: u.is_active ? `تعليق حساب ${u.full_name}؟` : `إعادة تفعيل ${u.full_name}؟`, description: u.is_active ? "لن يتمكن من الدخول حتى يُعاد تفعيله." : undefined, confirmLabel: u.is_active ? "تعليق" : "تفعيل", danger: u.is_active });
    if (!r.confirmed) return;
    try { await patch(`/users/${u.user_id}`, { is_active: !u.is_active }); toast({ tone: "success", title: u.is_active ? "تم تعليق الحساب" : "تم تفعيل الحساب" }); refetch(); } catch (e) { toast({ tone: "error", title: "تعذر التنفيذ", description: e instanceof ApiError ? e.message : undefined }); }
  };
  return (
    <>
      <PageHeader eyebrow="الإدارة" title="المستخدمون والصلاحيات" description="حسابات الموظفين بأدوارهم، وحسابات المستفيدين من البوابة. يمكن تخصيص صلاحيات أي حساب فوق دوره." actions={<Button variant="primary" icon="plus" onClick={() => setModal({ open: true })}>حساب موظف</Button>} />
      <DataTable rows={rows} loading={loading} error={error} onRetry={refetch} rowKey={(r) => r.user_id} exportName="المستخدمون"
        filters={<Tabs value={tab} onChange={setTab} items={[{ value: "staff", label: "الموظفون" }, { value: "public", label: "حسابات البوابة" }]} />}
        mobileTitle={(r) => r.full_name} mobileBadge={(r) => <Badge tone={r.is_active ? "success" : "danger"}>{r.is_active ? "نشط" : "معلق"}</Badge>}
        empty={{ icon: "users", title: "لا توجد حسابات" }}
        actions={(r) => <div className="row gap-2"><Button size="sm" variant="ghost" icon="edit" onClick={() => setModal({ open: true, row: r })}>تعديل</Button>{r.user_id !== me?.user_id && <Button size="sm" variant="ghost" icon={r.is_active ? "ban" : "restore"} onClick={() => toggle(r)}>{r.is_active ? "تعليق" : "تفعيل"}</Button>}</div>}
        columns={[
          { key: "full_name", label: "الاسم", render: (r) => <div className="row gap-2"><span className="avatar sm">{initials(r.full_name)}</span><div><b>{r.full_name}</b>{r.user_id === me?.user_id && <span className="xs gold"> (أنت)</span>}<div className="xs muted">{r.email ?? ""}</div></div></div> },
          { key: "phone", label: "الهاتف", render: (r) => <span className="mono small">{r.phone}</span> },
          { key: "role_label", label: "الدور", render: (r) => <div><Badge tone="info">{r.role_label}</Badge>{r.custom_permissions && <Badge plain tone="gold">مخصص</Badge>}</div> },
          { key: "permissions", label: "الصلاحيات", hideOnMobile: true, value: (r) => r.permissions.length, render: (r) => <span className="small">{r.permissions.length} صلاحية</span> },
          { key: "created_at", label: "أُنشئ", hideOnMobile: true, value: (r) => relative(r.created_at) },
          { key: "is_active", label: "الحالة", value: (r) => (r.is_active ? "نشط" : "معلق"), render: (r) => <Badge tone={r.is_active ? "success" : "danger"}>{r.is_active ? "نشط" : "معلق"}</Badge> },
        ]} />
      {modal.open && perms && <UserModal perms={perms} row={modal.row} onClose={() => setModal({ open: false })} onSaved={refetch} />}
    </>
  );
}

function UserModal({ perms, row, onClose, onSaved }: { perms: Perms; row?: U | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useOverlay();
  const form = useForm({ full_name: row?.full_name ?? "", phone: row?.phone ?? "", email: row?.email ?? "", national_id: row?.national_id ?? "", role: row?.role ?? "data_entry", password: "" });
  const [custom, setCustom] = useState<string[] | null>(row?.custom_permissions ?? null);
  const roleDefaults = perms.roles.find((r) => r.role === form.values.role)?.permissions ?? [];
  const effective = custom ?? roleDefaults;
  const submit = () => form.submit(async (v) => {
    const body = { ...v, email: v.email || null, national_id: v.national_id || null, custom_permissions: custom };
    if (row) { await patch(`/users/${row.user_id}`, { ...body, password: undefined }); } else await post("/users", body);
    toast({ tone: "success", title: row ? "تم تحديث الحساب" : "تم إنشاء الحساب", description: row ? undefined : "سلّم بيانات الدخول للموظف" });
    onClose(); onSaved();
  }, (x) => ({ full_name: x.full_name.trim().length < 3 ? "الاسم مطلوب" : undefined, password: !row && x.password.length < 8 ? "8 أحرف على الأقل مع رقم وحرف" : undefined }));
  return (
    <Modal open onClose={onClose} size="lg" title={row ? `تعديل ${row.full_name}` : "حساب موظف جديد"} icon="user" onSubmit={() => void submit()} error={form.formError} busy={form.submitting} footer={<FormFooter onCancel={onClose} submitting={form.submitting} submitLabel="حفظ" />}>
      <div className="stack">
        <div className="form-grid">
          <TextField label="الاسم الكامل" required {...form.bind("full_name")} />
          <TextField label="رقم الهاتف (اسم الدخول)" required inputMode="tel" {...form.bind("phone")} />
          <TextField label="البريد الإلكتروني" type="email" {...form.bind("email")} />
          <TextField label="رقم الهوية" {...form.bind("national_id")} />
          <SelectField label="الدور" required options={perms.roles.map((r) => ({ value: r.role, label: r.label }))} {...form.bind("role")} onChange={(e) => { form.set("role", e.target.value); setCustom(null); }} />
          {!row && <TextField label="كلمة المرور المؤقتة" required type="password" autoComplete="new-password" {...form.bind("password")} />}
        </div>
        <div className="field">
          <div className="row-between"><span className="field-label">الصلاحيات</span><Switch checked={custom !== null} onChange={(on) => setCustom(on ? [...roleDefaults] : null)} label="تخصيص فوق الدور" /></div>
          <div className="perm-grid">{Object.entries(perms.catalog).map(([k, label]) => (
            <label key={k} className={`perm ${effective.includes(k) ? "on" : ""}`} aria-disabled={custom === null}>
              <input type="checkbox" checked={effective.includes(k)} disabled={custom === null} onChange={(e) => setCustom((c) => { const base = c ?? roleDefaults; return e.target.checked ? [...base, k] : base.filter((p) => p !== k); })} />
              <span><strong>{label}</strong><span className="mono xs">{k}</span></span>
            </label>))}</div>
        </div>
      </div>
    </Modal>
  );
}
