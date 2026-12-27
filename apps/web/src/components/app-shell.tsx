"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { Icon, type IconName } from "@/components/icon";

const navigation = [
  { href: "/dashboard", label: "نظرة عامة", icon: "grid" as IconName },
  { href: "/dashboard/waqfs", label: "الأوقاف", icon: "waqf" as IconName },
  { href: "/dashboard/properties", label: "الممتلكات والحصر", icon: "map" as IconName },
  { href: "/dashboard/documents", label: "الوثائق و OCR", icon: "document" as IconName },
  { href: "/dashboard/contracts", label: "العقود والإيجارات", icon: "contract" as IconName },
  { href: "/dashboard/finance", label: "المالية والتحصيل", icon: "wallet" as IconName },
  { href: "/dashboard/requests", label: "الطلبات والخدمات", icon: "inbox" as IconName },
];

const administration = [
  { href: "/dashboard/beneficiaries", label: "الشروط والمستفيدون", icon: "users" as IconName },
  { href: "/dashboard/audit", label: "سجل التدقيق", icon: "audit" as IconName },
  { href: "/dashboard/users", label: "المستخدمون والصلاحيات", icon: "users" as IconName },
  { href: "/dashboard/settings", label: "إعدادات المنصة", icon: "settings" as IconName },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  async function signOut() {
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="app-shell">
      {isMenuOpen && <button className="sidebar-scrim" aria-label="إغلاق القائمة" onClick={() => setIsMenuOpen(false)} />}
      <aside className={`sidebar${isMenuOpen ? " open" : ""}`}>
        <Link className="sidebar-brand" href="/dashboard">
          <span className="brand-mark small">و</span>
          <span><strong>منصة وقف</strong><small>الإدارة الرقمية</small></span>
        </Link>
        <nav className="sidebar-nav" aria-label="التنقل الرئيسي">
          <p className="nav-label">مساحة العمل</p>
          {navigation.map((item) => <NavItem key={item.href} item={item} active={pathname === item.href} onNavigate={() => setIsMenuOpen(false)} />)}
          <p className="nav-label administration-label">الإدارة</p>
          {administration.map((item) => <NavItem key={item.href} item={item} active={pathname === item.href} onNavigate={() => setIsMenuOpen(false)} />)}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user"><span className="avatar">ي</span><span><strong>يونس العفيف</strong><small>مدير النظام</small></span><span className="online-dot" /></div>
          <button className="logout-button" type="button" onClick={signOut}><Icon name="logout" size={16} /> تسجيل الخروج</button>
        </div>
      </aside>
      <main className="app-main">
        <header className="topbar">
          <div className="topbar-start"><button className="mobile-menu-button" aria-label="فتح القائمة" onClick={() => setIsMenuOpen(true)}><Icon name="menu" /></button><div className="breadcrumb"><span className="breadcrumb-brand">منصة وقف الرقمية</span><span>/</span> مساحة الإدارة</div></div>
          <div className="topbar-actions"><button className="icon-button" aria-label="الإشعارات"><Icon name="bell" size={17} /><i>3</i></button><span className="topbar-date">الأحد، 28 ديسمبر 2026</span><span className="topbar-avatar">ي</span></div>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}

function NavItem({ item, active, onNavigate }: { item: { href: string; label: string; icon: IconName }; active: boolean; onNavigate: () => void }) {
  return <Link className={`nav-item${active ? " active" : ""}`} href={item.href} onClick={onNavigate} prefetch><span className="nav-icon"><Icon name={item.icon} size={18} /></span><span>{item.label}</span>{item.href === "/dashboard/requests" && <b>12</b>}</Link>;
}
