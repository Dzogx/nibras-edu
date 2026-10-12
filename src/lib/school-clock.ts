/* ============================================================
 * ساعة الأستاذ — أي يوم تعرضه شاشة اليوم، وأي حصة في أي حالة؟
 * ------------------------------------------------------------
 * قرار الأستاذ (2026-10-11): «شاشة الصباح تعني تحضير الدرس في الصباح 🤔
 * من المفروض أن يكون في الليل لا؟!» — يوم الأستاذ يبدأ ليلًا.
 *
 * لكن الليلة ليست الحالة الوحيدة التي يكون فيها «الغد» هو المفيد:
 * من أنهى حصصه كلها في الثالثة والنصف وفتح المنصة لا يريد أن يرى حصصًا
 * صارت ماضية، ولا أن تنتظره الشاشة حتى 17:00 لتفهم أنه يحضّر ليوم آخر.
 *
 * القاعدة الواحدة (بدل شرط الساعة وحده):
 *   إن بقيت حصة لم ينته وقتها اليوم  ← اعرض اليوم (وميّز ما مضى/الآن/القادم)
 *   وإلا (انتهى اليوم، أو عطلة، أو ليل) ← اعرض يوم التدريس القادم وضع «التحضير»
 *
 * هذا الملف دوال نقية: تُختبر على كل يوم وكل ساعة بلا متصفح ولا شبكة.
 * ============================================================ */

/** أيّام التدريس في الجزائر: الأحد(0) … الخميس(4). الجمعة(5) والسبت(6) عطلة. */
export const SCHOOL_DAYS = [0, 1, 2, 3, 4] as const;

export const isSchoolDay = (jsDay: number): boolean => jsDay >= 0 && jsDay <= 4;

/** أقرب يوم تدريس بعد `from` (لا يشمل `from` نفسه) */
export function nextSchoolDay(from: number): number {
  let d = from % 7;
  for (let i = 0; i < 7; i++) {
    d = (d + 1) % 7;
    if (isSchoolDay(d)) return d;
  }
  return 0;
}

/** "14:05" → دقائق من منتصف الليل (قيمة غير صالحة ← NaN) */
export function toMinutes(hhmm: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm ?? "").trim());
  if (!m) return NaN;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(h) || !Number.isFinite(mm) || h > 23 || mm > 59) return NaN;
  return h * 60 + mm;
}

export interface ClockSlot {
  startTime: string;
  endTime: string;
}

export type SessionState = "done" | "now" | "next";

export interface SchoolClockInput {
  /** يوم JS: 0=الأحد … 6=السبت */
  jsDay: number;
  /** ساعات ودقائق محلية (الخادم على توقيت الجزائر) */
  hour: number;
  minute: number;
  /** حصص اليوم نفسه (من الجدول الأسبوعي) */
  todaySlots: ClockSlot[];
  /** بعد هذه الساعة يعتبر اليوم منتهيًا ولو بقيت حصة في الجدول (حارس الاحتياط) */
  prepFromHour?: number;
}

export interface SchoolClockDecision {
  /** يوم العرض: اليوم نفسه أو يوم التدريس القادم */
  targetDay: number;
  /** وضع التحضير = الشاشة تتحدث عن يوم غير اليوم (ليلة/عطلة/انتهى اليوم) */
  isPrepMode: boolean;
  /** اليوم المعروض يوم عطلة أسبوعية (لا حصص أصلًا) */
  isWeekend: boolean;
  /** سبب وضع التحضير — يُشرح للأستاذ بلا غموض */
  reason: "evening" | "weekend" | "day-done" | "school-day";
  /** هل كل حصص اليوم صارت ماضية؟ */
  dayDone: boolean;
}

/**
 * أي يوم نعرض؟ القرار الوحيد الذي تُبنى عليه شاشة اليوم.
 * ملاحظة: إن لم يُعرف وقت حصة (جدول قديم/ناقص) لا نخمّن — نُبقي اليوم
 * حتى ساعة الاحتياط، لأن إخفاء حصص محتملة أخطر من عرض حصص ماضية.
 */
export function decideSchoolClock(input: SchoolClockInput): SchoolClockDecision {
  const prepFromHour = input.prepFromHour ?? 17;
  const weekend = !isSchoolDay(input.jsDay);
  const nowMin = input.hour * 60 + input.minute;
  const times = input.todaySlots
    .map((s) => ({ start: toMinutes(s.startTime), end: toMinutes(s.endTime) }))
    .filter((t) => Number.isFinite(t.start) && Number.isFinite(t.end));

  const remaining = times.filter((t) => t.end > nowMin).length;
  const dayDone = times.length > 0 && remaining === 0;

  if (weekend) {
    return {
      targetDay: nextSchoolDay(input.jsDay),
      isPrepMode: true,
      isWeekend: true,
      reason: "weekend",
      dayDone: false,
    };
  }
  if (input.hour >= prepFromHour) {
    return {
      targetDay: nextSchoolDay(input.jsDay),
      isPrepMode: true,
      isWeekend: false,
      reason: "evening",
      dayDone,
    };
  }
  if (dayDone) {
    return {
      targetDay: nextSchoolDay(input.jsDay),
      isPrepMode: true,
      isWeekend: false,
      reason: "day-done",
      dayDone: true,
    };
  }
  return {
    targetDay: input.jsDay,
    isPrepMode: false,
    isWeekend: false,
    reason: "school-day",
    dayDone: false,
  };
}

/** حالة كل حصة معروضة من يوم جارٍ: مضت / الآن / قادمة */
export function sessionStates(slots: ClockSlot[], hour: number, minute: number): SessionState[] {
  const nowMin = hour * 60 + minute;
  return slots.map((s) => {
    const start = toMinutes(s.startTime);
    const end = toMinutes(s.endTime);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return "next";
    if (end <= nowMin) return "done";
    if (start <= nowMin) return "now";
    return "next";
  });
}

/** اسم اليوم بالعربية (نفس ترتيب DAYS في مخطط الجدول) */
export const DAY_NAMES_AR = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] as const;
