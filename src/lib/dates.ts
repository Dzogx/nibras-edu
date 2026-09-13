/**
 * ═══════════════════════════════════════════════════════════
 * التاريخ المزدوج — الهجري والميلادي بأرقام غربية
 * كما تُكتب على الوثائق الرسمية الجزائرية، بأسماء الأشهر
 * الجزائرية (جانفي، فيفري، سبتمبر…) للميلادية.
 * ═══════════════════════════════════════════════════════════
 */

/** التاريخ الميلادي بالعربية الجزائرية: "الجمعة 13 سبتمبر 2026" */
export function gregorianDateAr(date: Date = new Date(), withWeekday = true): string {
  return new Intl.DateTimeFormat("ar-DZ-u-nu-latn", {
    ...(withWeekday ? { weekday: "long" as const } : {}),
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

/**
 * التاريخ الهجري (تقويم أم القرى — الأقرب للرصد الفعلي والمعتمد جزائريًا) — "2 ربيع الآخر 1448 هـ"
 * يعيد null إذا لم تدعم البيئة التقويم الهجري (فلا نُظهر تاريخًا خاطئًا).
 */
export function hijriDateAr(date: Date = new Date()): string | null {
  try {
    const fmt = new Intl.DateTimeFormat("ar-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
    const cal = fmt.resolvedOptions().calendar ?? "";
    if (!cal.startsWith("islamic")) return null;
    return fmt.format(date);
  } catch {
    return null;
  }
}

/** السطر المزدوج الكامل: "الجمعة 13 سبتمبر 2026 م — 1 ربيع الآخر 1448 هـ" */
export function dualDateLine(date: Date = new Date(), withWeekday = true): string {
  const g = gregorianDateAr(date, withWeekday);
  const h = hijriDateAr(date);
  return h ? `${g} م — ${h}` : `${g} م`;
}

/** سطر مضغوط للأماكن الضيقة: "13 سبتمبر 2026 م · 1 ربيع الآخر 1448 هـ" */
export function dualDateCompact(date: Date = new Date()): string {
  const g = gregorianDateAr(date, false);
  const h = hijriDateAr(date);
  return h ? `${g} م · ${h}` : `${g} م`;
}

const ARABIC_INDIC = /[\u0660-\u0669\u06F0-\u06F9]/;

/** أي نص تاريخ به أرقام غربية حصرًا (هوية المنصة) */
export function hasWesternDigitsOnly(text: string): boolean {
  return !ARABIC_INDIC.test(text);
}
