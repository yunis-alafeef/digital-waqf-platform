"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthLayout } from "@/components/auth-layout";
import { Alert, Button, Choice, TextField } from "@/components/ui";
import { post } from "@/lib/api";
import { useForm } from "@/lib/hooks";
import { useSession, type SessionUser } from "@/lib/session";

export default function RegisterPage() {
  const router = useRouter();
  const { setUser } = useSession();
  const form = useForm({ full_name: "", phone: "", national_id: "", email: "", account_type: "tenant", password: "", confirm_password: "" });
  const pw = form.values.password;
  const rules = [{ ok: pw.length >= 8, label: "8 أحرف" }, { ok: /[A-Za-z]/.test(pw), label: "حرف" }, { ok: /\d/.test(pw), label: "رقم" }];

  const submit = () => form.submit(async (v) => {
    const { user } = await post<{ user: SessionUser }>("/auth/register", v);
    setUser(user);
    router.replace("/portal/me");
  }, (v) => ({
    full_name: v.full_name.trim().length < 3 ? "الاسم الكامل مطلوب" : undefined,
    phone: !/^(7[01378]\d{7})$/.test(v.phone) ? "رقم جوال يمني صحيح (9 أرقام يبدأ بـ 7)" : undefined,
    confirm_password: v.password !== v.confirm_password ? "كلمتا المرور غير متطابقتين" : undefined,
  }));

  return (
    <AuthLayout>
      <div className="auth-box" style={{ width: "min(100%, 480px)" }}>
        <span className="badge gold plain">حساب جديد</span>
        <h2 className="mt-3">إنشاء حساب</h2>
        <p>للمستأجرين والمستفيدين: تابع عقودك ومستحقاتك وطلباتك. سيُربط حسابك بسجلك لدى الإدارة عبر رقم الهاتف.</p>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
          {form.formError && <Alert tone="danger">{form.formError}</Alert>}
          <div className="choice-grid">
            <Choice name="type" value="tenant" checked={form.values.account_type === "tenant"} onChange={(v) => form.set("account_type", v)} title="مستأجر" description="عقود وأقساط وسندات" icon="contract" />
            <Choice name="type" value="beneficiary" checked={form.values.account_type === "beneficiary"} onChange={(v) => form.set("account_type", v)} title="مستفيد" description="استحقاقات وصرف" icon="heart" />
          </div>
          <TextField label="الاسم الكامل" required autoComplete="name" {...form.bind("full_name")} />
          <div className="form-grid">
            <TextField label="رقم الهاتف" required inputMode="tel" dir="ltr" placeholder="7XXXXXXXX" {...form.bind("phone")} />
            <TextField label="رقم الهوية" hint="اختياري — يسرّع الربط" inputMode="numeric" dir="ltr" {...form.bind("national_id")} />
          </div>
          <TextField label="البريد الإلكتروني" hint="اختياري" type="email" dir="ltr" {...form.bind("email")} />
          <div className="form-grid">
            <TextField label="كلمة المرور" required type="password" autoComplete="new-password" {...form.bind("password")} />
            <TextField label="تأكيد كلمة المرور" required type="password" autoComplete="new-password" {...form.bind("confirm_password")} />
          </div>
          <div className="row gap-2 wrap">{rules.map((r) => <span key={r.label} className={`badge ${r.ok ? "success" : ""}`}>{r.label}</span>)}</div>
          <Button type="submit" variant="primary" size="lg" block loading={form.submitting}>إنشاء الحساب</Button>
        </form>
        <p className="center small muted mt-4">لديك حساب؟ <Link href="/login" className="gold semibold">تسجيل الدخول</Link></p>
      </div>
    </AuthLayout>
  );
}
