/**
 * ═══════════════════════════════════════════════════════════
 * تسميات الاستراتيجيات وأنواع الوضعيات — وحدة خفيفة للعميل
 *
 * لماذا وجودها؟ كانت خطوات المعالج (مكونات عميلة) تستورد من
 * strategies.ts الثقيلة (75KB: ملفات الترشيح والبروفيلات) فتُشحن
 * كاملة إلى المتصفح. هنا نفصل التسميات الصغيرة عن القاعدة الثقيلة:
 *  • خطوات المعالج تستورد هذه الوحدة فقط
 *  • الخادم (الموجّهات والمحرك المحلي) يواصل استعمال strategies.ts
 *  • strategyDisplayName توحّد العرض: المعرفات القديمة (الدروس
 *    المحفوظة سابقًا) والمعرفات الجديدة (بنك الـ34) معًا
 * ═══════════════════════════════════════════════════════════
 */

import { STRATEGIES_BANK } from "./strategies-bank";
import { SITUATIONS } from "./situations";

export type SituationKind = "cognitive" | "methodological" | "affective" | "integration";

export const situationKindShortLabels: Record<SituationKind, string> = {
  cognitive: "وضعية معرفية",
  methodological: "وضعية منهجية",
  affective: "وضعية قيمية سلوكية",
  integration: "وضعية إدماج كلي ★",
};

/* التسميات القديمة (14) — تبقى لدروس محفوظة سابقًا ولتوافق الموجّهات */
export const legacyStrategyLabels: Record<string, string> = {
  cooperative_learning: "التعلم التعاوني",
  problem_solving: "حل المشكلات (الوضعية-المشكلة)",
  brainstorming: "العصف الذهني",
  think_pair_share: "فكّر–زاوج–شارك (Think-Pair-Share)",
  jigsaw: "جيكسو (مجموعات الخبراء)",
  case_study: "دراسة الحالة",
  role_play: "لعب الأدوار (المحاكاة)",
  project_based: "بيداغوجيا المشروع",
  inquiry_based: "التعلم بالاستقصاء",
  learning_stations: "المحطات التعليمية",
  flipped_classroom: "الصف المقلوب (Flipped Classroom)",
  storytelling: "السرد القصصي",
  debate: "المناظرة المنظمة",
  document_analysis: "تحليل الوثائق والسندات",
  ai_choice: "اقترح المحرك أفضل استراتيجية",
};

/* خرائط التكافؤ: معرف قديم ← معرف في بنك الـ34 (لعرض الدروس القديمة) */
export const LEGACY_TO_BANK: Record<string, string> = {
  project_based: "mini_project",
  inquiry_based: "case_study",
  learning_stations: "stations",
  debate: "fishbowl",
};

const bankNames = new Map<string, string>(STRATEGIES_BANK.map((s) => [s.id, s.name]));

/** الاسم المعروض لأي معرف استراتيجية — قديم كان أو من بنك الـ34 */
export function strategyDisplayName(id: string | undefined | null): string {
  if (!id) return "";
  if (id === "ai_choice") return legacyStrategyLabels.ai_choice!;
  return legacyStrategyLabels[id] ?? bankNames.get(id) ?? id;
}

/** التعريف المعروض لأي معرف استراتيجية (بنك الـ34 أولًا) */
export function strategyDisplayDescription(id: string | undefined | null): string {
  if (!id || id === "ai_choice") return "دع المحرك يختار الاستراتيجية الأنسب لنوع الوضعية والمادة والمستوى.";
  const bank = STRATEGIES_BANK.find((s) => s.id === id || s.id === LEGACY_TO_BANK[id]);
  return bank?.definition ?? "";
}

/** نوع الوضعية من ترتيبها في المقطع (دالة خفيفة كانت في recommend الثقيل) */
export function situationKindFromIndex(index: number, integration: boolean): SituationKind {
  if (integration) return "integration";
  if (index === 1) return "methodological";
  if (index === 2) return "affective";
  return "cognitive";
}

/* ─── استنتاج نوع الوضعية من بيانات الدرس (خفيف — للعميل والخادم) ─── */

export function levelShortFromName(level: string | undefined | null): string {
  if (!level) return "";
  if (/الأولى|الاولى|1/.test(level) && /متوسط/.test(level)) return "1AM";
  if (/الثانية|2/.test(level) && /متوسط/.test(level)) return "2AM";
  if (/الثالثة|3/.test(level) && /متوسط/.test(level)) return "3AM";
  if (/الرابعة|4/.test(level) && /متوسط/.test(level)) return "4AM";
  return "";
}

export function subjectShortFromName(subject: string | undefined | null): string {
  if (!subject) return "";
  if (/تاريخ/.test(subject)) return "sub-hist";
  if (/جغراف/.test(subject)) return "sub-geo";
  if (/مدني/.test(subject)) return "sub-civ";
  return "";
}

/**
 * استنتاج نوع الوضعية من بيانات الدرس:
 * 1. إن كان محددًا صراحة في المدخلات نستعمله
 * 2. وإلا نبحث في الوضعيات الرسمية (ترتيب الوضعية داخل المقطع)
 * 3. وإلا: إدماج إن كانت وضعية إدماج، أو معرفية افتراضيًا
 */
export function inferSituationKind(meta: {
  situationKind?: SituationKind;
  situationType?: "learning" | "integration";
  level?: string;
  subject?: string;
  unit?: string;
  sequence?: string;
  title?: string;
}): SituationKind {
  if (meta.situationKind) return meta.situationKind;
  if (meta.situationType === "integration") return "integration";

  const levelShort = levelShortFromName(meta.level);
  const subjectShort = subjectShortFromName(meta.subject);
  const title = (meta.sequence || meta.title || "").trim();

  if (levelShort && subjectShort && meta.unit && title) {
    const bySubject = SITUATIONS[levelShort];
    const bySegment = bySubject?.[subjectShort];
    if (bySegment) {
      for (const situations of Object.values(bySegment)) {
        const idx = situations.findIndex((s) => s.title === title);
        if (idx >= 0) {
          const integration = situations[idx]?.integration === true;
          const order = situations.slice(0, idx).filter((s) => !s.integration).length;
          return situationKindFromIndex(order, integration);
        }
      }
    }
  }
  return "cognitive";
}
