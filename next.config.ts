import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["docx", "pdf-parse", "mammoth"],
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
};

export default nextConfig;
