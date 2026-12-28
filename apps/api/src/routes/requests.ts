import { Router } from "express";
import { z } from "zod";
import { repo } from "../data/index.js";
import { reference } from "../domain/reference.js";
import { handle, HttpError, parse, requireAuth, requirePermission } from "../http/core.js";
import { audit, notify, notifyStaff } from "../services/audit.js";
import { indexBy, name, search } from "../services/lookup.js";

export const requestsRouter = Router();
export const requestTypes = ["rental", "maintenance", "entitlement", "inquiry", "report", "complaint"] as const;
export const statusLabels: Record<string, string> = { new: "جديد", in_review: "قيد المراجعة", accepted: "مقبول", rejected: "مرفوض", completed: "مكتمل" };
const transitions: Record<string, string[]> = { new: ["in_review", "rejected"], in_review: ["accepted", "rejected", "completed"], accepted: ["completed", "in_review"], rejected: ["in_review"], completed: [] };

export const requestBody = z.object({
  request_type: z.enum(requestTypes, { message: "اختر نوع الطلب" }),
  subject: z.string().trim().min(5, "عنوان الطلب قصير جدًا").max(180),
  description: z.string().trim().min(10, "اشرح طلبك في سطر على الأقل").max(4000),
  requester_name: z.string().trim().min(3, "الاسم مطلوب").max(160),
  requester_phone: z.string().trim().regex(/^(7[01378]\d{7}|0\d{6,8})$/, "رقم الهاتف غير صحيح"),
  property_id: z.coerce.number().int().positive().optional().nullable(),
  attachments: z.array(z.object({ name: z.string(), mime_type: z.string(), size: z.number().max(5 * 1024 * 1024, "المرفق يتجاوز 5 ميجابايت"), data_base64: z.string() })).max(3, "ثلاثة مرفقات كحد أقصى").optional(),
});

export async function createRequest(body: z.infer<typeof requestBody>, userId: string | null) {
  const attachments = [];
  for (const file of body.attachments ?? []) {
    const path = `requests/${Date.now()}-${Math.random().toString(36).slice(2)}`;
    await repo.saveFile(path, Buffer.from(file.data_base64, "base64"), file.mime_type);
    attachments.push({ name: file.name, mime_type: file.mime_type, size: file.size, path });
  }
  const created = await repo.insert("service_requests", { ...body, attachments, requester_user_id: userId, handled_by: null, request_status: "new", reference_number: `TMP-${Date.now()}`, submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  const row = await repo.update("service_requests", Number(created.request_id), { reference_number: reference("request", 1000 + Number(created.request_id)) });
  await notifyStaff("طلب إلكتروني جديد", `${String(row.reference_number)} — ${body.subject}`, `/dashboard/requests/${String(row.request_id)}`);
  return row;
}

requestsRouter.get("/requests", handle(async (request) => {
  requirePermission(request, "requests.handle");
  const [properties, users] = await Promise.all([indexBy("properties"), indexBy("users")]);
  let rows = search(await repo.list("service_requests"), request.query.q, ["reference_number", "subject", "requester_name", "requester_phone"]);
  if (request.query.status) rows = rows.filter((r) => r.request_status === request.query.status);
  if (request.query.type) rows = rows.filter((r) => r.request_type === request.query.type);
  return { data: rows.sort((a, b) => String(b.submitted_at).localeCompare(String(a.submitted_at))).map((r) => ({ ...r, attachments_count: Array.isArray(r.attachments) ? r.attachments.length : 0, property_name: name(properties, r.property_id, "property_name"), handler_name: name(users, r.handled_by, "full_name") })) };
}));

requestsRouter.get("/requests/:id", handle(async (request) => {
  requirePermission(request, "requests.handle");
  const row = await repo.get("service_requests", Number(request.params.id));
  if (!row) throw new HttpError(404, "NOT_FOUND", "الطلب غير موجود");
  const [notes, users, properties] = await Promise.all([repo.list("request_notes", { request_id: row.request_id }), indexBy("users"), indexBy("properties")]);
  return { data: { ...row, property_name: name(properties, row.property_id, "property_name"), handler_name: name(users, row.handled_by, "full_name"), allowed_transitions: transitions[String(row.request_status)] ?? [], notes: notes.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))).map((n) => ({ ...n, author_name: name(users, n.author_id, "full_name") })) } };
}));

requestsRouter.get("/requests/:id/attachments/:index", handle(async (request, response) => {
  requireAuth(request);
  requirePermission(request, "requests.handle");
  const row = await repo.get("service_requests", Number(request.params.id));
  const file = (row?.attachments as { path: string; mime_type: string; name: string }[] | undefined)?.[Number(request.params.index)];
  const content = file ? await repo.readFile(file.path) : null;
  if (!file || !content) throw new HttpError(404, "NOT_FOUND", "المرفق غير متاح");
  response.setHeader("Content-Type", file.mime_type);
  response.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`);
  response.send(content);
}));

requestsRouter.post("/requests", handle(async (request, response) => {
  const actor = requirePermission(request, "requests.handle");
  const body = parse(requestBody, request.body);
  const row = await createRequest(body, null);
  await audit(actor, "create", "service_requests", row.request_id, null, row, request.requestId);
  response.status(201);
  return { data: row };
}));

/** تحديث حالة الطلب ضمن انتقالات مسموحة، مع ملاحظة وإشعار لمقدم الطلب. */
requestsRouter.post("/requests/:id/status", handle(async (request) => {
  const actor = requirePermission(request, "requests.handle");
  const body = parse(z.object({ status: z.enum(["new", "in_review", "accepted", "rejected", "completed"]), note: z.string().trim().max(2000).optional(), is_public: z.boolean().default(true), handled_by: z.string().uuid().optional().nullable() }), request.body);
  const before = await repo.get("service_requests", Number(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الطلب غير موجود");
  if (!(transitions[String(before.request_status)] ?? []).includes(body.status)) throw new HttpError(409, "INVALID_TRANSITION", `لا يمكن نقل الطلب من «${statusLabels[String(before.request_status)]}» إلى «${statusLabels[body.status]}»`);
  if (body.status === "rejected" && !body.note) throw new HttpError(400, "VALIDATION_ERROR", "اذكر سبب الرفض لمقدم الطلب", { note: ["سبب الرفض مطلوب"] });
  const after = await repo.update("service_requests", Number(before.request_id), { request_status: body.status, handled_by: body.handled_by ?? before.handled_by ?? actor.user_id, updated_at: new Date().toISOString() });
  if (body.note) await repo.insert("request_notes", { request_id: before.request_id, author_id: actor.user_id, note: body.note, status_to: body.status, is_public: body.is_public });
  await audit(actor, "status_change", "service_requests", before.request_id, before, after, request.requestId);
  await notify(before.requester_user_id as string | null, `تحديث على طلبك ${String(before.reference_number)}`, `أصبحت حالة الطلب: ${statusLabels[body.status]}${body.note && body.is_public ? ` — ${body.note}` : ""}`, `/portal/track?ref=${String(before.reference_number)}`);
  return { data: after };
}));

requestsRouter.post("/requests/:id/notes", handle(async (request, response) => {
  const actor = requirePermission(request, "requests.handle");
  const body = parse(z.object({ note: z.string().trim().min(2, "اكتب الملاحظة"), is_public: z.boolean().default(false) }), request.body);
  const row = await repo.get("service_requests", Number(request.params.id));
  if (!row) throw new HttpError(404, "NOT_FOUND", "الطلب غير موجود");
  const note = await repo.insert("request_notes", { request_id: row.request_id, author_id: actor.user_id, note: body.note, status_to: null, is_public: body.is_public });
  await audit(actor, "add_note", "service_requests", row.request_id, null, note, request.requestId);
  if (body.is_public) await notify(row.requester_user_id as string | null, `ملاحظة جديدة على طلبك ${String(row.reference_number)}`, body.note, `/portal/track?ref=${String(row.reference_number)}`);
  response.status(201);
  return { data: note };
}));
