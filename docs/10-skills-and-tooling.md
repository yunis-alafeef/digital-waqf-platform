# المهارات والأدوات

## قرار `awesome-design-md`

المستودع المذكور يجمع ملفات `DESIGN.md` التي تصف الجو البصري، الألوان، الخطوط، المكونات، التخطيط، العمق، responsive، وما يجب/لا يجب فعله. وهو منهج ممتاز للاتساق مع وكلاء البرمجة، لكنه لا يغني عن wireframes أو usability testing أو design tokens قابلة للاستهلاك. لذلك أضيفنا `DESIGN.md` خاصًا بالمنصة داخل الجذر، بدل نسخ تصميم GitHub أو Vercel أو علامة أخرى.

## المهارات الأساسية للفريق

| المجال | المهارة | المخرج |
|---|---|---|
| Domain | فهم الوقف والعقود والتحصيل والاستحقاق | glossary + rules |
| Frontend | React/Next.js/TypeScript/RTL/accessibility | screens + components |
| Backend | REST/OpenAPI/auth/validation/transactions | API + tests |
| Data | PostgreSQL/PostGIS/indexes/migrations | schema + queries |
| GIS | GeoJSON، polygons، CRS، field survey | map workflow |
| Documents | object storage، hashing، OCR review | archive pipeline |
| Security | OWASP، RBAC، threat modeling، secrets | threat model + checks |
| Quality | unit/integration/E2E/performance | release evidence |
| Delivery | GitHub Flow، CI/CD، Docker، backups | reproducible deployment |

## stack مقترح متزن

Next.js + TypeScript، Node.js API، PostgreSQL/PostGIS، Tailwind CSS، Zod، OpenAPI، MapLibre/Leaflet، object storage S3-compatible، OCR adapter قابل للتبديل، Vitest، Playwright، Docker، GitHub Actions.

لا تعتمدوا خدمة مدفوعة أو تكاملًا خارجيًا قبل توثيق التكلفة، الخصوصية، وخطة بديلة محلية.

## مراجع العمل

- [awesome-design-md](https://github.com/VoltAgent/awesome-design-md) — مرجع صياغة أنظمة التصميم للوكلاء.
- [Stitch DESIGN.md format](https://stitch.withgoogle.com/docs/design-md/) — بنية أقسام DESIGN.md المشار إليها في المستودع.

## تعريف المهارة الجاهزة للاستخدام

كل مهارة لا تُعد «مضافة» بمجرد ذكر مكتبة؛ يجب أن يكون لها README أو قرار/مثال أو اختبار أو checklist يوضح متى تستخدم، وما حدودها، وكيف تتكامل مع هذا المشروع.
