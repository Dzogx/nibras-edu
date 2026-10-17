import type { NextConfig } from "next";

/*
 * ترويسات الأمن — تُطبق دائمًا إلا X-Frame-Options وHSTS
 * فلا يُرسلان إلا في الإنتاج (البيئة المحلية تُعاين داخل إطارات
 * المنصة فترويسة الإطارات ستكسر المعاينة).
 */
const isProd = process.env.VERCEL_ENV === "production";
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(isProd
    ? [
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ]
    : []),
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      { source: "/(.*)", headers: securityHeaders },
      { source: "/api/(.*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["docx", "pdf-parse", "mammoth", "xlsx", "mupdf", "msedge-tts"],
  experimental: {
    optimizePackageImports: ["lucide-react"],
    /* مشروع متعدد المسارات يُبنى أيضًا في بيئة بذاكرة محدودة؛ تقليل توازي
       البناء لا يغيّر Runtime ويمنع قتل عامل التحقق على أجهزة الوكلاء. */
    cpus: 1,
  },
  /* ضمان شمول ملفات MuPDF (wasm) في حزمة الدوال */
  outputFileTracingIncludes: {
    "/api/parse/raqmana": ["./node_modules/mupdf/dist/**"],
    "/api/parse/roster": ["./node_modules/mupdf/dist/**"],
  },
};

export default nextConfig;
