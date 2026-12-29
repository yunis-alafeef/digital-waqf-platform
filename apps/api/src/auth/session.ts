import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../env.js";
import type { Role } from "../domain/permissions.js";

export const SESSION_COOKIE = "waqf_session";
const MAX_AGE_SECONDS = 60 * 60 * 10;

export interface Session { sub: string; role: Role; name: string; exp: number }

const b64 = (input: string | Buffer) => Buffer.from(input).toString("base64url");
const sign = (payload: string) => createHmac("sha256", env.SESSION_SECRET).update(payload).digest("base64url");

export function issueToken(user: { user_id: string; role: Role; full_name: string }): string {
  const payload = b64(JSON.stringify({ sub: user.user_id, role: user.role, name: user.full_name, exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS } satisfies Session));
  return `${payload}.${sign(payload)}`;
}

export function verifyToken(token: string | undefined): Session | null {
  if (!token) return null;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Session;
    return session.exp > Date.now() / 1000 ? session : null;
  } catch {
    return null;
  }
}

export function sessionCookie(token: string): string {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SECONDS}${env.isProduction ? "; Secure" : ""}`;
}

export function clearedCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}
