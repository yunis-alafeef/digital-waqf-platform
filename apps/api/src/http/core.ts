import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";
import { repo } from "../data/index.js";
import { effectivePermissions, type Permission, type Role } from "../domain/permissions.js";
import { SESSION_COOKIE, verifyToken } from "../auth/session.js";

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) { super(message); }
}

export interface Actor { user_id: string; role: Role; full_name: string; phone: string; permissions: Permission[] }

declare module "express-serve-static-core" {
  interface Request { actor?: Actor; requestId?: string }
}

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

type Handler = (request: Request, response: Response) => Promise<unknown> | unknown;

/** يغلف المعالج: يلتقط الأخطاء ويحولها إلى صيغة أخطاء موحدة { code, message, details, requestId }. */
export function handle(fn: Handler) {
  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      const result = await fn(request, response);
      if (result !== undefined && !response.headersSent) response.json(result);
    } catch (error) {
      next(error);
    }
  };
}

export function parse<T>(schema: ZodSchema<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    const fields = result.error.flatten().fieldErrors;
    throw new HttpError(400, "VALIDATION_ERROR", "البيانات المدخلة غير مكتملة أو غير صحيحة", fields);
  }
  return result.data;
}

export async function loadActor(request: Request, _response: Response, next: NextFunction) {
  try {
    const session = verifyToken(readCookie(request, SESSION_COOKIE) ?? request.header("authorization")?.replace(/^Bearer\s+/i, ""));
    if (session) {
      const user = await repo.get("users", session.sub);
      if (user && user.is_active) {
        request.actor = { user_id: String(user.user_id), role: user.role as Role, full_name: String(user.full_name), phone: String(user.phone ?? ""), permissions: effectivePermissions(user.role as Role, user.custom_permissions as string[] | null) };
      }
    }
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAuth(request: Request): Actor {
  if (!request.actor) throw new HttpError(401, "UNAUTHENTICATED", "يجب تسجيل الدخول أولًا");
  return request.actor;
}

export function requirePermission(request: Request, ...permissions: Permission[]): Actor {
  const actor = requireAuth(request);
  if (!permissions.some((p) => actor.permissions.includes(p))) throw new HttpError(403, "FORBIDDEN", "لا تملك صلاحية تنفيذ هذه العملية");
  return actor;
}

export function can(actor: Actor | undefined, permission: Permission): boolean {
  return Boolean(actor?.permissions.includes(permission));
}

const buckets = new Map<string, { count: number; reset: number }>();
/** حد بسيط لعدد المحاولات لكل IP، يحمي الدخول والاستعلام العام من التخمين. */
export function rateLimit(key: string, limit: number, windowMs: number) {
  return (request: Request, _response: Response, next: NextFunction) => {
    const id = `${key}:${request.ip}`;
    const now = Date.now();
    const bucket = buckets.get(id);
    if (!bucket || bucket.reset < now) buckets.set(id, { count: 1, reset: now + windowMs });
    else if (++bucket.count > limit) return next(new HttpError(429, "RATE_LIMITED", "محاولات كثيرة، يرجى الانتظار قليلًا ثم المحاولة مجددًا"));
    next();
  };
}

export const str = (value: unknown) => (value === null || value === undefined ? "" : String(value));
export const num = (value: unknown) => Number(value ?? 0);
export const today = () => new Date().toISOString().slice(0, 10);

export function maskTail(value: unknown, visible = 4): string | null {
  if (!value) return null;
  const text = String(value);
  return text.length <= visible ? text : `${"•".repeat(Math.min(6, text.length - visible))}${text.slice(-visible)}`;
}

export function paginate<T>(rows: T[], request: Request) {
  const page = Math.max(1, Number(request.query.page ?? 1));
  const pageSize = Math.min(200, Math.max(1, Number(request.query.page_size ?? 500)));
  return { data: rows.slice((page - 1) * pageSize, page * pageSize), total: rows.length, page, page_size: pageSize };
}
