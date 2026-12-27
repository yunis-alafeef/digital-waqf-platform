# التشغيل المحلي وربط Supabase

## 1. المتطلبات

- Node.js 20.9 أو أحدث.
- حساب Supabase وصلاحية إنشاء مشروع داخل Organization محددة.
- Supabase CLI 3.x.

## 2. تثبيت الاعتمادات

من جذر المشروع:

```bash
npm install
```

## 3. تسجيل الدخول وإنشاء المشروع

```bash
supabase login
supabase projects list
supabase projects create digital-waqf-platform --org-id YOUR_ORG_ID --db-password YOUR_DB_PASSWORD --region ap-southeast-1
```

اختروا Organization والمنطقة وفق حسابكم قبل تنفيذ الإنشاء. لا تضعوا كلمة مرور قاعدة البيانات في Git أو في issue.

## 4. الربط والتطبيق

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
supabase gen types typescript --linked > packages/db/src/database.types.ts
```

بعد ذلك انسخوا بيانات المشروع العامة إلى `apps/web/.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_KEY
```

لا يحتاج المتصفح إلى `SUPABASE_SERVICE_ROLE_KEY`؛ إن احتاجه worker مستقبلي، يبقى server-only ولا يُضاف إلى `NEXT_PUBLIC_*`.

## 5. التشغيل والتحقق

```bash
npm run typecheck
npm run build
npm run dev
```

افتحوا `http://localhost:3000`. الصفحة الأولية تقرأ عدد الأوقاف من Supabase، وتفشل بأمان إذا لم توجد متغيرات البيئة.

## 6. ملاحظات قاعدة البيانات

- migration الأساسية في `supabase/migrations/20261228000000_initial_schema.sql`.
- PostGIS وRLS مفعّلان في migration.
- سياسات RLS الحالية هي سياسة تأسيس أولية؛ يجب توسيعها قبل أي بيانات حقيقية وفق مصفوفة الصلاحيات في `docs/01-requirements.md`.
- لا تستخدموا `supabase db reset` على مشروع بعيد؛ هذا الأمر مخصص للبيئة المحلية وقد يحذف بياناتها.
