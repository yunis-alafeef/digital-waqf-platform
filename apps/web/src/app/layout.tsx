import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "منصة وقف الرقمية", description: "إدارة وحصر الممتلكات الوقفية" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
