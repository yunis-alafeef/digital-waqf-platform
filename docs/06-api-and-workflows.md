# API وسير العمل

## موارد API المقترحة

| المجال | endpoints نموذجية |
|---|---|
| Auth | `POST /auth/login`, `POST /auth/logout`, `GET /me` |
| Waqfs | `GET/POST /waqfs`, `GET/PATCH /waqfs/:id` |
| Properties | `GET/POST /properties`, `PATCH /properties/:id`, `POST /properties/:id/survey` |
| GIS | `GET/PUT /properties/:id/parcel`, `POST /properties/:id/encroachments` |
| Documents | `POST /documents/upload-intent`, `POST /documents/:id/ocr`, `PATCH /documents/:id/review` |
| Contracts | `GET/POST /contracts`, `POST /contracts/:id/renew`, `POST /contracts/:id/terminate` |
| Finance | `GET/POST /invoices`, `POST /invoices/:id/payments`, `POST /disbursements/preview` |
| Requests | `POST /service-requests`, `GET/PATCH /service-requests/:id/status` |
| Audit | `GET /audit-logs` |

## سيناريو: إنشاء أصل

1. يتحقق الخادم من `property:create` ومن صلاحية المستخدم على الوقف.
2. يتحقق DTO من النوع والحالة والحقول.
3. تنفذ transaction لإنشاء الأصل وأي survey ابتدائي.
4. يُكتب audit event بعد نجاح transaction.
5. تعاد resource DTO ورسالة نجاح؛ الفشل لا يترك سجلًا نصف مكتمل.

## سيناريو: دفع فاتورة

1. يتحقق الخادم من `invoice:pay` وidempotency key.
2. يقفل الفاتورة transactionally، يحسب الرصيد، ويمنع التكرار.
3. ينشئ payment وreceipt، ويحدث status وفق الرصيد.
4. يسجل العملية ويصدر event للإشعار والتقرير.
5. لا يُسمح بتعديل payment المعتمد؛ التصحيح عبر reversal موثق.

## سيناريو: اعتماد الاستحقاقات

الاحتساب = صافي الغلة المتاح × النسبة المعتمدة، مع rounding policy موثقة. يعرض النظام preview، ثم يحتاج اعتمادًا منفصلًا، ثم ينشئ disbursements. أي فرق rounding يسجل في بند تسوية لا يختفي.

## حالات عامة

كل mutation يعيد حالة صريحة ويمنع الانتقالات غير المسموحة. استخدم state machine أو policy function بدل strings موزعة في الواجهة.
