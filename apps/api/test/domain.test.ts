import { describe, expect, it } from "vitest";
import { allocate, fromMinor, toMinor } from "../src/domain/money.js";
import { buildSchedule, invoiceBalance, summarize } from "../src/domain/finance.js";
import { defaultTermYears, expiringSoon, findConflict } from "../src/domain/contracts.js";
import { computeDistribution } from "../src/domain/distribution.js";
import { centroid, isValidRing, polygonAreaSqm } from "../src/domain/geo.js";
import { canonical } from "../src/services/audit.js";
import { effectivePermissions } from "../src/domain/permissions.js";

describe("money", () => {
  it("يحول المبالغ إلى وحدات صغرى بدون أخطاء الفاصلة العائمة", () => {
    expect(toMinor("0.1") + toMinor("0.2")).toBe(toMinor("0.3"));
    expect(fromMinor(toMinor("1250.5"))).toBe("1250.50");
  });
  it("يوزع المجموع بالضبط بطريقة أكبر باقٍ", () => {
    const parts = allocate(10_000, [1, 1, 1]);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(10_000);
    expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
  });
});

describe("finance", () => {
  it("يقسم الإيجار السنوي إلى أقساط مجموعها يساوي قيمة العقد", () => {
    const schedule = buildSchedule({ start_date: "2026-01-01", end_date: "2027-01-01", annual_rent: "100000", payment_frequency: "monthly" });
    expect(schedule).toHaveLength(12);
    expect(schedule.reduce((s, i) => s + toMinor(i.amount_due), 0)).toBe(toMinor("100000"));
  });
  it("عقد ثلاث سنوات بدفعات سنوية = ثلاث فواتير", () => {
    expect(buildSchedule({ start_date: "2026-01-01", end_date: "2029-01-01", annual_rent: "50000", payment_frequency: "annual" })).toHaveLength(3);
  });
  it("يحسب المتبقي وحالة التأخر من المدفوعات", () => {
    const b = invoiceBalance({ invoice_id: 1, contract_id: 1, due_date: "2026-01-01", amount_due: "1000" }, [{ invoice_id: 1, amount_paid: "400" }], "2026-01-11");
    expect(b.remaining).toBe("600.00");
    expect(b.status).toBe("overdue");
    expect(b.days_overdue).toBe(10);
    const s = summarize([b]);
    expect(s.collection_rate).toBe(40);
  });
});

describe("contracts", () => {
  const existing = [{ contract_id: 1, property_id: 5, start_date: "2026-01-01", end_date: "2027-01-01", contract_status: "active" as const }];
  it("يمنع تداخل عقدين على الأصل نفسه", () => {
    expect(findConflict({ property_id: 5, start_date: "2026-06-01", end_date: "2027-06-01" }, existing)).toBeDefined();
    expect(findConflict({ property_id: 5, start_date: "2027-01-01", end_date: "2028-01-01" }, existing)).toBeUndefined();
    expect(findConflict({ property_id: 6, start_date: "2026-06-01", end_date: "2027-06-01" }, existing)).toBeUndefined();
  });
  it("يلتقط العقود التي تنتهي خلال المهلة", () => {
    expect(expiringSoon(existing, "2026-12-01", 60)[0].days_left).toBe(31);
    expect(expiringSoon(existing, "2026-06-01", 60)).toHaveLength(0);
  });
  it("المدة الافتراضية: الزراعي والعرصات 3 سنوات والمعمور سنة", () => {
    expect(defaultTermYears("agricultural")).toBe(3);
    expect(defaultTermYears("plot")).toBe(3);
    expect(defaultTermYears("shop")).toBe(1);
  });
});

describe("distribution", () => {
  it("يخصم المقادير الثابتة أولًا ثم النسب، ومجموع السطور لا يتجاوز المتاح", () => {
    const result = computeDistribution("10000", [
      { condition_id: 1, condition_title: "صيانة", priority_order: 1, fixed_amount: "2000" },
      { condition_id: 2, condition_title: "طلاب", priority_order: 2, share_percentage: "50" },
      { condition_id: 3, condition_title: "أيتام", priority_order: 3, share_percentage: "50" },
    ], [
      { entitlement_id: 1, beneficiary_id: 1, beneficiary_name: "أ", condition_id: 1, share_percentage: "100" },
      { entitlement_id: 2, beneficiary_id: 2, beneficiary_name: "ب", condition_id: 2, share_percentage: "100" },
      { entitlement_id: 3, beneficiary_id: 3, beneficiary_name: "ج", condition_id: 3, share_percentage: "50" },
      { entitlement_id: 4, beneficiary_id: 4, beneficiary_name: "د", condition_id: 3, share_percentage: "50" },
    ]);
    const amounts = Object.fromEntries(result.lines.map((l) => [l.entitlement_id, l.amount]));
    expect(amounts[1]).toBe("2000.00");
    expect(amounts[2]).toBe("4000.00");
    expect(amounts[3]).toBe("2000.00");
    expect(result.allocated).toBe("10000.00");
  });
  it("ينبه عند عدم كفاية المتاح أو غياب المستفيدين", () => {
    const r = computeDistribution("500", [{ condition_id: 1, condition_title: "صيانة", priority_order: 1, fixed_amount: "1000" }], []);
    expect(r.warnings.length).toBeGreaterThan(0);
  });
});

describe("geo", () => {
  const ring: [number, number][] = [[44.18, 13.97], [44.181, 13.97], [44.181, 13.971], [44.18, 13.971], [44.18, 13.97]];
  it("يتحقق من صحة المضلع ويحسب مساحة معقولة", () => {
    expect(isValidRing(ring)).toBe(true);
    const area = polygonAreaSqm(ring);
    expect(area).toBeGreaterThan(11_000);
    expect(area).toBeLessThan(13_000);
    const [lng, lat] = centroid(ring);
    expect(lng).toBeCloseTo(44.1805, 3);
    expect(lat).toBeCloseTo(13.9705, 3);
  });
});

describe("audit & permissions", () => {
  it("التجزئة لا تتأثر بترتيب المفاتيح (jsonb)", () => {
    expect(canonical({ b: 1, a: { d: 2, c: 3 } })).toBe(canonical({ a: { c: 3, d: 2 }, b: 1 }));
  });
  it("المستأجر والمستفيد بدون صلاحيات إدارية", () => {
    expect(effectivePermissions("tenant")).toEqual([]);
    expect(effectivePermissions("nazir")).toContain("distribution.approve");
  });
});
