# Skill: API آمن

## استخدمها عندما

تضيف endpoint أو mutation أو صلاحية أو تتعامل مع ملف/بيانات شخصية.

## قائمة التنفيذ

- عرّف actor وpermission وownership.
- تحقق من DTO على الخادم، ثم طبّق policy، ثم نفّذ transaction.
- استخدم allowlist للفرز والتصفية، وpagination، وrate limit حيث يلزم.
- لا تُرجع أسرارًا أو حقولًا داخلية.
- أضف audit event بعد نجاح العملية فقط، مع redaction للبيانات الحساسة.
- اختبر success وvalidation وunauthorized وforbidden وnot-found والتكرار.

## بوابة الجودة

يجب أن يفشل الاختبار إذا كان المستخدم يستطيع الوصول إلى سجل بغياب الصلاحية أو بتغيير `id` فقط.
