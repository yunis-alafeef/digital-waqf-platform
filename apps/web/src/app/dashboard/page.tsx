"use client";

import Link from "next/link";
import { BarsChart, Donut, HBar } from "@/components/charts";
import { Icon } from "@/components/icons";
import { Badge, ButtonLink, Card, EmptyState, ErrorState, Money, PageSkeleton, Progress, Ring, Stat, StatusBadge } from "@/components/ui";
import { compact, date, num, relative } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { actions, propertyTypes, requestStatus, requestTypes, tables } from "@/lib/labels";
import { useSession } from "@/lib/session";

type Dashboard = {
  kpis: Record<string, number | string>;
  finance: { year: { revenue: string; expense: string; net: string }; last_year: { revenue: string }; collection: { total_due: string; collected: string; remaining: string; overdue: string; overdue_count: number; collection_rate: number }; monthly: { month: string; revenue: string; expense: string }[] };
  requests_by_status: { status: string; count: number }[];
  property_types: { type: string; count: number }[];
  expiring: { contract_id: number; contract_number: string; property_name: string; tenant_name: string; end_date: string; days_left: number }[];
  top_arrears: { invoice_id: number; contract_id: number; contract_number: string; tenant_name: string; property_name: string; remaining: string; days_overdue: number }[];
  activity: { log_id: number; action_type: string; target_table: string; record_id: string; actor_name: string; created_at: string }[];
  recent_requests: { request_id: number; reference_number: string; subject: string; request_type: string; request_status: string; submitted_at: string; requester_name: string }[];
};

const greeting = () => { const h = new Date().getHours(); return h < 12 ? "صباح الخير" : "مساء الخير"; };

export default function DashboardPage() {
  const { user, can } = useSession();
  const { data, error, loading, refetch } = useQuery<Dashboard>("/dashboard");
  if (loading) return <PageSkeleton />;
  if (error || !data) return <ErrorState error={error} onRetry={refetch} />;
  const k = data.kpis;
  const f = data.finance;
  const growth = Number(f.last_year.revenue) ? ((Number(f.year.revenue) - Number(f.last_year.revenue)) / Number(f.last_year.revenue)) * 100 : 0;
  const surveyedPct = Number(k.properties) ? (Number(k.surveyed) / Number(k.properties)) * 100 : 0;

  return (
    <>
      <header className="page-head">
        <div>
          <div className="eyebrow">{date(new Date().toISOString())}</div>
          <h1>{greeting()}، {user?.full_name.split(" ")[0]}</h1>
          <p>نظرة شاملة على أوقاف المحافظة: الأصول، التحصيل، العقود، والطلبات التي تنتظر إجراءك.</p>
        </div>
        <div className="page-actions">
          {can("documents.upload") && <ButtonLink href="/dashboard/documents/new" icon="upload">رفع وثيقة</ButtonLink>}
          {can("contracts.manage") && <ButtonLink href="/dashboard/contracts/new" icon="contract">عقد جديد</ButtonLink>}
          {can("finance.record") && <ButtonLink href="/dashboard/finance/receipts?new=1" icon="receipt" variant="gold">سند قبض</ButtonLink>}
        </div>
      </header>

      <div className="grid grid-4 stagger mb-4">
        <Stat dark label={`إيرادات ${new Date().getFullYear()}`} value={compact(f.year.revenue)} unit="ر.ي" icon="trend" meta={<><span className={`trend ${growth >= 0 ? "up" : "down"}`}>{growth >= 0 ? "▲" : "▼"} {Math.abs(growth).toFixed(0)}٪</span>مقارنة بالعام السابق</>} />
        <div className="card stat">
          <div className="stat-top"><span className="stat-label">نسبة التحصيل</span><Ring value={f.collection.collection_rate} size={52} light /></div>
          <div className="stat-value"><Money value={f.collection.collected} /></div>
          <div className="stat-meta">متأخرات: <b className="danger-text num">{compact(f.collection.overdue)}</b> في {f.collection.overdue_count} قسط</div>
        </div>
        <Stat label="الأصول المحصورة" value={<>{k.surveyed}<span className="muted" style={{ fontSize: "1rem" }}> / {k.properties}</span></>} icon="map" href="/dashboard/properties/map" meta={<div className="w-full"><Progress value={surveyedPct} tone="navy" /></div>} />
        <Stat label="طلبات مفتوحة" value={k.open_requests} icon="inbox" href="/dashboard/requests" meta={<>{Number(k.open_encroachments) > 0 && <Badge tone="danger">{k.open_encroachments} تعديات مفتوحة</Badge>}</>} />
      </div>

      <div className="grid grid-main mb-4">
        <Card title="الإيرادات والمصروفات" description="آخر 12 شهرًا — بالريال اليمني" actions={<div className="chart-legend"><span><i style={{ background: "#13263f" }} />إيرادات</span><span><i style={{ background: "#c9bfa8" }} />مصروفات</span></div>}>
          <BarsChart data={f.monthly} />
          <div className="grid grid-3 mt-4" style={{ gap: 10 }}>
            <div className="card-pad" style={{ background: "var(--ivory)", borderRadius: 12, padding: 14 }}><span className="xs muted">الإيرادات</span><div className="bold num">{num(f.year.revenue)}</div></div>
            <div className="card-pad" style={{ background: "var(--ivory)", borderRadius: 12, padding: 14 }}><span className="xs muted">المصروفات</span><div className="bold num">{num(f.year.expense)}</div></div>
            <div className="card-pad" style={{ background: "var(--gold-50)", borderRadius: 12, padding: 14 }}><span className="xs gold">صافي الريع</span><div className="bold num">{num(f.year.net)}</div></div>
          </div>
        </Card>
        <div className="stack">
          <Card title="حالة الأصول" description={`${k.properties} أصلًا بقيمة تقديرية ${compact(k.portfolio_value)} ر.ي`}>
            <Donut segments={[{ label: "مؤجرة", value: Number(k.leased), color: "#0f7a55" }, { label: "شاغرة", value: Number(k.vacant), color: "#1d5fa8" }, { label: "صيانة", value: Number(k.maintenance), color: "#c6a04f" }]} center={<div><div className="donut-center" style={{ fontSize: "1.6rem" }}>{k.properties}</div><div className="xs muted">أصل</div></div>} />
          </Card>
          <Card title="أنواع الأصول">
            <HBar items={data.property_types.filter((t) => t.count).map((t) => ({ label: propertyTypes[t.type] ?? t.type, value: t.count }))} />
          </Card>
        </div>
      </div>

      <div className="grid grid-3 mb-4">
        <Card title="عقود تقترب من الانتهاء" description="خلال 60 يومًا" pad={false} actions={<Link href="/dashboard/contracts/alerts" className="small gold semibold">الكل</Link>}>
          {data.expiring.length === 0 ? <EmptyState icon="calendar" title="لا عقود قريبة الانتهاء" /> : <div className="list">{data.expiring.map((c) => (
            <Link key={c.contract_id} href={`/dashboard/contracts/${c.contract_id}`} className="list-item">
              <span className={`icon-tile ${c.days_left <= 14 ? "danger" : "warning"}`}><Icon name="clock" size={17} /></span>
              <span className="grow"><strong>{c.property_name}</strong><span>{c.tenant_name} · ينتهي {date(c.end_date)}</span></span>
              <Badge tone={c.days_left <= 14 ? "danger" : "warning"} plain>{c.days_left} يوم</Badge>
            </Link>
          ))}</div>}
        </Card>
        <Card title="أعلى المتأخرات" pad={false} actions={<Link href="/dashboard/finance/arrears" className="small gold semibold">كشف المتأخرات</Link>}>
          {data.top_arrears.length === 0 ? <EmptyState icon="checkCircle" title="لا توجد متأخرات" description="جميع الأقساط المستحقة محصلة." /> : <div className="list">{data.top_arrears.map((a) => (
            <Link key={a.invoice_id} href={`/dashboard/contracts/${a.contract_id}`} className="list-item">
              <span className="icon-tile danger"><Icon name="alert" size={17} /></span>
              <span className="grow"><strong>{a.tenant_name}</strong><span>{a.property_name} · متأخر {a.days_overdue} يوم</span></span>
              <b className="num small danger-text">{num(a.remaining)}</b>
            </Link>
          ))}</div>}
        </Card>
        <Card title="أحدث الطلبات" pad={false} actions={<Link href="/dashboard/requests" className="small gold semibold">صندوق الطلبات</Link>}>
          {data.recent_requests.length === 0 ? <EmptyState icon="inbox" title="لا طلبات" /> : <div className="list">{data.recent_requests.map((r) => (
            <Link key={r.request_id} href={`/dashboard/requests/${r.request_id}`} className="list-item">
              <span className="icon-tile gold"><Icon name="inbox" size={17} /></span>
              <span className="grow"><strong>{r.subject}</strong><span>{requestTypes[r.request_type]} · {relative(r.submitted_at)}</span></span>
              <StatusBadge map={requestStatus} value={r.request_status} />
            </Link>
          ))}</div>}
        </Card>
      </div>

      <div className="grid grid-2">
        <Card title="سجل النشاط" description="آخر العمليات على النظام" actions={can("audit.view") ? <Link href="/dashboard/audit" className="small gold semibold">سجل التدقيق</Link> : undefined}>
          <div className="timeline">{data.activity.map((a) => (
            <div key={a.log_id} className="tl-item"><strong>{a.actor_name}</strong> <span className="muted small">— {actions[a.action_type] ?? a.action_type} في {tables[a.target_table] ?? a.target_table}{a.record_id ? <> <span className="mono">#{a.record_id.slice(0, 8)}</span></> : null}</span><br /><time>{relative(a.created_at)}</time></div>
          ))}</div>
        </Card>
        <Card title="مؤشرات السجل">
          <div className="grid grid-2" style={{ gap: 12 }}>
            {[
              { label: "الأوقاف النشطة", value: `${k.active_waqfs} / ${k.waqfs}`, icon: "waqf", href: "/dashboard/waqfs" },
              { label: "العقود السارية", value: k.active_contracts, icon: "contract", href: "/dashboard/contracts" },
              { label: "الوثائق المؤرشفة رقميًا", value: k.documents, icon: "document", href: "/dashboard/documents" },
              { label: "المستفيدون", value: k.beneficiaries, icon: "heart", href: "/dashboard/beneficiaries" },
            ].map((x) => (
              <Link key={x.label} href={x.href} className="card card-link" style={{ padding: 16, boxShadow: "none" }}>
                <div className="row"><span className="icon-tile gold"><Icon name={x.icon as "waqf"} size={17} /></span><div><div className="xs muted">{x.label}</div><div className="bold num" style={{ fontSize: "1.2rem" }}>{x.value}</div></div></div>
              </Link>
            ))}
          </div>
          <div className="mt-4"><div className="row-between small mb-2"><span className="muted">طلبات حسب الحالة</span></div>
            <div className="row wrap gap-2">{data.requests_by_status.map((r) => <span key={r.status} className="chip"><StatusBadge map={requestStatus} value={r.status} /><b className="num">{r.count}</b></span>)}</div>
          </div>
        </Card>
      </div>
    </>
  );
}
