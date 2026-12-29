/**
 * وضع العرض التجريبي المدمج: عندما لا يُضبط API_ORIGIN في بيئة الإنتاج (مثل Vercel)
 * يُشغَّل خادم Express نفسه داخل دالة Next ببيانات تجريبية في الذاكرة، دون أي قاعدة بيانات.
 * التغييرات مؤقتة وقد تختفي عند إعادة تشغيل الخادم. عند ضبط API_ORIGIN يتجاوز التوجيه هذا الملف.
 */
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let origin: Promise<string> | null = null;

function startEmbeddedApi(): Promise<string> {
  process.env.DATA_SOURCE ??= "memory";
  process.env.DATA_DIR ??= "/tmp/waqf-demo";
  // جلسات العرض التجريبي فقط؛ اضبط SESSION_SECRET في Vercel لقيمة سرية خاصة بك.
  process.env.SESSION_SECRET ??= "waqf-embedded-demo-session-secret";
  return import("../../../../../../api/src/app").then(({ createApp }) => new Promise<string>((resolve, reject) => {
    const server: Server = createApp().listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`));
    server.on("error", reject);
  }));
}

async function proxy(request: Request): Promise<Response> {
  origin ??= startEmbeddedApi().catch((error) => { origin = null; throw error; });
  const base = await origin;
  const url = new URL(request.url);
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("connection");
  headers.delete("content-length");
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const upstream = await fetch(`${base}${url.pathname}${url.search}`, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: "manual",
  });
  const out = new Headers();
  upstream.headers.forEach((value, key) => { if (!["set-cookie", "content-encoding", "content-length", "transfer-encoding", "connection"].includes(key)) out.set(key, value); });
  for (const cookie of upstream.headers.getSetCookie()) out.append("set-cookie", cookie);
  return new Response(upstream.status === 204 || upstream.status === 304 ? null : await upstream.arrayBuffer(), { status: upstream.status, headers: out });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
