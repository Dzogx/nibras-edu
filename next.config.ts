import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["docx", "pdf-parse", "mammoth", "xlsx", "mupdf"],
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
};

export default nextConfig;
