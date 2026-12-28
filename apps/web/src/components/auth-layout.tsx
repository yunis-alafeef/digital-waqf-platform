import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, Seal } from "./icons";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <aside className="auth-art">
        <div className="pattern" />
        <Link href="/" className="row gap-4"><span className="brand-seal"><Seal /></span><span><b className="display">منصة الأوقاف الرقمية</b><br /><span className="xs" style={{ color: "var(--gold-400)" }}>مكتب الأوقاف والإرشاد — محافظة إب</span></span></Link>
        <div>
          <h1>صونٌ للأمانة،<br /><em>وإدارةٌ رشيدة</em> لكل وقف.</h1>
          <p>سجل موحد للأوقاف والأصول، ووثائق محفوظة ببصمة رقمية، وحصر جغرافي على الخريطة، وتحصيل شفاف يصل ريعه إلى مستحقيه وفق شروط الواقفين.</p>
          <div className="auth-points">
            <div><Icon name="shield" />صلاحيات دقيقة حسب الدور وسجل تدقيق غير قابل للتلاعب</div>
            <div><Icon name="map" />حصر الأصول بالحدود والمساحات على الخريطة</div>
            <div><Icon name="receipt" />سندات قبض ومتابعة متأخرات فورية</div>
          </div>
        </div>
        <p className="xs" style={{ color: "#6f83a0", margin: 0 }}>مشروع تخرج — المنصة الرقمية لإدارة وحصر الممتلكات الوقفية</p>
      </aside>
      <div className="auth-panel">{children}</div>
    </div>
  );
}
