"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PropertyFields, emptyProperty, propertyPayload, type PropertyValues } from "@/components/forms/property-fields";
import { useOverlay } from "@/components/overlay";
import { Alert, Button, Card, PageHeader, Tabs } from "@/components/ui";
import { WaqfMap } from "@/components/waqf-map";
import { put, post } from "@/lib/api";

import { useForm } from "@/lib/hooks";
import { invalidateLookups, useLookups } from "@/lib/lookups";

function NewProperty() {
  const router = useRouter();
  const params = useSearchParams();
  const { toast } = useOverlay();
  const lookups = useLookups();
  const form = useForm<PropertyValues>({ ...emptyProperty, waqf_id: params.get("waqf_id") ?? "" });
  const [mode, setMode] = useState<"point" | "polygon">("point");
  const [point, setPoint] = useState<[number, number] | null>(null);
  const [ring, setRing] = useState<[number, number][]>([]);

  const submit = () => form.submit(async (v) => {
    const { data } = await post<{ data: { property_id: number; property_code: string } }>("/properties", { ...propertyPayload(v), latitude: point?.[0] ?? null, longitude: point?.[1] ?? null });
    if (ring.length >= 3) await put(`/properties/${data.property_id}/parcel`, { ring });
    invalidateLookups();
    toast({ tone: "success", title: "تمت إضافة الأصل", description: ring.length >= 3 ? "وحُفظت حدوده على الخريطة" : point ? "وحُدد موقعه على الخريطة" : "يمكنك تحديد موقعه لاحقًا", reference: data.property_code });
    router.push(`/dashboard/properties/${data.property_id}`);
  }, (x) => ({ waqf_id: !x.waqf_id ? "اختر الوقف التابع له" : undefined, property_name: x.property_name.trim().length < 2 ? "اسم الأصل مطلوب" : undefined, property_type: !x.property_type ? "اختر نوع الأصل" : undefined }));

  return (
    <>
      <PageHeader eyebrow="الأصول ← إضافة" title="إضافة أصل وقفي" description="سجّل بيانات الأصل ثم حدد موقعه أو ارسم حدوده على الخريطة لإتمام الحصر." />
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        <div className="grid grid-2" style={{ alignItems: "start" }}>
          <Card title="بيانات الأصل">
            {form.formError && <div className="mb-4"><Alert tone="danger">{form.formError}</Alert></div>}
            <PropertyFields form={form} lookups={lookups} />
          </Card>
          <Card title="الموقع والحدود" description="اختياري — يمكن إكماله لاحقًا من الميدان" actions={<Tabs value={mode} onChange={setMode} items={[{ value: "point", label: "نقطة" }, { value: "polygon", label: "حدود" }]} />}>
            {mode === "point" ? <WaqfMap height={420} pick={{ value: point, onChange: setPoint }} /> : <WaqfMap height={420} draw={{ initial: ring, onChange: setRing }} />}
            <div className="row-between small mt-3">
              <span className="muted">{mode === "point" ? (point ? <>الإحداثيات: <span className="mono">{point[0].toFixed(5)}, {point[1].toFixed(5)}</span></> : "انقر على الخريطة لتحديد الموقع") : ring.length ? `${ring.length} نقاط مرسومة` : "انقر لرسم رؤوس الحدود بالترتيب"}</span>
              {mode === "polygon" && ring.length >= 3 && <span className="gold semibold">المساحة تُحسب عند الحفظ</span>}
            </div>
          </Card>
        </div>
        <div className="sticky-actions">
          <Button variant="ghost" onClick={() => router.back()}>إلغاء</Button>
          <Button type="submit" variant="primary" size="lg" icon="check" loading={form.submitting}>حفظ الأصل</Button>
        </div>
      </form>
    </>
  );
}

export default function NewPropertyPage() { return <Suspense><NewProperty /></Suspense>; }
