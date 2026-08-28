/**
 * إعدادات عامة للتطبيق — الاسم قابل للتغيير من متغيرات البيئة.
 */
export const siteConfig = {
  name: process.env.NEXT_PUBLIC_APP_NAME || "Nibras Edu",
  nameAr: process.env.NEXT_PUBLIC_APP_NAME_AR || "نبراس",
  tagline:
    process.env.NEXT_PUBLIC_APP_TAGLINE ||
    "مساعد أساتذة الاجتماعيات — التعليم المتوسط — الجزائر",
  description:
    "من وضعيتك التعليمية إلى حزمة كاملة: مذكرة، بطاقة تعلم نشط، خريطة ذهنية، أنشطة، تقويمات بالسندات، اختبارات وشبكات تقييم — وفق المقاطع الرسمية لمخططات 2022.",
  url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  company: "Nibras Edu",
} as const;

export type SiteConfig = typeof siteConfig;
