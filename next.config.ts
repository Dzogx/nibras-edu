import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["docx", "pdf-parse", "mammoth", "xlsx", "mupdf"],
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  /* ضمان شمول ملفات MuPDF (wasm) في حزمة الدوال */
  outputFileTracingIncludes: {
    "/api/parse/raqmana": ["./node_modules/mupdf/dist/**"],
    "/api/parse/roster": ["./node_modules/mupdf/dist/**"],
  },
};

export default nextConfig;
