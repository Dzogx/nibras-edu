import { normalizeAr } from "@/lib/arabic";
import type { CriterionKey } from "@/services/class-diagnosis";

/* ============================================================
 * P4.4 — التحقق الدلالي الحتمي من تقويم التحقق
 *
 * السؤال: هل أسئلة تقويم التحقق تعالج أضعف معيار ظهر في
 * تشخيص المعالجة فعلًا؟
 *
 * الطريقة: مقاربة حتمية بكلمات دالة — لكل معيار من المعايير
 * الأربعة قائمة مؤشرات لغوية (أفعال إجرائية وأدوات المادة)
 * تُطابق على نصوص الوضعيات بعد normalizeAr. الأسلوب نفسه
 * المعتمد في مدقق بلوم العربي ومدقق النطاق (P2-P3): حتمية
 * كاملة، صفر شبكة، صفر ذكاء اصطناعي.
 *
 * ⚠ حدود معلنة: هذا فحص مؤشرات لغوية لا فهم دلالي عميق —
 * نتيجته "مؤشر استهداف" يُعرض للأستاذ ويُدوَّن في الوثيقة،
 * والحكم النهائي للأستاذ دائمًا (مبدأ المنصة).
 * ============================================================ */

/** مؤشرات كل معيار — أفعال وأدوات تدل أن الوضعية تُدرّب هذا المعيار تحديدًا */
export const CRITERION_FOCUS_INDICATORS: Record<
  CriterionKey,
  { label: string; terms: string[] }
> = {
  relevanceScore: {
    label: "الوجاهة (فهم التعليمة)",
    terms: [
      "حدد", "اذكر", "استخرج", "صنف", "اختر", "أكمل", "صل", "اربط",
      "ضع علامة", "المطلوب", "التعليمه", "الاجابه المناسبه", "ما المقصود",
      "الاجابه الصحيحه", "يناسب",
    ],
  },
  toolsScore: {
    label: "الاستعمال السليم لأدوات المادة",
    terms: [
      /* مفرد وجمع — التطبيع يوحد الهمزات والتاء المربوطة */
      "وثيقه", "وثائق", "خريطه", "خرائط", "جدول", "جداول", "مقياس", "مقاييس",
      "سلم زمني", "رسم بياني", "منحنى", "منحنيات", "مصطلح", "مصطلحات",
      "عرف", "النص", "نصوص", "صوره", "صور", "شكل", "اشكال", "معطيات", "مفتاح",
      "مفاتيح", "بياني", "احصائيه", "ارقام", "تواريخ",
    ],
  },
  coherenceScore: {
    label: "الانسجام (التسلسل واللغة)",
    terms: [
      "علل", "اشرح", "فسر", "قارن", "استنتج", "ناقش", "حرر فقره",
      "اكتب فقره", "صف", "السبب", "النتيجه", "العلاقه بين", "باسلوبك",
      "استنتاج", "معللا", "مبررا",
    ],
  },
  masteryScore: {
    label: "الإتقان (الاكتمال والشكل)",
    terms: [
      "انجز", "ارسم", "املا", "انشئ", "خطه", "تعبئه", "انجاز",
      "من انتاجك", "حرر", "انجز الجدول", "اكمل الجدول", "بدقه", "بشكل",
      "منظم", "منظمًا", "خريطه ذهنيه", "ملخصا",
    ],
  },
};

const CRITERION_KEYS_BY_MATCH: Record<CriterionKey, string[]> = {
  relevanceScore: ["وجاهه", "relevance"],
  toolsScore: ["ادوات", "استعمال سليم", "tools"],
  coherenceScore: ["انسجام", "coherence"],
  masteryScore: ["اتقان", "mastery"],
};

/** استنتاج مفتاح المعيار من تسميته (كما يُخزن في ختم السلسلة) — حتمي */
export function criterionKeyFromLabel(label: string): CriterionKey | null {
  const normalized = normalizeAr(label);
  const entries = Object.entries(CRITERION_KEYS_BY_MATCH) as [CriterionKey, string[]][];
  for (const [key, needles] of entries) {
    if (needles.some((n) => normalized.includes(n))) return key;
  }
  return null;
}

/** وضعية تقويم كما يحتاجها الفحص */
export interface FocusQuestion {
  text: string;
  document?: string;
  instruction?: string;
  context?: string;
  sources?: { text: string }[];
}

export interface ReassessmentFocusCheck {
  /** مفتاح أضعف معيار (من لقطة المعالجة عبر ختم السلسلة) */
  weakestKey: CriterionKey;
  weakestLabel: string;
  /** هل وُجدت وضعية واحدة على الأقل تستهدف المعيار الأضعف؟ */
  passed: boolean;
  /** أرقام الوضعيات المطابقة (1-based) */
  matchedQuestions: number[];
  /** المؤشرات اللغوية التي تطابقت */
  matchedTerms: string[];
  issues: string[];
}

/**
 * الفحص الحتمي: تطابق مؤشرات المعيار الأضعف على نصوص الوضعيات
 * (نص + تعليمة + سند + سياق + مصادر). نجاح = وضعية واحدة مطابقة على الأقل.
 */
export function checkReassessmentFocus(
  questions: FocusQuestion[],
  weakestKey: CriterionKey,
  weakestLabel?: string,
): ReassessmentFocusCheck {
  const indicators = CRITERION_FOCUS_INDICATORS[weakestKey];
  const label = weakestLabel ?? indicators.label;
  const normalizedTerms = indicators.terms.map((t) => ({ raw: t, norm: normalizeAr(t) }));

  const matchedQuestions: number[] = [];
  const matchedTerms = new Set<string>();
  questions.forEach((q, i) => {
    /* مؤشر بنيوي حتمي: سند مرفق (وثيقة/جدول/نص مصدر) = استعمال أدوات المادة */
    const hasDocument =
      weakestKey === "toolsScore" &&
      (Boolean((q.document ?? "").trim()) || (q.sources ?? []).length > 0);
    if (hasDocument) {
      matchedQuestions.push(i + 1);
      matchedTerms.add("سند مرفق (وثيقة/نص/جدول)");
      return;
    }
    const haystack = normalizeAr(
      [
        q.text ?? "",
        q.instruction ?? "",
        q.document ?? "",
        q.context ?? "",
        ...(q.sources ?? []).map((src) => src.text ?? ""),
      ].join(" "),
    );
    for (const term of normalizedTerms) {
      if (term.norm.length > 1 && haystack.includes(term.norm)) {
        matchedQuestions.push(i + 1);
        matchedTerms.add(term.raw);
        break; /* وضعية واحدة تكفي لعدّها مطابقة */
      }
    }
  });

  const passed = matchedQuestions.length > 0;
  return {
    weakestKey,
    weakestLabel: label,
    passed,
    matchedQuestions,
    matchedTerms: [...matchedTerms],
    issues: passed
      ? []
      : [
          `تقويم التحقق لا يتضمن أي وضعية تستهدف «${label}» (فحص مؤشرات حتمي) — راجع الأسئلة أو عدّل التعليمات قبل الاعتماد`,
        ],
  };
}

/**
 * ختم نتيجة الفحص على وثيقة تقويم التحقق (بعد العقد، مثل ختم السلسلة):
 * - passed: يُرفق النتيجة فقط (الوثيقة سليمة التحقق)
 * - فشل: تُرفق النتيجة + يُحوَّل التحقق إلى needs_review برسالة صريحة
 *   (بوابة P2.1: لا تصدير دون مراجعة الأستاذ — القرار النهائي له)
 */
export function stampReassessmentFocus(
  content: Record<string, unknown>,
  check: ReassessmentFocusCheck,
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    ...content,
    reassessmentFocus: {
      weakestKey: check.weakestKey,
      weakestLabel: check.weakestLabel,
      passed: check.passed,
      matchedQuestions: check.matchedQuestions,
      matchedTerms: check.matchedTerms,
      checkedBy: "reassessment-focus-v1",
    },
  };
  if (!check.passed) {
    const prev = (content.validation ?? {}) as {
      state?: string;
      score?: number;
      issues?: string[];
      suggestions?: string[];
      bloomAudit?: unknown;
    };
    out.validation = {
      ...prev,
      state: "needs_review",
      score: Math.max(0, (prev.score ?? 100) - 15),
      issues: [...(prev.issues ?? []), ...check.issues],
      suggestions: prev.suggestions ?? [],
      checkedAt: new Date().toISOString(),
      checkedBy: "reassessment-focus",
    };
    out.needsReview = true;
    out.validationIssues = [...(prev.issues ?? []), ...check.issues];
    out.validationScore = Math.max(0, (prev.score ?? 100) - 15);
  }
  return out;
}
