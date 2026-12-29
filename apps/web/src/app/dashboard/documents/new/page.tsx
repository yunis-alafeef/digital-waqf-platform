"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { FileDrop } from "@/components/file-drop";
import { Icon } from "@/components/icons";
import { useOverlay } from "@/components/overlay";
import { Alert, Button, Card, PageHeader, SelectField, TextArea, TextField } from "@/components/ui";
import { fileToBase64, post, sha256Hex } from "@/lib/api";
import { useForm } from "@/lib/hooks";
import { useLookups } from "@/lib/lookups";
import { docTypes } from "@/lib/labels";

const stages = ["تجهيز الملف", "حساب البصمة الرقمية", "الرفع والتحقق", "تم الحفظ"];

function NewDocument() {
  const router = useRouter();
  const params = useSearchParams();
  const { toast } = useOverlay();
  const lookups = useLookups();
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const [stage, setStage] = useState(-1);
  const [hash, setHash] = useState<string>();
  const form = useForm({ title: "", doc_type: "", doc_date: "", waqf_id: params.get("waqf_id") ?? "", property_id: params.get("property_id") ?? "", notes: "" });
  const props = (lookups?.properties ?? []).filter((p) => !form.values.waqf_id || String(p.waqf_id) === form.values.waqf_id);

  const submit = () => form.submit(async (v) => {
    if (!file) return;
    setStage(0);
    const base64 = await fileToBase64(file);
    setStage(1);
    const client_sha256 = await sha256Hex(file);
    setHash(client_sha256);
    setStage(2);
    try {
      const { data } = await post<{ data: { document_id: string } }>("/documents", { ...v, waqf_id: v.waqf_id ? Number(v.waqf_id) : null, property_id: v.property_id ? Number(v.property_id) : null, doc_date: v.doc_date || null, file_name: file.name, mime_type: file.type, file_base64: base64, client_sha256 });
      setStage(3);
      toast({ tone: "success", title: "تم رفع الوثيقة وأرشفتها", description: `البصمة: ${client_sha256.slice(0, 16)}…` });
      router.push(`/dashboard/documents/${data.document_id}`);
    } catch (e) { setStage(-1); throw e; }
  }, (x) => { if (!file) setFileError("اختر ملف الوثيقة"); return { file: !file ? "اختر ملف الوثيقة" : undefined, title: x.title.trim().length < 3 ? "اسم الوثيقة مطلوب" : undefined, doc_type: !x.doc_type ? "اختر نوع الوثيقة" : undefined, waqf_id: !x.waqf_id && !x.property_id ? "اربط الوثيقة بوقف أو أصل" : undefined }; });

  return (
    <>
      <PageHeader eyebrow="الوثائق ← رفع" title="رفع وثيقة جديدة" description="ارفع النسخة الممسوحة من الوثيقة واربطها بالوقف أو الأصل. تُحسب بصمة الملف لمنع التكرار وضمان عدم التلاعب." />
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        <div className="grid grid-main" style={{ alignItems: "start" }}>
          <Card>
            {form.formError && <div className="mb-4"><Alert tone="danger">{form.formError}</Alert></div>}
            <div className="form-section">
              <div className="form-section-title"><span>1</span>الملف</div>
              <FileDrop file={file} onFile={(f, problem) => { setFile(f); setFileError(problem); if (f && !form.values.title) form.set("title", f.name.replace(/\.[^.]+$/, "")); }} error={fileError} />
            </div>
            <div className="form-section">
              <div className="form-section-title"><span>2</span>بيانات الوثيقة</div>
              <div className="form-grid">
                <TextField wrapClass="span-2" label="عنوان الوثيقة" required {...form.bind("title")} />
                <SelectField label="نوع الوثيقة" required placeholder="اختر النوع" options={docTypes} {...form.bind("doc_type")} />
                <TextField label="تاريخ الوثيقة" type="date" {...form.bind("doc_date")} />
              </div>
            </div>
            <div className="form-section">
              <div className="form-section-title"><span>3</span>الربط</div>
              <div className="form-grid">
                <SelectField label="الوقف" placeholder="اختر الوقف" options={lookups?.waqfs ?? []} {...form.bind("waqf_id")} onChange={(e) => { form.set("waqf_id", e.target.value); form.set("property_id", ""); }} />
                <SelectField label="الأصل (اختياري)" placeholder="— الوقف كله —" options={props} {...form.bind("property_id")} />
                <TextArea wrapClass="span-2" label="ملاحظات" rows={3} placeholder="ملخص محتوى الوثيقة، الشهود، أو أي ملاحظة أرشيفية" {...form.bind("notes")} />
              </div>
            </div>
          </Card>
          <div className="stack" style={{ position: "sticky", top: 84 }}>
            <Card title="حالة الرفع">
              <div className="timeline">{stages.map((s, i) => <div key={s} className="tl-item" style={{ opacity: stage >= i ? 1 : 0.45 }}><strong className="row gap-2">{stage > i || stage === 3 ? <Icon name="checkCircle" size={15} className="success-text" /> : stage === i ? <span className="spinner" /> : null}{s}</strong></div>)}</div>
              {hash && <div className="mt-3 xs muted">SHA-256<div className="mono" style={{ wordBreak: "break-all", color: "var(--ink)" }}>{hash}</div></div>}
              <div className="stack mt-4">
                <Button type="submit" variant="primary" size="lg" block icon="upload" loading={form.submitting}>رفع وحفظ</Button>
                <Button variant="ghost" block onClick={() => router.back()}>إلغاء</Button>
              </div>
            </Card>
            <Alert tone="info" icon="fingerprint">لا تُقبل الوثيقة نفسها مرتين: إذا كان الملف مؤرشفًا مسبقًا سيظهر اسمه.</Alert>
          </div>
        </div>
      </form>
    </>
  );
}

export default function NewDocumentPage() { return <Suspense><NewDocument /></Suspense>; }
