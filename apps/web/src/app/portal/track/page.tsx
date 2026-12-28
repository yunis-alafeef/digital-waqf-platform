"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Icon } from "@/components/icons";
import { PortalShell } from "@/components/portal";
import { Alert, Button, StatusBadge, TextField } from "@/components/ui";
import { post } from "@/lib/api";
import { date, relative } from "@/lib/format";
import { useForm } from "@/lib/hooks";
import { requestStatus, requestTypes } from "@/lib/labels";

type T = { reference_number: string; subject: string; request_type: string; request_status: string; status_label: string; submitted_at: string; updated_at: string; timeline: { note: string; status_to?: string | null; created_at: string }[] };
const flow = ["new", "in_review", "accepted", "completed"];

function TrackInner() {
  const params = useSearchParams();
  const [res, setRes] = useState<T | null>(null);
  const form = useForm({ reference_number: params.get("ref") ?? "", phone: "" });
  const submit = () => form.submit(async (v) => setRes(await post<T>("/portal/track", v)));
  const idx = res ? flow.indexOf(res.request_status === "rejected" ? "in_review" : res.request_status) : -1;
  return (
    <>
      <div><h1 className="display" style={{ fontSize: "1.6rem" }}>تتبع طلب</h1><p className="muted small mt-1">أدخل رقم الطلب ورقم الهاتف الذي قدمت به.</p></div>
      <form className="p-card stack" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        {form.formError && <Alert tone="danger">{form.formError}</Alert>}
        <div className="form-grid"><TextField label="رقم الطلب" required icon="hash" placeholder="REQ-2026-1001" {...form.bind("reference_number")} /><TextField label="رقم الهاتف" required icon="phone" inputMode="tel" {...form.bind("phone")} /></div>
        <Button type="submit" variant="primary" block icon="search" loading={form.submitting}>تتبع</Button>
      </form>
      {res && <article className="p-card">
        <div className="row-between gap-2"><div><span className="mono xs muted">{res.reference_number}</span><h3 style={{ fontSize: "1.05rem" }}>{res.subject}</h3><span className="xs muted">{requestTypes[res.request_type]} · قُدم {relative(res.submitted_at)}</span></div><StatusBadge map={requestStatus} value={res.request_status} /></div>
        <div className="track-steps">{flow.map((s, i) => <div key={s} className={res.request_status === "rejected" && i === 2 ? "on bad" : i <= idx ? "on" : ""}><i />{res.request_status === "rejected" && i === 2 ? "مرفوض" : requestStatus[s].label}</div>)}</div>
        <div className="timeline">
          <div className="tl-item"><strong>استلام الطلب</strong><time>{date(res.submitted_at, true)}</time></div>
          {res.timeline.map((t, i) => <div key={i} className="tl-item"><strong>{t.status_to ? requestStatus[t.status_to]?.label : "ملاحظة من الإدارة"}</strong><p style={{ color: "var(--ink)" }}>{t.note}</p><time>{date(t.created_at, true)}</time></div>)}
          {res.timeline.length === 0 && <div className="tl-item muted"><strong>بانتظار المراجعة</strong><p>سيظهر هنا أي تحديث من الموظف المختص.</p></div>}
        </div>
        <div className="xs muted row gap-2"><Icon name="clock" size={13} />آخر تحديث {relative(res.updated_at)}</div>
      </article>}
    </>
  );
}

export default function TrackPage() { return <PortalShell><Suspense><TrackInner /></Suspense></PortalShell>; }
