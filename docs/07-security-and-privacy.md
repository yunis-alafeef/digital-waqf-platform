# الأمن والخصوصية

## نموذج التهديد المختصر

الأصول الحساسة: وثائق الوقف، أرقام الهوية، IBAN، العقود، السجلات المالية، بيانات المواقع، وسجل التدقيق. التهديدات: حساب مخترق، IDOR، رفع ملف خبيث، تسريب OCR، تزوير سجل، CSRF/XSS، إساءة استخدام الصلاحيات، وفقدان النسخ الاحتياطية.

## الضوابط

- TLS، secure cookies، CSRF protection عند cookie auth، rate limiting، lockout تدريجي، وMFA كتحسين لاحق.
- Argon2id أو bcrypt لكلمات المرور؛ لا تخزن plaintext أو tokens في logs.
- تحقق server-side لكل permission ولكل ownership؛ لا تعتمد على إخفاء زر في UI.
- file allowlist، فحص MIME ومحتوى الملف، حد حجم، malware scan عند الإمكان، أسماء عشوائية، storage خاص، signed URLs قصيرة.
- تشفير الأسرار عبر environment/secret manager. راجع ما إذا كانت الهوية وIBAN تحتاج تشفيرًا على مستوى الحقل.
- audit append-only، request id، before/after redacted، hash chain أو WORM storage عند الإمكان.
- نسخ احتياطي مشفر، اختبار restore دوري، وفصل صلاحية النسخ عن صلاحية التطبيق.
- retention: لا تحتفظ ببيانات لا حاجة لها، ولا تمنح export شاملًا إلا بموافقة وصلاحية.
- رسائل الخطأ لا تكشف وجود مستخدم أو تفاصيل داخلية.

## بوابات أمن PR

SAST/dependency audit، فحص الأسرار، اختبار authorization سلبي، مراجعة file access، ومراجعة migration. يجب إغلاق P0/P1 قبل العرض النهائي.

هذا توجيه هندسي وليس استشارة قانونية؛ اعتمدوا سياسة الجهة المشرفة والأنظمة المحلية قبل الإنتاج.
