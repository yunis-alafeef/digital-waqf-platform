"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AuthLayout } from "@/components/auth-layout";
import { Icon, Seal } from "@/components/icons";
import { Alert, Button, TextField } from "@/components/ui";
import { get, post } from "@/lib/api";
import { useForm } from "@/lib/hooks";
import { useSession, type SessionUser } from "@/lib/session";

const demoAccounts = [
  { phone: "777000001", label: "مدير النظام", name: "يونس العفيف" },
  { phone: "777000002", label: "موظف الأوقاف", name: "عبدالرحمن الشرعبي" },
  { phone: "777000004", label: "الناظر", name: "الشيخ أحمد المخلافي" },
  { phone: "777000003", label: "المندوب الميداني", name: "نبيل القاضي" },
  { phone: "733100200", label: "مستأجر", name: "فؤاد عبده سعيد" },
  { phone: "771500600", label: "مستفيدة", name: "أمة الرحمن الحكيمي" },
];

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, setUser } = useSession();
  const [show, setShow] = useState(false);
  const [demo, setDemo] = useState(false);
  const form = useForm({ phone: "", password: "" });

  useEffect(() => { get<{ demo: boolean }>("/meta").then((m) => setDemo(m.demo)).catch(() => null); }, []);
  useEffect(() => { if (user) router.replace(user.is_staff ? params.get("next") ?? "/dashboard" : "/portal/me"); }, [user, router, params]);

  const [quick, setQuick] = useState(false);
  const enterAsAdmin = async () => {
    setQuick(true);
    try {
      const { user: u } = await post<{ user: SessionUser }>("/auth/login", { phone: "777000001", password: "Waqf@2026" });
      setUser(u);
      router.replace("/dashboard");
    } catch {
      setQuick(false);
    }
  };

  const submit = () => form.submit(async (v) => {
    const { user: u } = await post<{ user: SessionUser }>("/auth/login", v);
    setUser(u);
  }, (v) => ({ phone: !v.phone ? "أدخل رقم الهاتف" : undefined, password: !v.password ? "أدخل كلمة المرور" : undefined }));

  return (
    <div className="auth-box">
      <div className="row gap-2 mb-4 show-mobile" style={{ display: "none" }}><span className="brand-seal"><Seal /></span></div>
      <span className="badge gold plain mb-4">تسجيل الدخول</span>
      <h2 className="mt-3">مرحبًا بعودتك</h2>
      <p>ادخل برقم الهاتف المسجل وكلمة المرور للوصول إلى لوحة العمل.</p>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        {form.formError && <Alert tone="danger">{form.formError}</Alert>}
        <TextField label="رقم الهاتف" icon="phone" inputMode="tel" autoComplete="tel" placeholder="7XXXXXXXX" dir="ltr" style={{ textAlign: "right" }} {...form.bind("phone")} />
        <div className="field">
          <div className="row-between"><label htmlFor="pw" className="field-label">كلمة المرور</label><button type="button" className="btn btn-ghost btn-sm" onClick={() => setShow((s) => !s)}><Icon name="eye" size={14} />{show ? "إخفاء" : "إظهار"}</button></div>
          <div className="input-icon"><Icon name="lock" size={16} /><input id="pw" className="input" type={show ? "text" : "password"} autoComplete="current-password" aria-invalid={form.errors.password ? true : undefined} value={form.values.password} onChange={(e) => form.set("password", e.target.value)} /></div>
          {form.errors.password && <span className="field-error"><Icon name="alert" size={13} />{form.errors.password}</span>}
        </div>
        <Button type="submit" variant="primary" size="lg" block loading={form.submitting} icon="arrowLeft">دخول</Button>
      </form>
      {demo && (
        <div className="stack mt-4">
          <div className="divider-label small muted center">أو</div>
          <Button type="button" variant="gold" size="lg" block loading={quick} icon="dashboard" onClick={() => void enterAsAdmin()}>دخول مباشر إلى لوحة التحكم كمدير</Button>
          <p className="center small subtle">وضع العرض التجريبي — بيانات تجريبية دون قاعدة بيانات</p>
        </div>
      )}
      <p className="center small muted mt-4">ليس لديك حساب؟ <Link href="/register" className="gold semibold">أنشئ حساب مستأجر أو مستفيد</Link></p>
      <p className="center small muted mt-2"><Link href="/portal/inquiry" className="semibold">استعلام سريع بدون حساب ←</Link></p>
      {demo && (
        <div className="demo-accounts">
          <strong>حسابات العرض التجريبي — كلمة المرور: <span className="mono">Waqf@2026</span></strong>
          {demoAccounts.map((a) => (
            <button key={a.phone} type="button" onClick={() => { form.set("phone", a.phone); form.set("password", "Waqf@2026"); }}>
              <span><b>{a.label}</b> <span className="muted">— {a.name}</span></span><span className="mono subtle">{a.phone}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return <AuthLayout><Suspense><LoginForm /></Suspense></AuthLayout>;
}
