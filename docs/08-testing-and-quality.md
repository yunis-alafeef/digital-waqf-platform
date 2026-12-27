# الاختبار والجودة

## طبقات الاختبار

- Unit: قواعد النسب، انتقال الحالات، صلاحيات المجال، حساب المساحة/المال.
- Integration: API + PostgreSQL/PostGIS، migrations، storage adapter، OCR adapter mock.
- Contract: OpenAPI schemas، DTOs، أخطاء موحدة.
- E2E: login، إضافة وقف/أصل، رسم حدود، رفع وثيقة ومراجعة OCR، عقد وفاتورة ودفع، طلب ومتابعة.
- Security: IDOR، privilege escalation، رفع ملف، brute force، XSS، injection.
- Accessibility: keyboard، focus، labels، contrast، RTL، قارئ شاشة أساسي.
- Performance: قوائم كبيرة، بحث OCR، خريطة، تقرير مالي.

## سيناريو قبول حرج

```text
Given موظف مخول ووقف فعال وأصل شاغر
When ينشئ الموظف عقدًا صحيحًا ثم يصدر النظام فاتورة
And يسجل المستأجر دفعة صحيحة
Then تصبح الفاتورة مسددة/جزئية حسب الرصيد
And يظهر إيصال فريد
And يسجل audit log لكل تغيير
And لا يستطيع المستأجر رؤية وثيقة وقف غير مرتبطة به
```

## بوابة الإصدار

lint/typecheck أخضران، unit/integration/e2e حرجة ناجحة، coverage ليست غاية منفردة لكن قواعد المجال الحرجة مغطاة، migrations تعمل من الصفر، لا أسرار أو بيانات حقيقية، smoke test بعد النشر، وخطة rollback.
