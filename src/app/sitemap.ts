import type { MetadataRoute } from "next";

/* ============================================================
 * sitemap.xml — الصفحات العامة فقط (بلا مساحة العمل الخاصة)
 * يُشار إليه من robots.ts؛ وجوده يمنع رابطًا ميتًا (404).
 * ============================================================ */

export default function sitemap(): MetadataRoute.Sitemap {
  const appUrl = "https://nibras-edu.vercel.app";
  const now = new Date();
  const pages: { path: string; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]; priority: number }[] = [
    { path: "/", changeFrequency: "weekly", priority: 1 },
    { path: "/guide", changeFrequency: "monthly", priority: 0.8 },
    { path: "/help", changeFrequency: "monthly", priority: 0.6 },
    { path: "/try", changeFrequency: "monthly", priority: 0.7 },
    { path: "/present", changeFrequency: "monthly", priority: 0.5 },
  ];
  return pages.map((p) => ({
    url: `${appUrl}${p.path === "/" ? "" : p.path}`,
    lastModified: now,
    changeFrequency: p.changeFrequency,
    priority: p.priority,
  }));
}
