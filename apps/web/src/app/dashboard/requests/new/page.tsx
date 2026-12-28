"use client";

import { useRouter } from "next/navigation";
import { RequestForm } from "@/components/forms/request-form";
import { useOverlay } from "@/components/overlay";
import { Card, PageHeader } from "@/components/ui";
import { useLookups } from "@/lib/lookups";

export default function NewRequestPage() {
  const router = useRouter();
  const { toast } = useOverlay();
  const lookups = useLookups();
  return (
    <>
      <PageHeader eyebrow="الطلبات ← تسجيل" title="تسجيل طلب حضوري" description="لمن يراجع المكتب مباشرة: يُسجل الطلب ويُعطى المراجع رقمًا لتتبعه من البوابة." />
      <Card className="mx-auto" ><div style={{ maxWidth: 760, margin: "0 auto" }}>
        <RequestForm endpoint="/requests" properties={lookups?.properties} onDone={(r) => { toast({ tone: "success", title: "تم تسجيل الطلب", description: "أعطِ المراجع رقم الطلب للتتبع", reference: r.reference_number }); router.push("/dashboard/requests"); }} />
      </div></Card>
    </>
  );
}
