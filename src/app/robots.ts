import type { MetadataRoute } from "next";

/* ============================================================
 * robots.txt — سياسة الزحف
 *
 * القاعدة: صفحة الهبوط والدليل العام مفتوحان للفهرسة، أما مساحة
 * العمل الخاصة بالأستاذ (خلف تسجيل الدخول) وكل نقاط الـ API فهي
 * مغلقة. هذا يحمي أيضًا من زحف أدوات الاختبار السحابية التي تحترم
 * robots (مثل TestSprite) فتستهلك حصص التوليد بلا فائدة.
 * ============================================================ */

export default function robots(): MetadataRoute.Robots {
  const appUrl = "https://nibras-edu.vercel.app";
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/$", "/guide", "/help", "/try", "/present", "/brand"],
        disallow: [
          "/api/",
          "/admin",
          "/print/",
          "/dashboard",
          "/lessons",
          "/generate",
          "/timetable",
          "/schedule",
          "/weekly",
          "/today",
          "/pace",
          "/analytics",
          "/backup",
          "/bank",
          "/bem",
          "/community",
          "/correct",
          "/curriculum",
          "/exam-builder",
          "/gradebook",
          "/inspection",
          "/library",
          "/reserve",
          "/settings",
          "/strategies",
          "/strategies-lab",
          "/studio",
          "/tools",
          "/workspace",
          "/slides",
          "/offline",
        ],
      },
    ],
    sitemap: `${appUrl}/sitemap.xml`,
    host: appUrl,
  };
}
