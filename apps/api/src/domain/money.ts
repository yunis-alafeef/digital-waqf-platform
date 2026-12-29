/**
 * المبالغ تُعالج كوحدات صغرى صحيحة (فلس = 1/100 ريال) لتجنب أخطاء الفاصلة العائمة.
 * القيم القادمة من قاعدة البيانات (NUMERIC) قد تصل نصًا أو رقمًا؛ نحولها بدقة دون ضرب عشري.
 */
export type Minor = number;

export function toMinor(value: unknown): Minor {
  if (value === null || value === undefined || value === "") return 0;
  const text = typeof value === "number" ? value.toFixed(2) : String(value).trim();
  if (!/^-?\d+(\.\d+)?$/.test(text)) throw new Error(`مبلغ غير صالح: ${text}`);
  const negative = text.startsWith("-");
  const [whole, fraction = ""] = text.replace("-", "").split(".");
  const cents = Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
  return negative ? -cents : cents;
}

export function fromMinor(minor: Minor): string {
  const negative = minor < 0;
  const absolute = Math.abs(minor);
  const text = `${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, "0")}`;
  return negative ? `-${text}` : text;
}

export function sumMinor(values: Minor[]): Minor {
  return values.reduce((total, value) => total + value, 0);
}

/** توزيع مبلغ على أوزان مع الحفاظ على المجموع بالضبط (طريقة أكبر باقٍ). */
export function allocate(total: Minor, weights: number[]): Minor[] {
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum <= 0 || total <= 0) return weights.map(() => 0);
  const raw = weights.map((weight) => (total * weight) / weightSum);
  const floors = raw.map(Math.floor);
  let remainder = total - sumMinor(floors);
  const order = raw.map((value, index) => ({ index, fraction: value - Math.floor(value) })).sort((a, b) => b.fraction - a.fraction);
  for (const item of order) {
    if (remainder <= 0) break;
    floors[item.index] += 1;
    remainder -= 1;
  }
  return floors;
}
