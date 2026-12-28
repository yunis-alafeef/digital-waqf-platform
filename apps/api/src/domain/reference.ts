const prefixes = { waqf: "WQ", property: "AS", contract: "LC", receipt: "RC", request: "REQ", invoice: "INV", transaction: "TX", run: "DS", encroachment: "EN" } as const;
export type ReferenceKind = keyof typeof prefixes;

export function reference(kind: ReferenceKind, id: number, year = new Date().getFullYear()): string {
  const pad = kind === "waqf" || kind === "property" ? 5 : 4;
  return kind === "waqf" || kind === "property" ? `${prefixes[kind]}-${String(id).padStart(pad, "0")}` : `${prefixes[kind]}-${year}-${String(id).padStart(pad, "0")}`;
}
