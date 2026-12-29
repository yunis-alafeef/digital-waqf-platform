"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { get, post } from "@/lib/api";
import { relative } from "@/lib/format";
import { useQuery } from "@/lib/hooks";
import { allowed, flatLinks, navigation } from "@/lib/nav";
import { useSession } from "@/lib/session";
import { Icon, Seal } from "./icons";
import { Button, Skeleton } from "./ui";

type Notification = { notification_id: number; title: string; body: string; link?: string | null; is_read: boolean; created_at: string };

function initials(name: string) { return name.split(/\s+/).filter((w) => !["الشيخ", "الحاج", "الأستاذ"].includes(w)).slice(0, 2).map((w) => w.replace(/^ال/u, "")[0]).join(""); }

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading, can, logout } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [demo, setDemo] = useState(false);
  const badges = useQuery<{ kpis: { open_requests: number }; expiring: unknown[] }>(user?.is_staff && can("waqfs.view") ? "/dashboard" : null);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    else if (!user.is_staff) router.replace("/portal/me");
  }, [loading, user, router, pathname]);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => { const onScroll = () => setScrolled(window.scrollY > 4); window.addEventListener("scroll", onScroll, { passive: true }); return () => window.removeEventListener("scroll", onScroll); }, []);
  useEffect(() => { get<{ demo: boolean }>("/meta").then((m) => setDemo(m.demo)).catch(() => null); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((p) => !p); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const crumbs = useMemo(() => {
    const links = flatLinks().sort((a, b) => b.href.length - a.href.length);
    const hit = links.find((l) => pathname === l.href) ?? links.find((l) => pathname.startsWith(`${l.href}/`));
    return hit ? { group: hit.group, label: pathname === hit.href ? hit.label : `${hit.label} · تفاصيل` } : { group: "", label: "لوحة التحكم" };
  }, [pathname]);

  if (loading || !user || !user.is_staff) {
    return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}><div className="row gap-4"><div className="brand-seal"><Seal /></div><div style={{ display: "grid", gap: 8 }}><Skeleton h={14} w={160} /><Skeleton h={10} w={110} /></div></div></div>;
  }

  const isActive = (href: string) => pathname === href;
  const groupActive = (hrefs: string[]) => hrefs.some((h) => pathname === h || pathname.startsWith(`${h}/`));
  const badgeValue = (b?: string) => (b === "requests" ? badges.data?.kpis.open_requests : b === "alerts" ? badges.data?.expiring.length : undefined);

  return (
    <>
      {demo && <div className="demo-ribbon no-print"><Icon name="sparkle" size={14} />وضع العرض التجريبي: البيانات محلية لأغراض <b>العرض والمناقشة</b> ويمكن ربطها بـ Supabase من الإعدادات.</div>}
      <div className="app">
        <aside className={`sidebar ${open ? "open" : ""}`} aria-label="القائمة الرئيسية">
          <div className="sidebar-brand">
            <div className="brand-seal"><Seal /></div>
            <div><strong>منصة الأوقاف الرقمية</strong><span>مكتب أوقاف محافظة إب</span></div>
          </div>
          <div className="sidebar-search"><button onClick={() => setPalette(true)}><Icon name="search" size={16} />بحث سريع وانتقال<kbd>Ctrl K</kbd></button></div>
          <nav className="sidebar-nav">
            {navigation.map((section) => {
              const items = section.items.filter((g) => allowed(g.perm, can));
              if (!items.length) return null;
              return (
                <div key={section.label}>
                  <div className="nav-label">{section.label}</div>
                  {items.map((g) => {
                    if (g.href) return <Link key={g.id} href={g.href} className={`nav-item ${isActive(g.href) ? "active" : ""}`}><Icon name={g.icon} />{g.label}</Link>;
                    const children = (g.children ?? []).filter((c) => allowed(c.perm, can));
                    const active = groupActive(children.map((c) => c.href));
                    return (
                      <details key={g.id} className={`nav-group ${active ? "has-active" : ""}`} open={active || undefined}>
                        <summary><Icon name={g.icon} />{g.label}<Icon name="chevronLeft" size={15} className="chev" /></summary>
                        <div className="nav-sub">
                          {children.map((c) => {
                            const exact = pathname === c.href || (pathname.startsWith(`${c.href}/`) && !children.some((o) => o.href !== c.href && o.href.length > c.href.length && pathname.startsWith(o.href)));
                            const count = badgeValue(c.badge);
                            return <Link key={c.href} href={c.href} className={exact ? "active" : ""}>{c.label}{count ? <span className="nav-count num">{count}</span> : null}</Link>;
                          })}
                        </div>
                      </details>
                    );
                  })}
                </div>
              );
            })}
          </nav>
          <div className="sidebar-foot">
            <UserMenu name={user.full_name} role={user.role_label} onLogout={async () => { await logout(); router.replace("/login"); }} />
          </div>
        </aside>
        {open && <div className="sidebar-backdrop" onClick={() => setOpen(false)} />}
        <div className="main">
          <header className={`topbar ${scrolled ? "scrolled" : ""}`}>
            <button className="icon-btn menu-toggle" onClick={() => setOpen(true)} aria-label="فتح القائمة"><Icon name="menu" /></button>
            <div className="crumbs">
              <Link href="/dashboard"><Icon name="dashboard" size={15} /></Link>
              {crumbs.group && <><span className="sep">/</span><span>{crumbs.group}</span></>}
              <span className="sep">/</span><strong>{crumbs.label}</strong>
            </div>
            <div className="topbar-actions">
              <button className="icon-btn show-mobile" onClick={() => setPalette(true)} aria-label="بحث"><Icon name="search" /></button>
              <Link href="/" className="btn btn-sm btn-ghost hide-mobile" target="_blank"><Icon name="globe" size={15} />البوابة العامة</Link>
              <Notifications />
            </div>
          </header>
          <main className="content" id="main">{children}</main>
        </div>
      </div>
      {palette && <CommandPalette onClose={() => setPalette(false)} />}
    </>
  );
}

function UserMenu({ name, role, onLogout }: { name: string; role: string; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener("mousedown", close); return () => document.removeEventListener("mousedown", close); }, []);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button className="sidebar-user w-full" style={{ border: 0, background: "none", textAlign: "start", color: "inherit" }} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className="avatar">{initials(name)}</span>
        <span className="grow"><strong className="truncate">{name}</strong><span>{role}</span></span>
        <Icon name="more" />
      </button>
      {open && (
        <div className="popover" style={{ top: "auto", bottom: "calc(100% + 8px)", insetInlineEnd: 0, insetInlineStart: 0 }}>
          <Link href="/dashboard/settings"><Icon name="user" size={16} />الملف الشخصي</Link>
          <Link href="/dashboard/settings#password"><Icon name="key" size={16} />تغيير كلمة المرور</Link>
          <hr />
          <button className="item danger-text" onClick={onLogout}><Icon name="logout" size={16} />تسجيل الخروج</button>
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const { data, refetch } = useQuery<{ data: Notification[]; unread: number }>("/notifications");
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  useEffect(() => { const t = setInterval(refetch, 60_000); return () => clearInterval(t); }, [refetch]);
  useEffect(() => { const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); }; document.addEventListener("mousedown", close); return () => document.removeEventListener("mousedown", close); }, []);
  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label={`الإشعارات${data?.unread ? ` (${data.unread} غير مقروء)` : ""}`} aria-expanded={open}>
        <Icon name="bell" />{data?.unread ? <span className="dot" /> : null}
      </button>
      {open && (
        <div className="popover notif-panel">
          <header><strong>الإشعارات</strong>{data?.unread ? <Button size="sm" variant="ghost" onClick={async () => { await post("/notifications/read-all"); refetch(); }}>تعليم الكل كمقروء</Button> : <span className="subtle xs">لا جديد</span>}</header>
          <div className="notif-list">
            {!data?.data.length ? <div className="empty" style={{ padding: 30 }}><Icon name="bell" size={26} /><p>لا توجد إشعارات حتى الآن</p></div> : data.data.map((n) => (
              <button key={n.notification_id} className={`notif w-full ${n.is_read ? "" : "unread"}`} style={{ border: 0, textAlign: "start" }} onClick={async () => { if (!n.is_read) await post(`/notifications/${n.notification_id}/read`).catch(() => null); setOpen(false); refetch(); if (n.link) router.push(n.link); }}>
                <span className="bullet" />
                <span className="grow"><strong>{n.title}</strong><p>{n.body}</p><time>{relative(n.created_at)}</time></span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CommandPalette({ onClose }: { onClose: () => void }) {
  const { can } = useSession();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);
  const links = useMemo(() => flatLinks().filter((l) => allowed(l.perm, can)), [can]);
  const results = links.filter((l) => !q || `${l.label} ${l.group}`.includes(q.trim()));
  const go = (href: string) => { onClose(); router.push(href); };
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-label="بحث سريع">
        <div className="palette-input"><Icon name="search" /><input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setIndex(0); }} placeholder="اكتب اسم صفحة أو إجراء… مثل: سند قبض، إضافة وقف" onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, results.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
          if (e.key === "Enter" && results[index]) go(results[index].href);
        }} /><span className="kbd">Esc</span></div>
        <div className="palette-list" role="listbox">
          {results.length === 0 && <div className="empty" style={{ padding: 24 }}><p>لا توجد صفحة بهذا الاسم</p></div>}
          {results.map((r, i) => (
            <button key={r.href} role="option" aria-selected={i === index} className="palette-item" onMouseEnter={() => setIndex(i)} onClick={() => go(r.href)}>
              <span className="icon-tile" style={{ width: 30, height: 30 }}><Icon name={r.icon} size={15} /></span>{r.label}<span className="muted">{r.group}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
