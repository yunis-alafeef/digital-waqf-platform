export const roles = ["system_admin", "waqf_officer", "field_agent", "nazir", "tenant", "beneficiary"] as const;
export type Role = (typeof roles)[number];

export const permissionCatalog = {
  "users.manage": "إدارة الحسابات والأدوار",
  "waqfs.view": "عرض الأوقاف والأصول",
  "waqfs.create": "إضافة وقف أو أصل",
  "waqfs.update": "تعديل الأوقاف والأصول",
  "waqfs.archive": "تعطيل وأرشفة السجلات",
  "survey.write": "الحصر الميداني والتعديات",
  "documents.view": "عرض الوثائق",
  "documents.upload": "رفع الوثائق",
  "documents.archive": "أرشفة الوثائق",
  "beneficiaries.manage": "إدارة الشروط والمستفيدين",
  "distribution.compute": "احتساب الاستحقاقات",
  "distribution.approve": "اعتماد الاستحقاقات والصرف",
  "contracts.manage": "إعداد ومتابعة العقود",
  "contracts.approve": "اعتماد العقود",
  "finance.record": "تسجيل المعاملات والسندات",
  "finance.reports": "التقارير المالية",
  "requests.handle": "معالجة الطلبات",
  "audit.view": "مراجعة سجل العمليات",
  "export": "التصدير والطباعة",
} as const;
export type Permission = keyof typeof permissionCatalog;

const all = Object.keys(permissionCatalog) as Permission[];

export const rolePermissions: Record<Role, Permission[]> = {
  system_admin: all,
  waqf_officer: ["waqfs.view", "waqfs.create", "waqfs.update", "waqfs.archive", "survey.write", "documents.view", "documents.upload", "documents.archive", "beneficiaries.manage", "distribution.compute", "contracts.manage", "finance.record", "finance.reports", "requests.handle", "export"],
  field_agent: ["waqfs.view", "survey.write", "documents.view", "documents.upload"],
  nazir: ["waqfs.view", "documents.view", "beneficiaries.manage", "distribution.compute", "distribution.approve", "contracts.approve", "finance.reports", "export"],
  tenant: [],
  beneficiary: [],
};

export const roleLabels: Record<Role, string> = {
  system_admin: "مدير النظام",
  waqf_officer: "موظف الأوقاف",
  field_agent: "المندوب الميداني",
  nazir: "الناظر / الوكيل",
  tenant: "مستأجر",
  beneficiary: "مستفيد",
};

export function effectivePermissions(role: Role, custom?: string[] | null): Permission[] {
  if (custom && custom.length) return custom.filter((p): p is Permission => p in permissionCatalog);
  return rolePermissions[role];
}

export function isStaff(role: Role): boolean {
  return role !== "tenant" && role !== "beneficiary";
}
