export const tables = {
  users: "user_id",
  waqifs: "waqif_id",
  waqfs: "waqf_id",
  properties: "property_id",
  gis_parcels: "parcel_id",
  encroachments: "encroachment_id",
  documents: "document_id",
  waqif_conditions: "condition_id",
  beneficiaries: "beneficiary_id",
  waqf_beneficiaries: "entitlement_id",
  tenants: "tenant_id",
  lease_contracts: "contract_id",
  invoices: "invoice_id",
  payments: "payment_id",
  financial_transactions: "transaction_id",
  distribution_runs: "run_id",
  disbursements: "disbursement_id",
  service_requests: "request_id",
  request_notes: "note_id",
  notifications: "notification_id",
  audit_logs: "log_id",
} as const;

export type Table = keyof typeof tables;
export const uuidTables: Table[] = ["users", "documents"];
export type Row = Record<string, unknown>;

export interface Repository {
  readonly kind: "memory" | "supabase";
  list(table: Table, filter?: Row): Promise<Row[]>;
  get(table: Table, id: string | number): Promise<Row | null>;
  insert(table: Table, row: Row): Promise<Row>;
  update(table: Table, id: string | number, patch: Row): Promise<Row>;
  saveFile(path: string, content: Buffer, mime: string): Promise<void>;
  readFile(path: string): Promise<Buffer | null>;
}
