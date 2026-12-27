import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const { count } = await supabase.from("waqfs").select("waqf_id", { count: "exact", head: true });
  return (
    <main className="shell">
      <section className="hero">
        <div>
          <p className="eyebrow">منصة وقف الرقمية</p>
          <h1>إدارة الوقف تبدأ من سجل موثوق.</h1>
          <p className="lede">أساس برمجي قابل للتوسع لحصر الممتلكات الوقفية، توثيقها، وربطها بالخرائط والوثائق.</p>
        </div>
        <div className="status-card"><span className="status-dot" /><div><strong>قاعدة البيانات متصلة</strong><span>{count ?? 0} أوقاف مسجلة حاليًا</span></div></div>
      </section>
      <section className="module-grid" aria-label="وحدات المنصة">
        {[["الأوقاف والأصول", "سجل مركزي للممتلكات والحصر الجغرافي"], ["الوثائق وOCR", "أرشفة آمنة مع مراجعة النص المستخرج"], ["العقود والتحصيل", "إدارة الإيجارات والفواتير والمدفوعات"], ["الطلبات والخدمات", "دورة طلبات واضحة برقم مرجعي"]].map(([title, description]) => (
          <article className="module-card" key={title}><h2>{title}</h2><p>{description}</p><span>قيد التهيئة</span></article>
        ))}
      </section>
    </main>
  );
}
