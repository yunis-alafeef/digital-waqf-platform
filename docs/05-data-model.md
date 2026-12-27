# نموذج البيانات وقواعد المجال

## الجداول الأساسية من وثيقة التخرج

`roles`, `permissions`, `role_permissions`, `users`, `audit_logs`, `waqifs`, `waqfs`, `properties`, `gis_parcels`, `documents`, `waqif_conditions`, `beneficiaries`, `waqf_beneficiaries`, `tenants`, `lease_contracts`, `invoices`, `payments`, `disbursements`, `service_requests`.

## العلاقات

```mermaid
erDiagram
  ROLES ||--o{ USERS : has
  WAQIFS ||--o{ WAQFS : establishes
  WAQFS ||--o{ PROPERTIES : owns
  PROPERTIES ||--|| GIS_PARCELS : mapped_by
  WAQFS ||--o{ DOCUMENTS : references
  PROPERTIES ||--o{ DOCUMENTS : supports
  WAQFS ||--o{ WAQIF_CONDITIONS : defines
  WAQFS ||--o{ WAQF_BENEFICIARIES : allocates
  BENEFICIARIES ||--o{ WAQF_BENEFICIARIES : receives
  PROPERTIES ||--o{ LEASE_CONTRACTS : leased
  TENANTS ||--o{ LEASE_CONTRACTS : signs
  LEASE_CONTRACTS ||--o{ INVOICES : generates
  INVOICES ||--o{ PAYMENTS : settled_by
  WAQF_BENEFICIARIES ||--o{ DISBURSEMENTS : paid
  USERS ||--o{ SERVICE_REQUESTS : submits
```

## قواعد يجب تنفيذها بقاعدة البيانات والتطبيق

- unique: phone/email/national id حسب سياسة الهوية، property_code، contract_number، receipt_number.
- العقد: `start_date < end_date`، `annual_rent >= 0`، ولا عقدان ساريان متداخلان لنفس الأصل.
- الاستحقاق: `share_percentage` بين 0 و100، ومجموع النسب لا يتجاوز 100 للوقف/الفترة.
- الدفع: `amount_paid > 0`، لا يتجاوز الرصيد إلا بسياسة overpayment صريحة، وidempotency.
- الوثيقة: hash بطول 64 hex، وMIME allowlist وحجم أقصى configurable.
- الجغرافيا: geometry valid، SRID موثق، polygon غير ذاتي التقاطع، المساحة مصدرها geometry لا إدخال حر فقط.
- التدقيق: لا update/delete على audit log من واجهة التطبيق.

## تحسينات على قاموس الوثيقة الأصلية

أضيفوا عند التنفيذ حقولًا مثل `updated_at`, `deleted_at`, `version`, `created_by`, `updated_by`, `status_reason`, و`reviewed_by` حيث تناسب. أضيفوا للوثائق `mime_type`, `size_bytes`, `ocr_status`, `ocr_confidence`, `original_filename`, و`retention_until`. هذه ليست تغييرات صامتة؛ يجب إصدار migration وADR.
