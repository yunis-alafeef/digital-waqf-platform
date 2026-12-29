import { Router } from "express";
import { z } from "zod";
import { repo } from "../data/index.js";
import { hashPassword, passwordProblems } from "../auth/password.js";
import { effectivePermissions, permissionCatalog, roleLabels, rolePermissions, roles, type Role } from "../domain/permissions.js";
import { handle, HttpError, parse, requirePermission } from "../http/core.js";
import { audit } from "../services/audit.js";
import { search } from "../services/lookup.js";
import { phoneSchema } from "./auth.js";

export const usersRouter = Router();

const view = (u: Record<string, unknown>) => ({ user_id: u.user_id, full_name: u.full_name, phone: u.phone, email: u.email, national_id: u.national_id, role: u.role, role_label: roleLabels[u.role as Role], is_active: u.is_active, custom_permissions: u.custom_permissions, permissions: effectivePermissions(u.role as Role, u.custom_permissions as string[] | null), created_at: u.created_at, updated_at: u.updated_at });

usersRouter.get(["/permissions", "/users/permissions"], handle(async (request) => {
  requirePermission(request, "users.manage");
  return { catalog: permissionCatalog, roles: roles.map((role) => ({ role, label: roleLabels[role], permissions: rolePermissions[role] })) };
}));

usersRouter.get("/users", handle(async (request) => {
  requirePermission(request, "users.manage");
  let rows = search(await repo.list("users"), request.query.q, ["full_name", "phone", "email"]);
  if (request.query.role) rows = rows.filter((u) => u.role === request.query.role);
  return { data: rows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map(view) };
}));

const userBody = z.object({
  full_name: z.string().trim().min(3, "الاسم قصير جدًا").max(150),
  phone: phoneSchema,
  email: z.string().trim().email("بريد غير صحيح").optional().or(z.literal("")).nullable(),
  national_id: z.string().trim().max(20).optional().nullable(),
  role: z.enum(roles),
  custom_permissions: z.array(z.string()).nullable().optional(),
  is_active: z.boolean().optional(),
});

usersRouter.post("/users", handle(async (request, response) => {
  const actor = requirePermission(request, "users.manage");
  const body = parse(userBody.extend({ password: z.string() }), request.body);
  const problems = passwordProblems(body.password);
  if (problems.length) throw new HttpError(400, "WEAK_PASSWORD", "كلمة المرور ضعيفة", { password: [`تحتاج: ${problems.join("، ")}`] });
  if ((await repo.list("users", { phone: body.phone })).length) throw new HttpError(409, "PHONE_TAKEN", "رقم الهاتف مسجل مسبقًا", { phone: ["رقم الهاتف مسجل مسبقًا"] });
  const { password, ...rest } = body;
  const user = await repo.insert("users", { ...rest, email: rest.email || null, custom_permissions: rest.custom_permissions ?? null, is_active: rest.is_active ?? true, password_hash: hashPassword(password), updated_at: new Date().toISOString() });
  await audit(actor, "create", "users", user.user_id, null, user, request.requestId);
  response.status(201);
  return { data: view(user) };
}));

usersRouter.patch("/users/:id", handle(async (request) => {
  const actor = requirePermission(request, "users.manage");
  const body = parse(userBody.partial(), request.body);
  const before = await repo.get("users", String(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الحساب غير موجود");
  if (body.phone && (await repo.list("users", { phone: body.phone })).some((u) => u.user_id !== before.user_id)) throw new HttpError(409, "PHONE_TAKEN", "رقم الهاتف مستخدم في حساب آخر", { phone: ["مستخدم في حساب آخر"] });
  if (before.user_id === actor.user_id && (body.is_active === false || (body.role && body.role !== "system_admin"))) throw new HttpError(400, "SELF_LOCKOUT", "لا يمكنك تعليق حسابك أو سحب صلاحية الإدارة من نفسك");
  const after = await repo.update("users", String(before.user_id), { ...body, updated_at: new Date().toISOString() });
  await audit(actor, body.is_active === false ? "suspend" : body.is_active === true && !before.is_active ? "reactivate" : "update", "users", before.user_id, before, after, request.requestId);
  return { data: view(after) };
}));
