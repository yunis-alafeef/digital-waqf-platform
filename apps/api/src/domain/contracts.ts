export type ContractStatus = "draft" | "active" | "expired" | "cancelled" | "terminated";

export interface ContractLike { contract_id: number; property_id: number; start_date: string; end_date: string; contract_status: ContractStatus }

const blocking: ContractStatus[] = ["draft", "active"];

/** يمنع تداخل عقدين ساريين أو مسودتين على الأصل نفسه في الفترة نفسها. */
export function findConflict(candidate: { property_id: number; start_date: string; end_date: string; contract_id?: number }, existing: ContractLike[]): ContractLike | undefined {
  return existing.find((c) =>
    c.property_id === candidate.property_id &&
    c.contract_id !== candidate.contract_id &&
    blocking.includes(c.contract_status) &&
    c.start_date < candidate.end_date &&
    candidate.start_date < c.end_date,
  );
}

export function expiringSoon<T extends ContractLike>(contracts: T[], today: string, withinDays = 60): (T & { days_left: number })[] {
  return contracts
    .filter((c) => c.contract_status === "active")
    .map((c) => ({ ...c, days_left: Math.round((Date.parse(c.end_date) - Date.parse(today)) / 86_400_000) }))
    .filter((c) => c.days_left >= 0 && c.days_left <= withinDays)
    .sort((a, b) => a.days_left - b.days_left);
}

/** المدة الافتراضية وفق المقابلة الميدانية: الزراعي والأراضي والعرصات ثلاث سنوات، المعمور والاستثماري سنة. */
export function defaultTermYears(propertyType: string): number {
  return ["agricultural", "land", "plot"].includes(propertyType) ? 3 : 1;
}
