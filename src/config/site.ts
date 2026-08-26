/**
 * إعدادات عامة للتطبيق — الاسم قابل للتغيير من متغيرات البيئة.
 */
export const siteConfig = {
  name: process.env.NEXT_PUBLIC_APP_NAME || "Nibras Edu",
  nameAr: process.env.NEXT_PUBLIC_APP_NAME_AR || "نبراس",
  tagline:
    process.env.NEXT_PUBLIC_APP_TAGLINE ||
    "منصة الذكاء الاصطناعي لإعداد الحزم التعليمية",
  description:
    "حوِّل معلومات درسك إلى حزمة تعليمية كاملة: مذكرة، بطاقة تعلم نشط، خريطة ذهنية، أنشطة، تقويمات، اختبارات وشبكات تقييم — خلال دقائق.",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  company: "Nibras Edu",
} as const;

export type SiteConfig = typeof siteConfig;
