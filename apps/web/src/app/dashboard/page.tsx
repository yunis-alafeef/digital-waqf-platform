import { DashboardChart, DashboardStats, Activity } from "@/components/dashboard-stats";
import { QuickCreateModal } from "@/components/quick-create-modal";
import { PageHeader, SectionTitle, StatusBadge } from "@/components/workspace-ui";

export default function DashboardPage() {
  return <>
    <div className="dashboard-welcome"><PageHeader eyebrow="مساحة الإدارة / نظرة عامة" title="صباح الخير، يونس" description="ملخص واضح لحركة الأوقاف والممتلكات والعمليات التي تحتاج إلى متابعتك اليوم." /><QuickCreateModal /></div>
    <DashboardStats />
    <div className="dashboard-grid">
      <section className="panel chart-panel"><SectionTitle title="ملخص الإيرادات والتحصيل" action="عرض التقرير المالي" /><div className="chart-summary"><div><strong>٢.٨٢ مليون</strong><span>إجمالي الإيرادات خلال ٢٠٢٦</span></div><StatusBadge tone="success">+١٨.٤٪ عن العام السابق</StatusBadge></div><DashboardChart /></section>
      <section className="panel activity-panel"><SectionTitle title="آخر الأنشطة" action="عرض السجل" /><div className="activity-list"><Activity title="تم اعتماد عقد إيجار جديد" meta="العقد #LC-2026-084 · منذ 18 دقيقة" icon="✓" tone="success" /><Activity title="تم رفع وثيقة للمراجعة" meta="حجة وقف النور · منذ 42 دقيقة" icon="◫" tone="blue" /><Activity title="طلب استئجار جديد" meta="الطلب #REQ-1048 · منذ ساعة" icon="＋" tone="gold" /><Activity title="تحديث بيانات أصل وقفي" meta="أرض السائلة · منذ ساعتين" icon="⌁" tone="orange" /></div></section>
    </div>
    <section className="panel table-panel"><SectionTitle title="الأوقاف التي تحتاج متابعة" action="عرض كل الأوقاف" /><div className="table-scroll"><table><thead><tr><th>اسم الوقف</th><th>نوع الوقف</th><th>الناظر المسؤول</th><th>الممتلكات</th><th>الحالة</th><th>آخر تحديث</th><th /></tr></thead><tbody>
      <DashboardRow name="وقف النور التعليمي" id="WQ-00042" type="خيري" manager="عبدالله القحطاني" assets="18 أصلًا" status="نشط" tone="success" updated="منذ يومين" />
      <DashboardRow name="وقف آل الحكيمي" id="WQ-00038" type="ذري" manager="محمد الحكيمي" assets="7 أصول" status="قيد المراجعة" tone="warning" updated="منذ 4 أيام" />
      <DashboardRow name="وقف بئر الرحمة" id="WQ-00031" type="خيري" manager="إدارة الأوقاف" assets="3 أصول" status="نشط" tone="success" updated="منذ أسبوع" />
    </tbody></table></div></section>
  </>;
}

function DashboardRow({ name, id, type, manager, assets, status, tone, updated }: { name: string; id: string; type: string; manager: string; assets: string; status: string; tone: "success" | "warning"; updated: string }) { return <tr><td><strong>{name}</strong><small>{id}</small></td><td>{type}</td><td>{manager}</td><td>{assets}</td><td><StatusBadge tone={tone}>{status}</StatusBadge></td><td>{updated}</td><td><button className="table-arrow" aria-label={`فتح ${name}`}>→</button></td></tr>; }
