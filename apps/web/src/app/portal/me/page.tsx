"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/icons";
import { BeneficiaryStatement, PortalShell, TenantStatement, type BeneficiaryStatementData, type TenantStatementData } from "@/components/portal";
import { ButtonLink, EmptyState, ErrorState, Skeleton, StatusBadge } from "@/components/ui";
import { relative } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { requestStatus, requestTypes } from "@/lib/labels";
import { useSession } from "@/lib/session";

type Me = { user: { full_name: string; phone: string; role: string }; tenant: TenantStatementData | null; beneficiary: BeneficiaryStatementData | null; requests: { request_id: number; reference_number: string; subject: string; request_type: string; request_status: string; submitted_at: string }[] };

export default function MyPortal() {
  const router = useRouter();
  const { user, loading: sLoading, logout } = useSession();
  useEffect(() => { if (!sLoading && !user) router.replace("/login?next=/portal/me"); }, [sLoading, user, router]);
  const { data, loading, error, refetch } = useQuery<Me>(user ? "/portal/me" : null);
  const notes = useQuery<{ data: { notification_id: number; title: string; body: string; is_read: boolean; created_at: string }[] }>(user ? "/notifications" : null);
  return (
    <PortalShell>
      {!data && (loading || sLoading) ? <div className="stack"><Skeleton h={220} r={24} /><Skeleton h={140} r={20} /><Skeleton h={140} r={20} /></div> : error || !data ? <ErrorState error={error} onRetry={refetch} /> : (
        <>
          {data.tenant ? <TenantStatement name={data.user.full_name} data={data.tenant} /> : data.beneficiary ? <BeneficiaryStatement name={data.user.full_name} data={data.beneficiary} /> : (
            <section className="balance-hero"><div><span className="xs" style={{ color: "#a9b8cc" }}>مرحبًا</span><div className="semibold">{data.user.full_name}</div></div><p style={{ color: "#c8d3e1", fontSize: ".9rem" }}>حسابك غير مرتبط بعقد أو استحقاق بعد. يمكنك تقديم الطلبات ومتابعتها، أو مراجعة المكتب لربط حسابك.</p><div className="row gap-2 wrap"><ButtonLink href="/portal/request" variant="gold" icon="plus">تقديم طلب</ButtonLink><ButtonLink href="/portal/inquiry" icon="search">استعلام</ButtonLink></div></section>
          )}
          {data.tenant && data.beneficiary && <BeneficiaryStatement name={data.user.full_name} data={data.beneficiary} />}
          <article className="p-card">
            <div className="p-card-head static"><span className="icon-tile"><Icon name="inbox" size={18} /></span><span className="grow"><strong>طلباتي</strong><span>{data.requests.length} طلب</span></span><ButtonLink href="/portal/request" size="sm" icon="plus">جديد</ButtonLink></div>
            {data.requests.length === 0 ? <EmptyState icon="inbox" title="لم تقدم أي طلب بعد" /> : <ul className="inst-list">{data.requests.map((r) => <li key={r.request_id} className="inst"><span className="dot" /><Link className="grow" href={`/portal/track?ref=${r.reference_number}`}><b>{r.subject}</b><span className="xs muted">{requestTypes[r.request_type]} · <span className="mono">{r.reference_number}</span> · {relative(r.submitted_at)}</span></Link><StatusBadge map={requestStatus} value={r.request_status} /></li>)}</ul>}
          </article>
          {notes.data && notes.data.data.length > 0 && <article className="p-card"><div className="p-card-head static"><span className="icon-tile gold"><Icon name="bell" size={18} /></span><span className="grow"><strong>الإشعارات</strong></span></div><ul className="inst-list">{notes.data.data.slice(0, 8).map((n) => <li key={n.notification_id} className={`inst ${n.is_read ? "future" : ""}`}><span className="dot" /><span className="grow"><b>{n.title}</b><span className="xs muted">{n.body} · {relative(n.created_at)}</span></span></li>)}</ul></article>}
          <button className="btn btn-ghost" onClick={async () => { await logout(); router.replace("/"); }}><Icon name="logout" size={16} />تسجيل الخروج</button>
        </>
      )}
    </PortalShell>
  );
}
