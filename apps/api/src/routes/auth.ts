import { Router } from "express";
import { z } from "zod";
import { repo } from "../data/index.js";
import { hashPassword, passwordProblems, verifyPassword } from "../auth/password.js";
import { clearedCookie, issueToken, sessionCookie } from "../auth/session.js";
import { effectivePermissions, isStaff, roleLabels, type Role } from "../domain/permissions.js";
import { handle, HttpError, parse, rateLimit, requireAuth } from "../http/core.js";
import { audit } from "../services/audit.js";

export const authRouter = Router();
export const phoneSchema = z.string().trim().regex(/^(7[01378]\d{7}|0\d{6,8})$/, "رقم الهاتف غير صحيح (مثال: 777123456)");

const publicUser = (user: Record<string, unknown>) => ({
  user_id: user.user_id, full_name: user.full_name, phone: user.phone, email: user.email, national_id: user.national_id, role: user.role,
  role_label: roleLabels[user.role as Role], is_staff: isStaff(user.role as Role), permissions: effectivePermissions(user.role as Role, user.custom_permissions as string[] | null),
});

authRouter.post("/auth/login", rateLimit("login", 10, 60_000), handle(async (request, response) => {
  const body = parse(z.object({ phone: z.string().trim().min(1, "أدخل رقم الهاتف"), password: z.string().min(1, "أدخل كلمة المرور") }), request.body);
  const [user] = await repo.list("users", { phone: body.phone });
  if (!user || !verifyPassword(body.password, user.password_hash as string)) throw new HttpError(401, "INVALID_CREDENTIALS", "رقم الهاتف أو كلمة المرور غير صحيحة");
  if (!user.is_active) throw new HttpError(403, "ACCOUNT_SUSPENDED", "هذا الحساب معلّق. تواصل مع مدير النظام");
  response.setHeader("Set-Cookie", sessionCookie(issueToken({ user_id: String(user.user_id), role: user.role as Role, full_name: String(user.full_name) })));
  await audit({ user_id: String(user.user_id), role: user.role as Role, full_name: String(user.full_name), phone: String(user.phone), permissions: [] }, "login", "users", user.user_id, null, null, request.requestId);
  return { user: publicUser(user) };
}));

authRouter.post("/auth/register", rateLimit("register", 5, 60_000), handle(async (request, response) => {
  const body = parse(z.object({
    full_name: z.string().trim().min(3, "الاسم قصير جدًا").max(150, "الاسم طويل جدًا"),
    phone: phoneSchema,
    email: z.string().trim().email("بريد غير صحيح").optional().or(z.literal("")),
    national_id: z.string().trim().max(20).optional().or(z.literal("")),
    account_type: z.enum(["tenant", "beneficiary"]),
    password: z.string(),
    confirm_password: z.string(),
  }).superRefine((value, ctx) => {
    const problems = passwordProblems(value.password);
    if (problems.length) ctx.addIssue({ code: "custom", path: ["password"], message: `كلمة المرور تحتاج: ${problems.join("، ")}` });
    if (value.password !== value.confirm_password) ctx.addIssue({ code: "custom", path: ["confirm_password"], message: "كلمتا المرور غير متطابقتين" });
  }), request.body);
  const existing = await repo.list("users", { phone: body.phone });
  if (existing.length) throw new HttpError(409, "PHONE_TAKEN", "يوجد حساب مسجل بهذا الرقم مسبقًا", { phone: ["يوجد حساب مسجل بهذا الرقم"] });
  const user = await repo.insert("users", { full_name: body.full_name, phone: body.phone, email: body.email || null, national_id: body.national_id || null, role: body.account_type, password_hash: hashPassword(body.password), is_active: true, custom_permissions: null, updated_at: new Date().toISOString() });
  response.setHeader("Set-Cookie", sessionCookie(issueToken({ user_id: String(user.user_id), role: user.role as Role, full_name: String(user.full_name) })));
  await audit(undefined, "register", "users", user.user_id, null, user, request.requestId);
  response.status(201);
  return { user: publicUser(user) };
}));

authRouter.post("/auth/logout", handle(async (_request, response) => {
  response.setHeader("Set-Cookie", clearedCookie());
  return { ok: true };
}));

authRouter.get("/auth/me", handle(async (request) => {
  const actor = requireAuth(request);
  const user = await repo.get("users", actor.user_id);
  return { user: publicUser(user!) };
}));

authRouter.patch("/auth/me", handle(async (request) => {
  const actor = requireAuth(request);
  const body = parse(z.object({ full_name: z.string().trim().min(3).max(150), phone: phoneSchema, email: z.string().trim().email("بريد غير صحيح").optional().or(z.literal("")) }), request.body);
  const clash = (await repo.list("users", { phone: body.phone })).find((u) => u.user_id !== actor.user_id);
  if (clash) throw new HttpError(409, "PHONE_TAKEN", "رقم الهاتف مستخدم في حساب آخر", { phone: ["رقم الهاتف مستخدم في حساب آخر"] });
  const before = await repo.get("users", actor.user_id);
  const after = await repo.update("users", actor.user_id, { full_name: body.full_name, phone: body.phone, email: body.email || null, updated_at: new Date().toISOString() });
  await audit(actor, "update_profile", "users", actor.user_id, before, after, request.requestId);
  return { user: publicUser(after) };
}));

authRouter.post("/auth/password", handle(async (request) => {
  const actor = requireAuth(request);
  const body = parse(z.object({ current_password: z.string(), new_password: z.string() }), request.body);
  const user = await repo.get("users", actor.user_id);
  if (!verifyPassword(body.current_password, user?.password_hash as string)) throw new HttpError(400, "WRONG_PASSWORD", "كلمة المرور الحالية غير صحيحة", { current_password: ["غير صحيحة"] });
  const problems = passwordProblems(body.new_password);
  if (problems.length) throw new HttpError(400, "WEAK_PASSWORD", `كلمة المرور تحتاج: ${problems.join("، ")}`, { new_password: problems });
  await repo.update("users", actor.user_id, { password_hash: hashPassword(body.new_password), updated_at: new Date().toISOString() });
  await audit(actor, "change_password", "users", actor.user_id, null, null, request.requestId);
  return { ok: true };
}));
