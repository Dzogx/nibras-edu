/**
 * إعدادات اللغة — نبراس عربية أحادية الهوية (الترجمات الفرنسية/الإنجليزية
 * كانت مخلفات عصر القالب العام وحُذفت: لا مبدّل لغة ولا جمهور لها).
 */
export const locales = ["ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "ar";

export const localeNames: Record<Locale, string> = {
  ar: "العربية",
};

export function dirFor(_locale: Locale): "rtl" | "ltr" {
  return "rtl";
}

export const LOCALE_COOKIE = "nibras_locale";
