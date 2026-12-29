import { allocate, fromMinor, sumMinor, toMinor, type Minor } from "./money.js";

export interface ConditionInput { condition_id: number; condition_title: string; priority_order: number; share_percentage?: unknown; fixed_amount?: unknown }
export interface EntitlementInput { entitlement_id: number; beneficiary_id: number; beneficiary_name: string; condition_id: number | null; share_percentage: unknown }

export interface DistributionLine { entitlement_id: number; beneficiary_id: number; beneficiary_name: string; condition_id: number; condition_title: string; amount: string }
export interface DistributionResult {
  available: string;
  allocated: string;
  unallocated: string;
  lines: DistributionLine[];
  conditions: { condition_id: number; condition_title: string; pot: string; beneficiaries: number }[];
  warnings: string[];
}

/**
 * احتساب الاستحقاقات:
 * 1) المصارف ذات المقدار الثابت تُخصم أولًا حسب الأولوية حتى ينفد المتاح.
 * 2) المصارف النسبية تأخذ نسبتها من المتبقي بعد المقادير الثابتة.
 * 3) نصيب كل مصرف يوزع على مستفيديه حسب نسبهم مع حفظ المجموع بالضبط.
 */
export function computeDistribution(availableValue: unknown, conditions: ConditionInput[], entitlements: EntitlementInput[]): DistributionResult {
  const warnings: string[] = [];
  const available = toMinor(availableValue);
  const ordered = [...conditions].sort((a, b) => a.priority_order - b.priority_order);
  const pots = new Map<number, Minor>();

  let remaining = available;
  for (const condition of ordered) {
    const fixed = toMinor(condition.fixed_amount);
    if (fixed > 0) {
      const granted = Math.min(fixed, remaining);
      if (granted < fixed) warnings.push(`لم يكفِ المتاح لتغطية المقدار الثابت لمصرف «${condition.condition_title}».`);
      pots.set(condition.condition_id, granted);
      remaining -= granted;
    }
  }

  const percentConditions = ordered.filter((c) => toMinor(c.fixed_amount) === 0 && toMinor(c.share_percentage) > 0);
  const percentTotal = sumMinor(percentConditions.map((c) => toMinor(c.share_percentage)));
  if (percentTotal > 10_000) warnings.push("مجموع نسب المصارف يتجاوز 100٪؛ يجب مراجعة شروط الواقف قبل الاعتماد.");
  const pool = remaining;
  for (const condition of percentConditions) {
    const pot = Math.floor((pool * toMinor(condition.share_percentage)) / 10_000);
    pots.set(condition.condition_id, pot);
    remaining -= pot;
  }

  const lines: DistributionLine[] = [];
  const conditionSummaries: DistributionResult["conditions"] = [];
  for (const condition of ordered) {
    const pot = pots.get(condition.condition_id) ?? 0;
    const members = entitlements.filter((e) => e.condition_id === condition.condition_id);
    conditionSummaries.push({ condition_id: condition.condition_id, condition_title: condition.condition_title, pot: fromMinor(pot), beneficiaries: members.length });
    if (members.length === 0) {
      if (pot > 0) { warnings.push(`لا يوجد مستفيدون مرتبطون بمصرف «${condition.condition_title}»؛ بقي نصيبه دون توزيع.`); remaining += pot; }
      continue;
    }
    const weights = members.map((m) => toMinor(m.share_percentage));
    const shareTotal = sumMinor(weights);
    if (shareTotal !== 10_000) warnings.push(`مجموع نسب المستفيدين في مصرف «${condition.condition_title}» يساوي ${fromMinor(shareTotal)}٪ وليس 100٪؛ وُزع النصيب نسبيًا.`);
    allocate(pot, weights).forEach((amount, index) => {
      const member = members[index];
      lines.push({ entitlement_id: member.entitlement_id, beneficiary_id: member.beneficiary_id, beneficiary_name: member.beneficiary_name, condition_id: condition.condition_id, condition_title: condition.condition_title, amount: fromMinor(amount) });
    });
  }

  const unlinked = entitlements.filter((e) => e.condition_id === null).length;
  if (unlinked > 0) warnings.push(`${unlinked} من الاستحقاقات غير مرتبطة بشرط؛ لم تدخل في الاحتساب.`);
  const allocated = sumMinor(lines.map((l) => toMinor(l.amount)));
  return { available: fromMinor(available), allocated: fromMinor(allocated), unallocated: fromMinor(available - allocated), lines, conditions: conditionSummaries, warnings };
}
