"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";

const navigation = [
  { href: "/dashboard", label: "نظرة عامة", icon: "⌂" },
  { href: "/dashboard/waqfs", label: "الأوقاف", icon: "و" },
  { href: "/dashboard/properties", label: "الممتلكات والحصر", icon: "⌖" },
  { href: "/dashboard/documents", label: "الوثائق و OCR", icon: "▤" },
  { href: "/dashboard/contracts", label: "العقود والإيجارات", icon: "▥" },
  { href: "/dashboard/finance", label: "المالية والتحصيل", icon: "ر" },
  { href: "/dashboard/requests", label: "الطلبات والخدمات", icon: "✦" },
];

const administration = [
  { href: "/dashboard/beneficiaries", label: "الشروط والمستفيدون", icon: "◇" },
  { href: "/dashboard/audit", label: "سجل التدقيق", icon: "◌" },
  { href: "/dashboard/users", label: "المستخدمون والصلاحيات", icon: "♙" },
  { href: "/dashboard/settings", label: "إعدادات المنصة", icon: "⚙" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="sidebar-brand" href="/dashboard">
          <span className="brand-mark small">و</span>
          <span><strong>منصة وقف</strong><small>الإدارة الرقمية</small></span>
        </Link>
        <nav className="sidebar-nav" aria-label="التنقل الرئيسي">
          <p className="nav-label">مساحة العمل</p>
          {navigation.map((item) => <NavItem key={item.href} item={item} active={pathname === item.href} />)}
          <p className="nav-label administration-label">الإدارة</p>
          {administration.map((item) => <NavItem key={item.href} item={item} active={pathname === item.href} />)}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user"><span className="avatar">ي</span><span><strong>يونس العفيف</strong><small>مدير النظام</small></span></div>
          <button className="logout-button" type="button" onClick={signOut}>تسجيل الخروج <span>↪</span></button>
        </div>
      </aside>
      <main className="app-main">
        <header className="topbar">
          <div className="breadcrumb">منصة وقف الرقمية <span>/</span> مساحة الإدارة</div>
          <div className="topbar-actions"><button className="icon-button" aria-label="الإشعارات">♢<i>3</i></button><span className="topbar-date">الأحد، 28 ديسمبر 2026</span></div>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}

function NavItem({ item, active }: { item: { href: string; label: string; icon: string }; active: boolean }) {
  return <Link className={`nav-item${active ? " active" : ""}`} href={item.href}><span className="nav-icon">{item.icon}</span><span>{item.label}</span>{item.href === "/dashboard/requests" && <b>12</b>}</Link>;
}
