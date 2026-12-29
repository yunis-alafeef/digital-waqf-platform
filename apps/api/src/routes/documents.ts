import { createHash, randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { repo } from "../data/index.js";
import { handle, HttpError, parse, requirePermission } from "../http/core.js";
import { audit } from "../services/audit.js";
import { indexBy, name, search } from "../services/lookup.js";

export const documentsRouter = Router();
const now = () => new Date().toISOString();
export const allowedMime = ["application/pdf", "image/jpeg", "image/png", "image/webp", "image/tiff"] as const;
export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;

documentsRouter.get("/documents", handle(async (request) => {
  requirePermission(request, "documents.view");
  const [waqfs, properties, users] = await Promise.all([indexBy("waqfs"), indexBy("properties"), indexBy("users")]);
  let rows = search(await repo.list("documents"), request.query.q, ["title", "original_filename", "doc_type", "notes", "ocr_text"]);
  if (request.query.archived === "1") rows = rows.filter((d) => d.archived_at);
  else if (request.query.archived !== "all") rows = rows.filter((d) => !d.archived_at);
  if (request.query.doc_type) rows = rows.filter((d) => d.doc_type === request.query.doc_type);
  if (request.query.waqf_id) rows = rows.filter((d) => String(d.waqf_id) === String(request.query.waqf_id));
  if (request.query.from) rows = rows.filter((d) => String(d.doc_date ?? "") >= String(request.query.from));
  if (request.query.to) rows = rows.filter((d) => String(d.doc_date ?? "") <= String(request.query.to));
  return { data: rows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map(({ storage_path: _hidden, ...d }) => ({ ...d, waqf_name: name(waqfs, d.waqf_id, "waqf_name"), property_name: name(properties, d.property_id, "property_name"), uploader_name: name(users, d.uploaded_by, "full_name") })) };
}));

/** الرفع بصيغة base64 ضمن JSON: يُتحقق من النوع والحجم، وتُحسب بصمة SHA-256 على الخادم وتقارن ببصمة المتصفح. */
documentsRouter.post("/documents", handle(async (request, response) => {
  const actor = requirePermission(request, "documents.upload");
  const body = parse(z.object({
    title: z.string().trim().min(3, "اسم الوثيقة مطلوب").max(200),
    doc_type: z.enum(["deed", "basira", "contract", "survey", "permit", "photo", "receipt", "other"], { message: "اختر نوع الوثيقة" }),
    doc_date: z.string().optional().nullable().or(z.literal("")),
    waqf_id: z.coerce.number().int().positive().optional().nullable(),
    property_id: z.coerce.number().int().positive().optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    file_name: z.string().min(1, "اختر ملفًا"),
    mime_type: z.enum(allowedMime, { message: "نوع الملف غير مسموح (PDF أو صورة فقط)" }),
    file_base64: z.string().min(10, "الملف فارغ"),
    client_sha256: z.string().regex(/^[0-9a-f]{64}$/).optional(),
  }).refine((v) => v.waqf_id || v.property_id, { message: "اربط الوثيقة بوقف أو أصل", path: ["waqf_id"] }), request.body);
  const content = Buffer.from(body.file_base64, "base64");
  if (content.length === 0) throw new HttpError(400, "EMPTY_FILE", "الملف فارغ");
  if (content.length > MAX_DOCUMENT_BYTES) throw new HttpError(413, "FILE_TOO_LARGE", "حجم الملف يتجاوز 15 ميجابايت");
  const sha256_hash = createHash("sha256").update(content).digest("hex");
  if (body.client_sha256 && body.client_sha256 !== sha256_hash) throw new HttpError(400, "HASH_MISMATCH", "بصمة الملف لا تطابق ما حسبه المتصفح؛ أعد الرفع");
  const duplicate = (await repo.list("documents", { sha256_hash }))[0];
  if (duplicate) throw new HttpError(409, "DUPLICATE_DOCUMENT", `هذه الوثيقة مؤرشفة مسبقًا بعنوان «${String(duplicate.title)}»`);
  const document_id = randomUUID();
  const storage_path = `${new Date().getFullYear()}/${document_id}`;
  await repo.saveFile(storage_path, content, body.mime_type);
  const row = await repo.insert("documents", { document_id, title: body.title, doc_type: body.doc_type, doc_date: body.doc_date || null, waqf_id: body.waqf_id ?? null, property_id: body.property_id ?? null, notes: body.notes ?? null, uploaded_by: actor.user_id, original_filename: body.file_name, mime_type: body.mime_type, size_bytes: content.length, storage_path, sha256_hash, status: "uploaded", ocr_text: null, archived_at: null, updated_at: now() });
  await audit(actor, "upload", "documents", document_id, null, row, request.requestId);
  response.status(201);
  const { storage_path: _hidden, ...safe } = row;
  return { data: safe };
}));

documentsRouter.patch("/documents/:id", handle(async (request) => {
  const actor = requirePermission(request, "documents.upload");
  const body = parse(z.object({ title: z.string().trim().min(3).max(200), doc_type: z.string(), doc_date: z.string().nullable(), notes: z.string().max(2000).nullable(), waqf_id: z.coerce.number().nullable(), property_id: z.coerce.number().nullable() }).partial(), request.body);
  const before = await repo.get("documents", String(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الوثيقة غير موجودة");
  const after = await repo.update("documents", String(before.document_id), { ...body, updated_at: now() });
  await audit(actor, "update", "documents", before.document_id, before, after, request.requestId);
  return { data: after };
}));

documentsRouter.get("/documents/:id", handle(async (request) => {
  requirePermission(request, "documents.view");
  const document = await repo.get("documents", String(request.params.id));
  if (!document) throw new HttpError(404, "NOT_FOUND", "الوثيقة غير موجودة");
  const [waqfs, properties, users, logs] = await Promise.all([indexBy("waqfs"), indexBy("properties"), indexBy("users"), repo.list("audit_logs")]);
  const { storage_path: _hidden, ...d } = document;
  const history = logs.filter((l) => l.target_table === "documents" && l.record_id === String(d.document_id)).slice(-12).reverse().map((l) => ({ log_id: l.log_id, action_type: l.action_type, created_at: l.created_at, actor_name: name(users, l.user_id, "full_name") ?? (l.metadata as { actor_name?: string } | null)?.actor_name ?? null }));
  return { data: { ...d, waqf_name: name(waqfs, d.waqf_id, "waqf_name"), property_name: name(properties, d.property_id, "property_name"), uploader_name: name(users, d.uploaded_by, "full_name"), history } };
}));

/** مراجعة الوثيقة: اعتماد أو طلب مراجعة. */
documentsRouter.post("/documents/:id/review", handle(async (request) => {
  const actor = requirePermission(request, "documents.archive");
  const body = parse(z.object({ status: z.enum(["approved", "needs_review"]) }), request.body);
  const before = await repo.get("documents", String(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الوثيقة غير موجودة");
  if (before.archived_at) throw new HttpError(409, "ARCHIVED", "الوثيقة مؤرشفة؛ استعدها أولًا");
  const after = await repo.update("documents", String(before.document_id), { status: body.status, updated_at: now() });
  await audit(actor, "status_change", "documents", before.document_id, before, after, request.requestId);
  const { storage_path: _hidden, ...safe } = after;
  return { data: safe };
}));

documentsRouter.get("/documents/:id/file", handle(async (request, response) => {
  const actor = requirePermission(request, "documents.view");
  const document = await repo.get("documents", String(request.params.id));
  if (!document) throw new HttpError(404, "NOT_FOUND", "الوثيقة غير موجودة");
  const content = await repo.readFile(String(document.storage_path));
  if (!content) throw new HttpError(404, "FILE_UNAVAILABLE", "ملف الوثيقة غير متاح في المخزن (بيانات العرض لا تتضمن ملفات أصلية)");
  await audit(actor, "view_file", "documents", document.document_id, null, null, request.requestId);
  response.setHeader("Content-Type", String(document.mime_type));
  response.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(String(document.original_filename))}`);
  response.setHeader("Cache-Control", "private, no-store");
  response.send(content);
}));

documentsRouter.post("/documents/:id/archive", handle(async (request) => {
  const actor = requirePermission(request, "documents.archive");
  const body = parse(z.object({ reason: z.string().trim().min(3, "سبب الأرشفة مطلوب").optional(), restore: z.boolean().optional() }), request.body ?? {});
  const before = await repo.get("documents", String(request.params.id));
  if (!before) throw new HttpError(404, "NOT_FOUND", "الوثيقة غير موجودة");
  if (!body.restore && !body.reason) throw new HttpError(400, "VALIDATION_ERROR", "سبب الأرشفة مطلوب", { reason: ["سبب الأرشفة مطلوب"] });
  const after = await repo.update("documents", String(before.document_id), body.restore ? { archived_at: null, status: "uploaded", archive_reason: null, updated_at: now() } : { archived_at: now(), status: "archived", archive_reason: body.reason, updated_at: now() });
  await audit(actor, body.restore ? "restore" : "archive", "documents", before.document_id, before, after, request.requestId);
  return { data: after };
}));
