import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/** بيان تطبيق الويب — يتيح «إضافة إلى الشاشة الرئيسية» كتطبيق مستقل */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${siteConfig.nameAr} — ${siteConfig.name}`,
    short_name: siteConfig.nameAr,
    description: siteConfig.description,
    lang: "ar",
    dir: "rtl",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fbfaf7",
    theme_color: "#0d9488",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
