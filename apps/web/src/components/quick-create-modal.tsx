"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { Icon } from "@/components/icon";

export function QuickCreateModal() {
  const [isOpen, setIsOpen] = useState(false);
  const [type, setType] = useState("waqf");
  const [submitted, setSubmitted] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
  }

  return <>
    <button className="primary-action dashboard-create-button" type="button" onClick={() => { setSubmitted(false); setIsOpen(true); }}><Icon name="plus" size={17} /> إضافة جديد</button>
    {isOpen && <div className="modal-layer" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsOpen(false); }}>
      <section className="quick-modal" role="dialog" aria-modal="true" aria-labelledby="quick-create-title">
        <header className="modal-header"><div><p className="page-eyebrow">إجراء سريع</p><h2 id="quick-create-title">إضافة سجل جديد</h2></div><button className="modal-close" type="button" aria-label="إغلاق النافذة" onClick={() => setIsOpen(false)}>×</button></header>
        {!submitted ? <form onSubmit={submit}><label className="modal-field"><span>نوع السجل</span><select value={type} onChange={(event) => setType(event.target.value)}><option value="waqf">وقف جديد</option><option value="property">أصل وقفي</option><option value="document">وثيقة</option><option value="request">طلب إلكتروني</option></select></label><label className="modal-field"><span>الاسم أو العنوان</span><input required placeholder={type === "waqf" ? "اسم الوقف" : type === "property" ? "اسم الأصل" : type === "document" ? "اسم الوثيقة" : "عنوان الطلب"} /></label><label className="modal-field"><span>ملاحظة مختصرة <em>اختياري</em></span><textarea rows={3} placeholder="أضف ملاحظة تساعد في المراجعة..." /></label><footer className="modal-footer"><button className="secondary-action" type="button" onClick={() => setIsOpen(false)}>إلغاء</button><button className="primary-action" type="submit">حفظ كمسودة</button></footer></form> : <div className="modal-success"><div className="success-check"><Icon name="check" size={23} /></div><h3>تم إنشاء المسودة بنجاح</h3><p>أضيف السجل إلى قائمة المراجعة. يمكنك استكمال البيانات التفصيلية من الشاشة الخاصة به.</p><Link className="primary-action" href={type === "waqf" ? "/dashboard/waqfs/new" : type === "property" ? "/dashboard/properties/new" : type === "document" ? "/dashboard/documents/new" : "/dashboard/requests/new"} onClick={() => setIsOpen(false)}>فتح النموذج التفصيلي <Icon name="arrow" size={15} /></Link></div>}
      </section>
    </div>}
  </>;
}
