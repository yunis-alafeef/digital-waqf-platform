/** تنسيق موحد: أرقام لاتينية في الجداول لسهولة المطابقة، والعملة ريال يمني. */
const nf = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, minimumFractionDigits: 2 });

export function money(value: unknown, opts: { decimals?: boolean; unit?: boolean } = {}): string {
  const n = Number(value ?? 0);
  if (!Number.isFinite(n)) return "—";
  const text = opts.decimals ? nf2.format(n) : nf.format(n);
  return opts.unit === false ? text : `${text} ر.ي`;
}

export function compact(value: unknown): string {
  const n = Number(value ?? 0);
  if (Math.abs(n) >= 1_000_000) return `${nf.format(Math.round(n / 100_000) / 10)} مليون`;
  if (Math.abs(n) >= 1_000) return `${nf.format(Math.round(n / 100) / 10)} ألف`;
  return nf.format(n);
}

export const num = (value: unknown) => nf.format(Number(value ?? 0));

const months = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

export function date(value: unknown, withTime = false): string {
  if (!value) return "—";
  const d = new Date(String(value).length === 10 ? `${String(value)}T00:00:00` : String(value));
  if (Number.isNaN(d.getTime())) return "—";
  const base = `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  return withTime ? `${base} · ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : base;
}

export const monthLabel = (key: string) => { const [y, m] = key.split("-"); return `${months[Number(m) - 1]?.slice(0, 3) ?? key} ${y?.slice(2) ?? ""}`; };
export const shortMonth = (key: string) => months[Number(key.split("-")[1]) - 1] ?? key;

export function relative(value: unknown): string {
  if (!value) return "";
  const diff = (Date.now() - new Date(String(value)).getTime()) / 1000;
  if (diff < 60) return "الآن";
  if (diff < 3600) return `منذ ${Math.floor(diff / 60)} دقيقة`;
  if (diff < 86400) return `منذ ${Math.floor(diff / 3600)} ساعة`;
  if (diff < 86400 * 30) return `منذ ${Math.floor(diff / 86400)} يوم`;
  return date(value);
}

export const today = () => new Date().toISOString().slice(0, 10);
export function addYears(iso: string, years: number) { const d = new Date(`${iso}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + years); return d.toISOString().slice(0, 10); }
export const bytes = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export const area = (sqm: unknown) => (sqm ? `${nf.format(Number(sqm))} م²` : "—");
export const initials = (name: string) => name.replace(/^(ال|الشيخ|الحاج|الأستاذ)\s*/u, "").split(/\s+/).slice(0, 2).map((w) => w.replace(/^ال/u, "")[0] ?? "").join(" ");
export const percent = (v: unknown) => `${nf.format(Number(v ?? 0))}٪`;

/* ---------- تفقيط المبالغ بالعربية (للسندات) ---------- */
const ones = ["", "واحد", "اثنان", "ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة", "أحد عشر", "اثنا عشر", "ثلاثة عشر", "أربعة عشر", "خمسة عشر", "ستة عشر", "سبعة عشر", "ثمانية عشر", "تسعة عشر"];
const tens = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const hundreds = ["", "مائة", "مائتان", "ثلاثمائة", "أربعمائة", "خمسمائة", "ستمائة", "سبعمائة", "ثمانمائة", "تسعمائة"];
function below1000(n: number): string {
  const h = Math.floor(n / 100), r = n % 100;
  const parts: string[] = [];
  if (h) parts.push(hundreds[h]);
  if (r) parts.push(r < 20 ? ones[r] : (r % 10 ? `${ones[r % 10]} و${tens[Math.floor(r / 10)]}` : tens[Math.floor(r / 10)]));
  return parts.join(" و");
}
const scales: [number, string, string, string][] = [[1e9, "مليار", "ملياران", "مليارات"], [1e6, "مليون", "مليونان", "ملايين"], [1e3, "ألف", "ألفان", "آلاف"]];
export function amountInWords(value: unknown): string {
  let n = Math.floor(Number(value ?? 0));
  if (!n) return "صفر ريال يمني";
  const parts: string[] = [];
  for (const [size, one, two, many] of scales) {
    const q = Math.floor(n / size);
    if (q) { parts.push(q === 1 ? one : q === 2 ? two : q <= 10 ? `${below1000(q)} ${many}` : `${below1000(q)} ${one}`); n %= size; }
  }
  if (n) parts.push(below1000(n));
  return `فقط ${parts.join(" و")} ريال يمني لا غير`;
}
