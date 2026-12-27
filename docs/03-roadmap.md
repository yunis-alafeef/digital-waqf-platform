# خارطة الطريق وخطة المستودع

## خطة 16 أسبوعًا

| الأسابيع | المخرجات | بوابة القرار |
|---|---|---|
| 1–2 | تثبيت النطاق، مقابلات، glossary، persona، wireframes | اعتماد المتطلبات |
| 3–4 | ERD، API contracts، architecture، threat model، design tokens | اعتماد التصميم |
| 5–6 | repo، CI، auth/RBAC، layout، migrations/seed | demo الأساس |
| 7–9 | الأوقاف والأصول والخريطة وحالات التعدي | قبول الحصر |
| 10–11 | الوثائق، التخزين، hashing، OCR والمراجعة | قبول الأرشفة |
| 12–13 | الشروط، المستفيدون، العقود، الفواتير، السداد | قبول الدورة المالية |
| 14 | الطلبات والإشعارات والتقارير | قبول الخدمات |
| 15 | hardening، performance، accessibility، backup/restore | release candidate |
| 16 | UAT، إصلاحات، توثيق، عرض ودفاع | release 1.0 |

## بنية المستودع المقترحة

```text
waqf-platform/
├─ apps/
│  ├─ web/                 # Next.js + RTL UI
│  └─ api/                 # Node.js API / workers
├─ packages/
│  ├─ domain/              # entities, use cases, policies
│  ├─ db/                  # schema, migrations, repositories
│  ├─ ui/                  # shared components and tokens
│  └─ config/              # eslint, tsconfig, env schema
├─ docs/                   # project source of truth
├─ infra/                  # docker, deploy, backups
├─ e2e/                    # Playwright scenarios
├─ .github/                # workflows, issue/PR templates
├─ AGENTS.md
└─ DESIGN.md
```

## أسلوب GitHub

- `main` محمي ولا يعمل عليه push مباشر.
- فروع قصيرة: `feat/FR-02-property-map`، `fix/SEC-03-file-access`.
- PR صغير يربط issue ويذكر الاختبارات ولقطات الواجهة ومخاطر migration.
- labels: `area:*`, `type:*`, `priority:P0..P3`, `status:*`.
- Definition of Ready: متطلب واضح، صلاحية معروفة، تصميم/API متفق عليه، معيار قبول.
- Definition of Done: كود، tests، review، docs، audit/security check، لا TODO حرج.
