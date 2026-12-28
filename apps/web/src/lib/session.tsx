"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { get, post } from "./api";

export type SessionUser = { user_id: string; full_name: string; phone: string; email?: string | null; national_id?: string | null; role: string; role_label: string; is_staff: boolean; permissions: string[] };

type Ctx = { user: SessionUser | null; loading: boolean; can: (...perms: string[]) => boolean; refresh: () => Promise<void>; logout: () => Promise<void>; setUser: (u: SessionUser | null) => void };
const SessionContext = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(async () => {
    try { setUser((await get<{ user: SessionUser }>("/auth/me")).user); } catch { setUser(null); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener("waqf:unauthorized", onUnauthorized);
    return () => window.removeEventListener("waqf:unauthorized", onUnauthorized);
  }, []);
  const can = useCallback((...perms: string[]) => Boolean(user && perms.some((p) => user.permissions.includes(p))), [user]);
  const logout = useCallback(async () => { await post("/auth/logout").catch(() => null); setUser(null); }, []);
  return <SessionContext.Provider value={{ user, loading, can, refresh, logout, setUser }}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be inside SessionProvider");
  return ctx;
}
