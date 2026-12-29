import path from "node:path";
import type { NextConfig } from "next";

/**
 * إذا ضُبط API_ORIGIN تمرر الواجهة /api/v1 إلى خادم Express الخارجي (الجلسة HttpOnly تبقى على النطاق نفسه).
 * في التطوير المحلي بدون API_ORIGIN يُستخدم http://localhost:4000.
 * في الإنتاج بدون API_ORIGIN (مثل Vercel) يعمل الـ API مدمجًا ببيانات تجريبية: src/app/api/v1/[...path]/route.ts
 */
const apiOrigin = process.env.API_ORIGIN ?? (process.env.NODE_ENV === "production" ? null : "http://localhost:4000");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  outputFileTracingRoot: path.join(__dirname, "../.."),
  serverExternalPackages: ["express", "cors", "dotenv", "@supabase/supabase-js"],
  experimental: { externalDir: true },
  webpack(config) {
    // كود الـ API مكتوب بأسلوب NodeNext (استيراد ".js" لملفات ".ts")
    config.resolve.extensionAlias = { ...config.resolve.extensionAlias, ".js": [".ts", ".js"] };
    return config;
  },
  async rewrites() {
    return { beforeFiles: apiOrigin ? [{ source: "/api/v1/:path*", destination: `${apiOrigin}/api/v1/:path*` }] : [], afterFiles: [], fallback: [] };
  },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] }];
  },
};
export default nextConfig;
