import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic, Noto_Kufi_Arabic } from "next/font/google";
import { OverlayProvider } from "@/components/overlay";
import { SessionProvider } from "@/lib/session";
import "./globals.css";

const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-plex", display: "swap" });
const kufi = Noto_Kufi_Arabic({ subsets: ["arabic"], weight: ["600", "700"], variable: "--font-kufi", display: "swap" });

export const metadata: Metadata = {
  title: { default: "منصة الأوقاف الرقمية — محافظة إب", template: "%s · منصة الأوقاف الرقمية" },
  description: "المنصة الرقمية لإدارة وحصر الممتلكات الوقفية: سجل الأوقاف والأصول، الوثائق، الحصر الجغرافي، العقود والتحصيل، المستفيدون، والخدمات الإلكترونية.",
};
export const viewport: Viewport = { themeColor: "#0c1a2e", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" className={`${plex.variable} ${kufi.variable}`}>
      <body>
        <SessionProvider><OverlayProvider>{children}</OverlayProvider></SessionProvider>
      </body>
    </html>
  );
}
