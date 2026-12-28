import type { IconName } from "@/components/icons";

export type NavLink = { href: string; label: string; perm?: string[]; badge?: "requests" | "alerts" };
export type NavGroup = { id: string; label: string; icon: IconName; href?: string; perm?: string[]; children?: NavLink[] };
export type NavSection = { label: string; items: NavGroup[] };

/** هيكل القائمة الجانبية: كل وحدة مقسمة إلى صفحات (إضافة، سجل، كشف…). */
export const navigation: NavSection[] = [
  { label: "الرئيسية", items: [{ id: "home", label: "لوحة التحكم", icon: "dashboard", href: "/dashboard", perm: ["waqfs.view"] }] },
  {
    label: "الأوقاف والأصول",
    items: [
      { id: "waqfs", label: "الأوقاف", icon: "waqf", perm: ["waqfs.view"], children: [
        { href: "/dashboard/waqfs", label: "سجل الأوقاف" },
        { href: "/dashboard/waqfs/new", label: "إضافة وقف", perm: ["waqfs.create"] },
        { href: "/dashboard/waqfs/waqifs", label: "الواقفون" },
        { href: "/dashboard/waqfs/report", label: "كشف الأوقاف" },
      ] },
      { id: "properties", label: "الأصول والممتلكات", icon: "asset", perm: ["waqfs.view"], children: [
        { href: "/dashboard/properties", label: "سجل الأصول" },
        { href: "/dashboard/properties/new", label: "إضافة أصل", perm: ["waqfs.create"] },
        { href: "/dashboard/properties/map", label: "خريطة الحصر" },
        { href: "/dashboard/properties/encroachments", label: "التعديات" },
      ] },
      { id: "documents", label: "الوثائق", icon: "document", perm: ["documents.view"], children: [
        { href: "/dashboard/documents", label: "سجل الوثائق" },
        { href: "/dashboard/documents/new", label: "رفع وثيقة", perm: ["documents.upload"] },
        { href: "/dashboard/documents/report", label: "كشف الوثائق" },
      ] },
    ],
  },
  {
    label: "المصارف والاستحقاق",
    items: [
      { id: "beneficiaries", label: "المستفيدون والشروط", icon: "heart", perm: ["beneficiaries.manage", "distribution.compute", "distribution.approve"], children: [
        { href: "/dashboard/beneficiaries", label: "سجل المستفيدين", perm: ["beneficiaries.manage"] },
        { href: "/dashboard/beneficiaries/conditions", label: "شروط الواقفين", perm: ["beneficiaries.manage"] },
        { href: "/dashboard/beneficiaries/distribution", label: "احتساب التوزيع", perm: ["distribution.compute"] },
        { href: "/dashboard/beneficiaries/runs", label: "كشوف التوزيع", perm: ["distribution.compute", "distribution.approve"] },
        { href: "/dashboard/beneficiaries/disbursements", label: "سجل الصرف", perm: ["distribution.compute", "distribution.approve"] },
      ] },
    ],
  },
  {
    label: "الاستثمار والمالية",
    items: [
      { id: "contracts", label: "العقود والإيجارات", icon: "contract", perm: ["contracts.manage", "contracts.approve"], children: [
        { href: "/dashboard/contracts", label: "سجل العقود" },
        { href: "/dashboard/contracts/new", label: "عقد جديد", perm: ["contracts.manage"] },
        { href: "/dashboard/contracts/tenants", label: "المستأجرون" },
        { href: "/dashboard/contracts/alerts", label: "تنبيهات الانتهاء", badge: "alerts" },
      ] },
      { id: "finance", label: "المالية والتحصيل", icon: "wallet", perm: ["finance.record", "finance.reports"], children: [
        { href: "/dashboard/finance", label: "الملخص المالي" },
        { href: "/dashboard/finance/invoices", label: "المستحقات والفواتير" },
        { href: "/dashboard/finance/receipts", label: "سندات القبض" },
        { href: "/dashboard/finance/transactions", label: "الإيرادات والمصروفات" },
        { href: "/dashboard/finance/arrears", label: "كشف المتأخرات" },
        { href: "/dashboard/finance/statement", label: "كشف حساب وقف" },
      ] },
    ],
  },
  {
    label: "الخدمات",
    items: [
      { id: "requests", label: "الطلبات الإلكترونية", icon: "inbox", perm: ["requests.handle"], children: [
        { href: "/dashboard/requests", label: "صندوق الطلبات", badge: "requests" },
        { href: "/dashboard/requests/new", label: "تسجيل طلب" },
      ] },
    ],
  },
  {
    label: "النظام",
    items: [
      { id: "users", label: "المستخدمون والصلاحيات", icon: "users", href: "/dashboard/users", perm: ["users.manage"] },
      { id: "audit", label: "سجل التدقيق", icon: "history", href: "/dashboard/audit", perm: ["audit.view"] },
      { id: "settings", label: "الملف الشخصي", icon: "settings", href: "/dashboard/settings" },
    ],
  },
];

export function allowed(perm: string[] | undefined, can: (...p: string[]) => boolean) { return !perm || can(...perm); }

export function flatLinks() {
  const out: { href: string; label: string; group: string; icon: IconName; perm?: string[] }[] = [];
  for (const s of navigation) for (const g of s.items) {
    if (g.href) out.push({ href: g.href, label: g.label, group: s.label, icon: g.icon, perm: g.perm });
    for (const c of g.children ?? []) out.push({ href: c.href, label: c.label, group: g.label, icon: g.icon, perm: c.perm ?? g.perm });
  }
  return out;
}
