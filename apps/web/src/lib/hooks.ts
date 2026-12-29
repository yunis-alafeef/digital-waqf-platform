"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, get } from "./api";

/** جلب بيانات مع حالات التحميل/الخطأ وإعادة المحاولة، ويلغي الطلب القديم عند تغيير المسار. */
export function useQuery<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    get<T>(path, controller.signal).then((result) => { setData(result); setLoading(false); }).catch((err) => { if ((err as Error).name !== "AbortError") { setError(err); setLoading(false); } });
    return () => controller.abort();
  }, [path, tick]);
  const refetch = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, refetch, setData };
}

/** نموذج بسيط: قيم، أخطاء حقول من الخادم، حالة إرسال. */
export function useForm<T extends Record<string, unknown>>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const initialRef = useRef(initial);

  const set = useCallback(<K extends keyof T>(key: K, value: T[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => (e[key as string] ? { ...e, [key as string]: undefined } : e));
  }, []);

  const bind = (key: keyof T & string) => ({
    name: key,
    value: (values[key] ?? "") as string,
    error: errors[key],
    onChange: (e: { target: { value: string } }) => set(key, e.target.value as T[typeof key]),
  });

  async function submit<R>(fn: (values: T) => Promise<R>, validate?: (values: T) => Record<string, string | undefined>): Promise<R | undefined> {
    setFormError(null);
    if (validate) {
      const local = Object.fromEntries(Object.entries(validate(values)).filter(([, v]) => v));
      if (Object.keys(local).length) { setErrors(local); setFormError("يرجى تصحيح الحقول المظللة"); return undefined; }
    }
    setSubmitting(true);
    try {
      return await fn(values);
    } catch (error) {
      if (error instanceof ApiError) {
        const fieldErrors: Record<string, string> = {};
        for (const [k, v] of Object.entries(error.details ?? {})) if (Array.isArray(v) && v[0]) fieldErrors[k] = v[0];
        setErrors(fieldErrors);
        setFormError(error.message);
      } else setFormError("حدث خطأ غير متوقع");
      return undefined;
    } finally {
      setSubmitting(false);
    }
  }

  const reset = useCallback((next?: T) => { setValues(next ?? initialRef.current); setErrors({}); setFormError(null); }, []);
  return { values, set, bind, errors, setErrors, submitting, formError, submit, reset, setValues };
}

export function useDebounced<T>(value: T, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
