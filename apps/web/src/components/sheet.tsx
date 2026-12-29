import type { ReactNode } from "react";
import { date } from "@/lib/format";
import { Seal } from "./icons";

/** رأس رسمي موحد للكشوف والسندات المطبوعة. */
export function ReportHead({ title, subtitle, reference }: { title: string; subtitle?: ReactNode; reference?: string }) {
  return (
    <div className="report-head">
      <div className="row gap-3"><span className="brand-seal"><Seal /></span><div><div className="xs muted">الجمهورية اليمنية — وزارة الأوقاف والإرشاد</div><strong>مكتب الأوقاف والإرشاد بمحافظة إب</strong></div></div>
      <div style={{ textAlign: "center" }}><h2>{title}</h2>{subtitle && <div className="small muted">{subtitle}</div>}</div>
      <div className="small" style={{ textAlign: "end" }}><div className="muted xs">تاريخ الإصدار</div><b>{date(new Date().toISOString())}</b>{reference && <div className="mono xs mt-1">{reference}</div>}</div>
    </div>
  );
}
