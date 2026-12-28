"use client";

import { useEffect, useState } from "react";
import { get } from "./api";

export type Option = { value: string | number; label: string };
export type Lookups = {
  waqfs: (Option & { status: string })[];
  properties: (Option & { waqf_id: number; type: string; status: string })[];
  tenants: (Option & { phone: string })[];
  beneficiaries: (Option & { category: string })[];
  conditions: (Option & { waqf_id: number })[];
  nazirs: Option[];
  staff: Option[];
  waqifs: Option[];
  open_invoices: (Option & { remaining: string; due_date: string; status: string; contract_id: number; tenant_name: string | null })[];
};

let cache: { at: number; data: Lookups } | null = null;
const listeners = new Set<() => void>();
/** يُستدعى بعد أي إضافة لتحديث قوائم الاختيار. */
export function invalidateLookups() { cache = null; listeners.forEach((l) => l()); }

export function useLookups() {
  const [data, setData] = useState<Lookups | null>(cache?.data ?? null);
  const [tick, setTick] = useState(0);
  useEffect(() => { const l = () => setTick((t) => t + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  useEffect(() => {
    if (cache && Date.now() - cache.at < 30_000) { setData(cache.data); return; }
    let alive = true;
    get<Lookups>("/lookups").then((d) => { cache = { at: Date.now(), data: d }; if (alive) setData(d); }).catch(() => null);
    return () => { alive = false; };
  }, [tick]);
  return data;
}
