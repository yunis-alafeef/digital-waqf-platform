"use client";

import Link from "next/link";
import { Icon, Seal, type IconName } from "@/components/icons";
import { ButtonLink } from "@/components/ui";
import { num } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { useSession } from "@/lib/session";

const services: { icon: IconName; title: string; text: string; href: string; cta: string }[] = [
  { icon: "search", title: "استعلام المستأجر والمستفيد", text: "اعرف المتبقي عليك من الإيجار وجدول أقساطك وسنداتك، أو استحقاقك من ريع الوقف — من جوالك وبدون مراجعة.", href: "/portal/inquiry", cta: "استعلم الآن" },
  { icon: "contract", title: "طلب استئجار أصل وقفي", text: "تصفح الأراضي والعقارات الشاغرة وقدّم طلب الاستئجار إلكترونيًا مع مرفقاتك.", href: "/portal/available", cta: "الأصول المتاحة" },
  { icon: "tool", title: "طلبات الصيانة والاستحقاق", text: "أرسل طلب صيانة لعقار تستأجره، أو طلب صرف استحقاق، وتابع حالته خطوة بخطوة.", href: "/portal/request", cta: "قدّم طلبًا" },
  { icon: "alert", title: "الإبلاغ عن تعدٍ", text: "ساهم في حماية أملاك الوقف بالإبلاغ عن أي بناء أو استيلاء على أرض وقفية.", href: "/portal/request?type=report", cta: "أبلغ الآن" },
];

export default function Landing() {
  const { user } = useSession();
  const stats = useQuery<{ waqfs: number; properties: number; districts: number; requests_completed: number }>("/portal/stats").data;
  return (
    <div className="public">
      <header className="public-nav">
        <Link href="/" className="brand"><span className="brand-seal"><Seal /></span><span>منصة الأوقاف الرقمية</span></Link>
        <nav className="hide-mobile"><Link href="/portal/inquiry">الاستعلام</Link><Link href="/portal/available">الأصول المتاحة</Link><Link href="/portal/request">تقديم طلب</Link><Link href="/portal/track">تتبع طلب</Link></nav>
        <div className="end">{user ? <ButtonLink href={user.is_staff ? "/dashboard" : "/portal/me"} variant="gold" size="sm">{user.is_staff ? "لوحة التحكم" : "حسابي"}</ButtonLink> : <><Link href="/register" className="btn btn-sm hide-mobile" style={{ background: "transparent", color: "#fff", borderColor: "rgb(255 255 255 / .2)" }}>حساب جديد</Link><ButtonLink href="/login" variant="gold" size="sm">تسجيل الدخول</ButtonLink></>}</div>
      </header>
      <section className="hero">
        <div className="pattern" />
        <span className="badge badge-gold" style={{ background: "rgb(198 160 79 / .14)", color: "var(--gold-400)", borderColor: "rgb(198 160 79 / .3)" }}>مكتب الأوقاف والإرشاد — محافظة إب</span>
        <h1 style={{ marginTop: 18 }}>أوقافٌ محفوظة،<br /><em>وريعٌ يصل</em> إلى مستحقيه.</h1>
        <p className="lede">منصة رقمية موحدة لحصر الممتلكات الوقفية وتوثيقها وإدارة عقودها وتحصيل ريعها، وخدمات إلكترونية للمستأجرين والمستفيدين والمواطنين.</p>
        <div className="hero-actions"><ButtonLink href="/portal/inquiry" variant="gold" size="lg" icon="search">استعلم عن وقفك</ButtonLink><ButtonLink href="/portal/request" size="lg" icon="send" className="btn-glass">تقديم طلب إلكتروني</ButtonLink></div>
        <div className="hero-stats">
          <div><strong>{stats ? num(stats.waqfs) : "—"}</strong><span>وقف مسجل</span></div>
          <div><strong>{stats ? num(stats.properties) : "—"}</strong><span>أصل محصور</span></div>
          <div><strong>{stats ? num(stats.districts) : "—"}</strong><span>مديرية</span></div>
          <div><strong>{stats ? num(stats.requests_completed) : "—"}</strong><span>طلب منجز</span></div>
        </div>
      </section>
      <section className="section lift"><div className="grid grid-4 stagger">{services.map((s) => (
        <Link key={s.title} href={s.href} className="card service-card hover-lift"><span className="icon-tile gold lg"><Icon name={s.icon} size={22} /></span><h3>{s.title}</h3><p>{s.text}</p><span className="more">{s.cta}<Icon name="arrowLeft" size={15} /></span></Link>))}</div></section>
      <section className="section" style={{ paddingTop: 20 }}>
        <div className="section-head"><span className="eyebrow">كيف تعمل المنصة</span><h2>من الحصر إلى الصرف، في سلسلة واحدة شفافة</h2><p>كل وقف يُسجل بوثائقه وحدوده، وكل عقد يولّد أقساطه، وكل ريال يُحصّل بسند ويُوزع وفق شرط الواقف.</p></div>
        <div className="grid grid-4">{([["map", "حصر وتوثيق", "تسجيل الأصول بالحدود على الخريطة وأرشفة الوثائق ببصمة رقمية."], ["contract", "عقود وأقساط", "عقود إيجار بمدد تلقائية وجداول أقساط وتنبيهات قبل الانتهاء."], ["receipt", "تحصيل ومتابعة", "سندات قبض فورية وكشف متأخرات وتقارير مالية لكل وقف."], ["split", "توزيع الريع", "احتساب أنصبة المصارف حسب شروط الواقفين واعتمادها من الناظر."]] as [IconName, string, string][]).map(([i, t, d], k) => (
          <div key={t} className="card" style={{ padding: 22 }}><div className="row gap-2 mb-2"><span className="step-num">{k + 1}</span><Icon name={i} size={20} className="gold" /></div><h3 style={{ fontSize: "1rem" }}>{t}</h3><p className="muted small mt-1">{d}</p></div>))}</div>
      </section>
      <footer className="public-foot"><span>© {new Date().getFullYear()} مكتب الأوقاف والإرشاد — محافظة إب</span><span>المنصة الرقمية لإدارة وحصر الممتلكات الوقفية</span></footer>
    </div>
  );
}
