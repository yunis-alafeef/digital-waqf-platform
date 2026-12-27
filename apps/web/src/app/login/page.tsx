import LoginForm from "./login-form";

export const metadata = {
  title: "تسجيل الدخول | منصة وقف الرقمية",
};

export default function LoginPage() {
  return (
    <main className="auth-page">
      <section className="auth-brand-panel" aria-label="عن المنصة">
        <div className="brand-mark" aria-hidden="true">و</div>
        <p className="auth-eyebrow">منصة وقف الرقمية</p>
        <h1>سجل واحد يحفظ أثر الوقف.</h1>
        <p>
          منصة موثوقة لإدارة الأوقاف والممتلكات والوثائق والعقود، مع وصول واضح لكل
          مستخدم حسب دوره.
        </p>
        <div className="auth-note">
          <span className="status-dot" aria-hidden="true" />
          <span>بيئة تشغيل آمنة ومهيأة للعمل المؤسسي</span>
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand">
            <div className="brand-mark small" aria-hidden="true">و</div>
            <span>منصة وقف الرقمية</span>
          </div>
          <p className="form-kicker">مرحبًا بعودتك</p>
          <h2>تسجيل الدخول</h2>
          <p className="form-description">أدخل بيانات حسابك للوصول إلى لوحة المنصة.</p>
          <LoginForm />
          <p className="form-footer">تحتاج إلى حساب؟ تواصل مع مدير النظام.</p>
        </div>
      </section>
    </main>
  );
}
