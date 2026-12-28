"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { RequestForm, type RequestReceipt } from "@/components/forms/request-form";
import { Icon } from "@/components/icons";
import { PortalShell } from "@/components/portal";
import { useOverlay } from "@/components/overlay";
import { ButtonLink } from "@/components/ui";
import { get } from "@/lib/api";
import { useSession } from "@/lib/session";

function RequestInner() {
  const params = useSearchParams();
  const { user } = useSession();
  const { toast } = useOverlay();
  const [done, setDone] = useState<RequestReceipt | null>(null);
  const [props, setProps] = useState<{ value: number; label: string }[]>();
  useEffect(() => { get<{ data: { property_id: number; property_name: string; district?: string }[] }>("/portal/available").then((r) => setProps(r.data.map((p) => ({ value: p.property_id, label: `${p.property_name}${p.district ? ` — ${p.district}` : ""}` })))).catch(() => setProps([])); }, []);
  if (done) return (
    <div className="success-card">
      <span className="check"><Icon name="check" size={32} strokeWidth={2.4} /></span>
      <h2 className="display">تم استلام طلبك</h2>
      <p className="muted small">احتفظ برقم الطلب لمتابعته. سيصلك أي تحديث في صفحة التتبع{user ? " وفي إشعارات حسابك" : ""}.</p>
      <button className="ref-code" onClick={() => { void navigator.clipboard?.writeText(done.reference_number); toast({ tone: "success", title: "تم نسخ رقم الطلب" }); }}>{done.reference_number}<Icon name="copy" size={16} /></button>
      <div className="row gap-2 wrap" style={{ justifyContent: "center" }}><ButtonLink href={`/portal/track?ref=${done.reference_number}`} variant="primary" icon="clock">تتبع الطلب</ButtonLink><button className="btn btn-ghost" onClick={() => setDone(null)}>طلب آخر</button></div>
    </div>
  );
  return (
    <>
      <div><h1 className="display" style={{ fontSize: "1.6rem" }}>تقديم طلب إلكتروني</h1><p className="muted small mt-1">دون مراجعة المكتب. {!user && <><Link href="/login" className="gold semibold">سجّل الدخول</Link> لمتابعة طلباتك من حسابك.</>}</p></div>
      <div className="p-card"><RequestForm endpoint="/portal/requests" properties={props} onDone={setDone} initial={{ request_type: params.get("type") ?? "", property_id: params.get("property_id") ?? "", requester_name: user?.full_name, requester_phone: user?.phone, subject: params.get("subject") ?? "" }} /></div>
    </>
  );
}

export default function PortalRequestPage() { return <PortalShell><Suspense><RequestInner /></Suspense></PortalShell>; }
