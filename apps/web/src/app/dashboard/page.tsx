import { createClient } from "@/lib/supabase/server";
import { PageHeader, SectionTitle, StatCard, StatusBadge } from "@/components/workspace-ui";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { count } = await supabase.from("waqfs").select("waqf_id", { count: "exact", head: true });
  return <>
    <PageHeader eyebrow="مساحة الإدارة / نظرة عامة" title="صباح الخير، يونس" description="هذه صورة مختصرة عن حركة الأوقاف والممتلكات والعمليات التي تحتاج إلى متابعتك اليوم." action="إضافة وقف جديد" href="/dashboard/waqfs/new" />
    <div className="stats-grid"><StatCard label="إجمالي الأوقاف" value={String(count ?? 0).padStart(2, "0")} note="وقفًا مسجلًا في المنصة" trend="+12%" /><StatCard label="الممتلكات الوقفية" value="248" note="أصلًا موثقًا" tone="blue" trend="+8%" /><StatCard label="العقود السارية" value="86" note="عقد إيجار فعالًا" tone="gold" trend="+4.6%" /><StatCard label="المبالغ المتأخرة" value="١٢.٤ك" note="ريال يمني تحتاج متابعة" tone="orange" trend="-3.2%" /></div>
    <div className="dashboard-grid">
      <section className="panel chart-panel"><SectionTitle title="ملخص الإيرادات والتحصيل" action="عرض التقرير المالي" /><div className="chart-summary"><div><strong>١.٨٢ مليون</strong><span>إجمالي الإيرادات خلال 2026</span></div><StatusBadge tone="success">+18.4% عن العام السابق</StatusBadge></div><div className="bar-chart" aria-label="رسم بياني للإيرادات الشهرية">{[42,58,48,72,65,84,70,92,74,88,81,96].map((height, i) => <div className="bar-group" key={i}><div className="bar" style={{ height: `${height}%` }} /><span>{["ينا", "فبر", "مار", "أبر", "ماي", "يون", "يول", "أغس", "سبت", "أكت", "نوف", "ديس"][i]}</span></div>)}</div></section>
      <section className="panel activity-panel"><SectionTitle title="آخر الأنشطة" action="عرض السجل" /><div className="activity-list"><Activity title="تم اعتماد عقد إيجار جديد" meta="العقد #LC-2026-084 · منذ 18 دقيقة" icon="✓" tone="success" /><Activity title="تم رفع وثيقة للمراجعة" meta="حجة وقف النور · منذ 42 دقيقة" icon="▤" tone="blue" /><Activity title="طلب استئجار جديد" meta="الطلب #REQ-1048 · منذ ساعة" icon="＋" tone="gold" /><Activity title="تحديث بيانات أصل وقفي" meta="أرض السائلة · منذ ساعتين" icon="⌖" tone="orange" /></div></section>
    </div>
    <section className="panel table-panel"><SectionTitle title="الأوقاف التي تحتاج متابعة" action="عرض كل الأوقاف" /><div className="table-scroll"><table><thead><tr><th>اسم الوقف</th><th>نوع الوقف</th><th>الناظر المسؤول</th><th>الممتلكات</th><th>الحالة</th><th>آخر تحديث</th></tr></thead><tbody><tr><td><strong>وقف النور التعليمي</strong><small>WQ-00042</small></td><td>خيري</td><td>عبدالله القحطاني</td><td>18 أصلًا</td><td><StatusBadge tone="success">نشط</StatusBadge></td><td>منذ يومين</td></tr><tr><td><strong>وقف آل الحكيمي</strong><small>WQ-00038</small></td><td>ذري</td><td>محمد الحكيمي</td><td>7 أصول</td><td><StatusBadge tone="warning">قيد المراجعة</StatusBadge></td><td>منذ 4 أيام</td></tr><tr><td><strong>وقف بئر الرحمة</strong><small>WQ-00031</small></td><td>خيري</td><td>إدارة الأوقاف</td><td>3 أصول</td><td><StatusBadge tone="success">نشط</StatusBadge></td><td>منذ أسبوع</td></tr></tbody></table></div></section>
  </>;
}

function Activity({ title, meta, icon, tone }: { title: string; meta: string; icon: string; tone: string }) { return <div className="activity-row"><span className={`activity-icon ${tone}`}>{icon}</span><div><strong>{title}</strong><small>{meta}</small></div><span className="activity-arrow">←</span></div>; }
