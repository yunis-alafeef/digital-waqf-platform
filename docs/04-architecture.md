# المعمارية

## القرار

ابدؤوا بـ modular monolith TypeScript بحدود وحدات واضحة، وليس microservices. افصلوا OCR والتنبيهات والمعالجة الثقيلة كـ workers/queue عندما يلزم. هذا يحافظ على سرعة مشروع التخرج ويترك باب الفصل لاحقًا.

## الطبقات

```text
Web UI (Next.js, RTL)
        ↓ typed client / validation
API (HTTP, auth, rate limit, DTO)
        ↓
Application (use cases, authorization, transactions)
        ↓
Domain (entities, policies, financial rules)
        ↓
Adapters (PostgreSQL/PostGIS, object storage, OCR, notifications)
```

قاعدة الاعتماد: domain لا يعرف Next.js أو Express أو ORM أو مزود تخزين.

## المكونات

- PostgreSQL + PostGIS: بيانات المجال والـgeometry.
- Object storage متوافق S3: ملفات الوثائق والمرفقات؛ لا تجعل `file_path` رابطًا عامًا.
- OCR worker: يستقبل `document_id` ويكتب job status ونسخة نص غير موثوقة حتى يراجعها إنسان.
- Queue: OCR والتنبيهات وتوليد التقارير.
- Cache اختياري للقوائم والمؤشرات، مع invalidation واضح.
- Observability: structured logs، metrics، tracing/request id، health/readiness.

## قرارات API

- REST versioned تحت `/api/v1` مع OpenAPI.
- pagination cursor أو page/limit ثابت، filtering وsorting allowlist.
- أخطاء موحدة: `{ code, message, details, requestId }`.
- idempotency key للرفع والدفع وإنشاء سند القبض.
- لا تُرجع DTOs حقولًا داخلية مثل `password_hash` أو raw storage path.

## تدفق الوثيقة

```mermaid
sequenceDiagram
  actor U as الموظف
  participant W as Web
  participant A as API
  participant S as Object Storage
  participant Q as OCR Worker
  participant DB as PostgreSQL
  U->>W: اختيار ملف وmetadata
  W->>A: طلب رفع موقّع
  A->>S: حفظ الملف
  A->>DB: metadata + SHA-256 + status=uploaded
  A->>Q: enqueue(document_id)
  Q->>S: قراءة الملف
  Q->>DB: OCR text + confidence + status=needs_review
  U->>W: مراجعة وتصحيح
  W->>A: approved text
  A->>DB: حفظ النسخة المصححة + audit
```

## اختيارات تقنية يجب تثبيتها قبل التنفيذ

Next.js للويب، Node.js API (Express أو Fastify وفق خبرة الفريق)، PostgreSQL/PostGIS، Zod للتحقق، ORM/SQL layer مع migrations، MapLibre أو Leaflet للخرائط، Playwright E2E، Vitest/Jest للوحدة، Docker للتشغيل المحلي.
