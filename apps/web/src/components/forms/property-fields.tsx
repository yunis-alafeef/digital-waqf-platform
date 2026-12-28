"use client";

import { SelectField, TextArea, TextField } from "@/components/ui";
import type { useForm } from "@/lib/hooks";
import type { Lookups } from "@/lib/lookups";
import { propertyStatus, propertyTypes } from "@/lib/labels";
import { districts } from "./waqf-fields";

export type PropertyValues = { waqf_id: string; property_name: string; property_type: string; address: string; district: string; area_sqm: string; estimated_value: string; status: string; description: string };
export const emptyProperty: PropertyValues = { waqf_id: "", property_name: "", property_type: "", address: "", district: "", area_sqm: "", estimated_value: "", status: "vacant", description: "" };
export const propertyPayload = (v: PropertyValues) => ({ ...v, waqf_id: Number(v.waqf_id) || undefined, area_sqm: v.area_sqm === "" ? null : Number(v.area_sqm), estimated_value: v.estimated_value === "" ? null : Number(v.estimated_value) });

export function PropertyFields({ form, lookups }: { form: ReturnType<typeof useForm<PropertyValues>>; lookups: Lookups | null }) {
  return (
    <div className="form-grid">
      <SelectField wrapClass="span-2" label="الوقف التابع له" required placeholder="اختر الوقف" options={lookups?.waqfs ?? []} {...form.bind("waqf_id")} />
      <TextField label="اسم الأصل" required placeholder="مثال: محلات سوق المشنة" {...form.bind("property_name")} />
      <SelectField label="نوع الأصل" required placeholder="اختر النوع" options={propertyTypes} {...form.bind("property_type")} />
      <SelectField label="المديرية" placeholder="اختر" options={districts.map((d) => ({ value: d, label: d }))} {...form.bind("district")} />
      <TextField label="العنوان التفصيلي" placeholder="الحي، الشارع، معلم قريب" {...form.bind("address")} />
      <TextField label="المساحة" type="number" min={0} inputMode="decimal" addon="م²" hint="تُحسب تلقائيًا عند رسم الحدود" {...form.bind("area_sqm")} />
      <TextField label="القيمة التقديرية" type="number" min={0} inputMode="numeric" addon="ر.ي" {...form.bind("estimated_value")} />
      <SelectField label="الحالة الحالية" options={Object.fromEntries(Object.entries(propertyStatus).map(([k, v]) => [k, v.label]))} {...form.bind("status")} />
      <TextArea wrapClass="span-2" label="الوصف" rows={3} placeholder="الحدود، المكونات، الملاحظات الميدانية" {...form.bind("description")} />
    </div>
  );
}
