/** عميل API موحد: يمر عبر /api/v1 (يُعاد توجيهه إلى Express) مع إرسال جلسة الكوكي. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: Record<string, string[] | undefined>, public requestId?: string) { super(message); }
  field(name: string) { return this.details?.[name]?.[0]; }
}

const BASE = "/api/v1";

export async function api<T = unknown>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal; headers?: Record<string, string> } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      credentials: "include",
      headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: init.signal,
      cache: "no-store",
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiError(0, "NETWORK", "تعذر الاتصال بالخادم. تأكد من تشغيل خدمة الـ API ثم أعد المحاولة");
  }
  const text = await response.text();
  const data = text ? safeJson(text) : null;
  if (!response.ok) {
    const body = (data ?? {}) as { code?: string; message?: string; details?: Record<string, string[]>; requestId?: string };
    if (response.status === 401 && typeof window !== "undefined" && !path.startsWith("/auth/") && !path.startsWith("/portal/")) window.dispatchEvent(new CustomEvent("waqf:unauthorized"));
    throw new ApiError(response.status, body.code ?? "ERROR", body.message ?? (response.status >= 500 ? "حدث خطأ في الخادم" : "تعذر تنفيذ الطلب"), body.details, body.requestId);
  }
  return data as T;
}

function safeJson(text: string) { try { return JSON.parse(text); } catch { return null; } }

export const get = <T,>(path: string, signal?: AbortSignal) => api<T>(path, { signal });
export const post = <T,>(path: string, body: unknown = {}) => api<T>(path, { method: "POST", body });
export const patch = <T,>(path: string, body: unknown) => api<T>(path, { method: "PATCH", body });
export const put = <T,>(path: string, body: unknown) => api<T>(path, { method: "PUT", body });

export function qs(params: Record<string, string | number | null | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  const s = search.toString();
  return s ? `?${s}` : "";
}

export async function fileToBase64(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export async function sha256Hex(file: File): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
