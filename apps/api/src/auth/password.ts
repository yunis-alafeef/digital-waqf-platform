import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/** تجزئة كلمات المرور بـ scrypt مع ملح عشوائي؛ لا تُحفظ كلمة المرور نفسها أبدًا. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === candidate.length && timingSafeEqual(expected, candidate);
}

export function passwordProblems(password: string): string[] {
  const problems: string[] = [];
  if (password.length < 8) problems.push("ثمانية أحرف على الأقل");
  if (!/[A-Za-z\u0600-\u06FF]/.test(password)) problems.push("حرف واحد على الأقل");
  if (!/\d/.test(password)) problems.push("رقم واحد على الأقل");
  return problems;
}
