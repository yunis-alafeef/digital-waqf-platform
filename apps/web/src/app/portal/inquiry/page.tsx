"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { BeneficiaryStatement, PortalShell, TenantStatement, type BeneficiaryStatementData, type TenantStatementData } from "@/components/portal";
import { Alert, Button, TextField } from "@/components/ui";
import { post } from "@/lib/api";
import { useForm } from "@/lib/hooks";

type Result = ({ kind: "tenant" } & TenantStatementData | { kind: "beneficiary" } & BeneficiaryStatementData) & { holder: { name: string; id_masked: string } };

export default function InquiryPage() {
  const [mode, setMode] = useState<"contract" | "id">("contract");
  const [result, setResult] = useState<Result | null>(null);
  const form = useForm({ identifier: "", phone: "" });
  const submit = () => form.submit(async (v) => { setResult(await post<Result>("/portal/inquiry", v)); window.scrollTo({ top: 0, behavior: "smooth" }); }, (v) => ({ identifier: v.identifier.trim().length < 4 ? (mode === "contract" ? "أدخل رقم العقد" : "أدخل رقم الهوية") : undefined, phone: v.phone.trim().length < 7 ? "أدخل رقم الهاتف المسجل" : undefined }));
  return (
    <PortalShell>
      {result ? (
        <>
          <div className="row-between"><button className="btn btn-ghost btn-sm" onClick={() => { setResult(null); form.reset(); }}><Icon name="chevronRight" size={16} />استعلام جديد</button><span className="xs muted">{new Date().toLocaleString("ar-YE")}</span></div>
          {result.kind === "tenant" ? <TenantStatement name={result.holder.name} idMasked={result.holder.id_masked} data={result} /> : <BeneficiaryStatement name={result.holder.name} idMasked={result.holder.id_masked} data={result} />}
          <p className="xs muted" style={{ textAlign: "center" }}>للسداد توجه إلى مكتب الأوقاف أو حوّل إلى الحساب المعتمد واحتفظ بسند القبض.</p>
        </>
      ) : (
        <>
          <section className="inq-hero"><div className="pattern" /><h1>استعلم عن <em>وقفك</em><br />وموقف سدادك</h1><p>اعرف المبلغ المتبقي عليك، وجدول أقساطك، وسندات القبض — أو استحقاقك من ريع الوقف إن كنت مستفيدًا.</p></section>
          <form className="inq-card stack" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
            <div className="seg seg-lg"><button type="button" aria-pressed={mode === "contract"} onClick={() => setMode("contract")}>برقم العقد</button><button type="button" aria-pressed={mode === "id"} onClick={() => setMode("id")}>برقم الهوية</button></div>
            {form.formError && <Alert tone="danger">{form.formError}</Alert>}
            <TextField key={mode} label={mode === "contract" ? "رقم العقد" : "رقم الهوية / السجل"} required icon={mode === "contract" ? "contract" : "fingerprint"} placeholder={mode === "contract" ? "LC-2026-0001" : "رقم الهوية الوطنية"} inputMode={mode === "id" ? "numeric" : "text"} autoComplete="off" {...form.bind("identifier")} />
            <TextField label="رقم الهاتف المسجل" required icon="phone" inputMode="tel" autoComplete="tel" placeholder="77xxxxxxx" hint="للتحقق من هويتك — لا تُعرض بياناتك لغيرك" {...form.bind("phone")} />
            <Button type="submit" variant="gold" size="lg" block icon="search" loading={form.submitting}>استعلام</Button>
            <div className="trust-row"><span><Icon name="lock" size={13} />اتصال آمن</span><span><Icon name="shield" size={13} />بيانات مخفية جزئيًا</span><span><Icon name="clock" size={13} />محدّث لحظيًا</span></div>
          </form>
        </>
      )}
    </PortalShell>
  );
}
