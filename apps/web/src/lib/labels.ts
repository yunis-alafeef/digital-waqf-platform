import type { Tone } from "@/components/ui";

type Dict = Record<string, { label: string; tone: Tone }>;

export const waqfTypes: Record<string, string> = { charitable: "خيري", family: "ذري (أهلي)", joint: "مشترك" };
export const recordStatus: Dict = { active: { label: "نشط", tone: "success" }, inactive: { label: "معطل", tone: "neutral" }, under_review: { label: "قيد المراجعة", tone: "warning" } };
export const propertyTypes: Record<string, string> = { agricultural: "أرض زراعية", plot: "عرصة / أرض", built: "مبنى معمور", shop: "محل تجاري", investment: "عقار استثماري" };
export const propertyStatus: Dict = { vacant: { label: "شاغر", tone: "info" }, leased: { label: "مؤجر", tone: "success" }, maintenance: { label: "تحت الصيانة", tone: "warning" } };
export const docTypes: Record<string, string> = { deed: "وثيقة وقف", basira: "بصيرة", contract: "عقد إيجار", survey: "مخطط / رفع مساحي", permit: "رخصة / تصريح", photo: "صورة ميدانية", receipt: "سند / إيصال", other: "أخرى" };
export const docStatus: Dict = { uploaded: { label: "مرفوعة", tone: "info" }, needs_review: { label: "تحتاج مراجعة", tone: "warning" }, approved: { label: "معتمدة", tone: "success" }, archived: { label: "مؤرشفة", tone: "neutral" }, queued: { label: "بالانتظار", tone: "neutral" }, processing: { label: "قيد المعالجة", tone: "info" }, failed: { label: "فشل", tone: "danger" } };
export const contractStatus: Dict = { draft: { label: "مسودة", tone: "neutral" }, active: { label: "ساري", tone: "success" }, expired: { label: "منتهي", tone: "warning" }, terminated: { label: "مفسوخ", tone: "danger" }, cancelled: { label: "ملغى", tone: "neutral" } };
export const frequencies: Record<string, string> = { monthly: "شهري", quarterly: "ربع سنوي", semiannual: "نصف سنوي", annual: "سنوي" };
export const invoiceStatus: Dict = { paid: { label: "مسدد", tone: "success" }, partial: { label: "مسدد جزئيًا", tone: "warning" }, overdue: { label: "متأخر", tone: "danger" }, due: { label: "مستحق", tone: "gold" } };
export const paymentMethods: Record<string, string> = { cash: "نقدًا", bank_transfer: "تحويل بنكي", cheque: "شيك", mobile_wallet: "محفظة إلكترونية" };
export const txCategories: Record<string, Record<string, string>> = {
  revenue: { rent: "إيجارات", donation: "تبرعات وهبات", investment: "عوائد استثمار", sale: "بيع غلال", other: "إيرادات أخرى" },
  expense: { maintenance: "صيانة وترميم", salaries: "أجور ومكافآت", utilities: "خدمات ومرافق", legal: "رسوم قضائية وقانونية", disbursement: "صرف استحقاقات", survey: "حصر ومساحة", services: "خدمات عامة", other: "مصروفات أخرى" },
};
export const categoryLabel = (type: string, category: string) => txCategories[type]?.[category] ?? category;
export const requestTypes: Record<string, string> = { rental: "طلب استئجار", maintenance: "طلب صيانة", entitlement: "طلب استحقاق", inquiry: "استفسار", report: "بلاغ تعدٍ", complaint: "شكوى" };
export const requestStatus: Dict = { new: { label: "جديد", tone: "gold" }, in_review: { label: "قيد المراجعة", tone: "info" }, accepted: { label: "مقبول", tone: "success" }, rejected: { label: "مرفوض", tone: "danger" }, completed: { label: "مكتمل", tone: "success" } };
export const encroachmentStatus: Dict = { open: { label: "مفتوح", tone: "danger" }, under_followup: { label: "قيد المتابعة", tone: "warning" }, resolved: { label: "تمت المعالجة", tone: "success" } };
export const severity: Dict = { low: { label: "منخفضة", tone: "info" }, medium: { label: "متوسطة", tone: "warning" }, high: { label: "عالية", tone: "danger" } };
export const runStatus: Dict = { draft: { label: "بانتظار الاعتماد", tone: "warning" }, approved: { label: "معتمد", tone: "success" } };
export const disbursementStatus: Dict = { pending: { label: "بانتظار الصرف", tone: "warning" }, paid: { label: "تم الصرف", tone: "success" } };
export const roles: Record<string, string> = { system_admin: "مدير النظام", waqf_officer: "موظف الأوقاف", field_agent: "المندوب الميداني", nazir: "الناظر / الوكيل", tenant: "مستأجر", beneficiary: "مستفيد" };
export const actions: Record<string, string> = { create: "إضافة", update: "تعديل", archive: "أرشفة", login: "تسجيل دخول", logout: "تسجيل خروج", approve: "اعتماد", renew: "تجديد", terminate: "إنهاء", issue_receipt: "إصدار سند", compute: "احتساب", disburse: "صرف", status_change: "تغيير حالة", add_note: "ملاحظة", upload: "رفع وثيقة", dispatch_alerts: "إرسال تنبيهات", survey: "حصر ميداني", register: "تسجيل حساب", change_password: "تغيير كلمة المرور", update_profile: "تحديث الملف الشخصي", locate: "تحديد موقع", view_file: "عرض وثيقة" };
export const tables: Record<string, string> = { waqfs: "الأوقاف", waqifs: "الواقفون", properties: "الأصول", gis_parcels: "الحصر الجغرافي", documents: "الوثائق", lease_contracts: "العقود", tenants: "المستأجرون", payments: "سندات القبض", invoices: "الفواتير", financial_transactions: "المعاملات المالية", beneficiaries: "المستفيدون", waqif_conditions: "شروط الواقفين", waqf_beneficiaries: "الاستحقاقات", distribution_runs: "كشوف التوزيع", disbursements: "الصرف", service_requests: "الطلبات", users: "المستخدمون", encroachments: "التعديات" };
export const pick = (dict: Dict, key: unknown) => dict[String(key)] ?? { label: String(key ?? "—"), tone: "neutral" as Tone };
