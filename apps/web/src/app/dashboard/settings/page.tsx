"use client";

import { Badge, Button, Card, PageHeader, TextField } from "@/components/ui";
import { useOverlay } from "@/components/overlay";
import { patch, post } from "@/lib/api";
import { useForm } from "@/lib/hooks";
import { useSession } from "@/lib/session";
import { initials } from "@/lib/format";

export default function SettingsPage() {
  const { user, setUser } = useSession();
  const { toast } = useOverlay();
  const profile = useForm({ full_name: user?.full_name ?? "", phone: user?.phone ?? "", email: user?.email ?? "" });
  const pw = useForm({ current_password: "", new_password: "", confirm: "" });
  if (!user) return null;
  return (
    <>
      <PageHeader eyebrow="الحساب" title="الملف الشخصي" />
      <div className="grid split-side" style={{ gridTemplateColumns: "300px minmax(0,1fr)", alignItems: "start" }}>
        <Card><div className="stack-sm" style={{ justifyItems: "center", textAlign: "center" }}><span className="avatar" style={{ width: 72, height: 72, fontSize: "1.3rem" }}>{initials(user.full_name)}</span><b>{user.full_name}</b><Badge tone="info">{user.role_label}</Badge><span className="xs muted">{user.permissions.length} صلاحية</span></div></Card>
        <div className="stack">
          <Card title="البيانات الأساسية"><form className="stack" onSubmit={(e) => { e.preventDefault(); void profile.submit(async (v) => { const r = await patch<{ user: typeof user }>("/auth/me", v); setUser(r.user); toast({ tone: "success", title: "تم حفظ البيانات" }); }); }} noValidate>
            <div className="form-grid"><TextField label="الاسم الكامل" required {...profile.bind("full_name")} /><TextField label="رقم الهاتف" required inputMode="tel" {...profile.bind("phone")} /><TextField label="البريد الإلكتروني" type="email" {...profile.bind("email")} /></div>
            <div><Button type="submit" variant="primary" loading={profile.submitting}>حفظ</Button></div>
          </form></Card>
          <Card title="كلمة المرور"><form className="stack" onSubmit={(e) => { e.preventDefault(); void pw.submit(async (v) => { await post("/auth/password", { current_password: v.current_password, new_password: v.new_password }); pw.reset(); toast({ tone: "success", title: "تم تغيير كلمة المرور" }); }, (v) => ({ confirm: v.confirm !== v.new_password ? "كلمتا المرور غير متطابقتين" : undefined })); }} noValidate>
            <div className="form-grid"><TextField label="الحالية" type="password" autoComplete="current-password" {...pw.bind("current_password")} /><TextField label="الجديدة" type="password" autoComplete="new-password" hint="8 أحرف على الأقل، حرف ورقم" {...pw.bind("new_password")} /><TextField label="تأكيد الجديدة" type="password" autoComplete="new-password" {...pw.bind("confirm")} /></div>
            <div><Button type="submit" loading={pw.submitting} icon="lock">تغيير كلمة المرور</Button></div>
          </form></Card>
        </div>
      </div>
    </>
  );
}
