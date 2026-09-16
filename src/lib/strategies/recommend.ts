/**
 * ═══════════════════════════════════════════════════════════
 * محرك اقتراح استراتيجيات التعلم النشط
 * يرشّح الاستراتيجية الأنسب لكل وضعية تعليمية وفقًا لـ:
 * المادة + نوع الوضعية (معرفية/منهجية/قيمية/إدماج) + عنوان
 * الوضعية (كلمات مفتاحية) + المستوى الدراسي.
 * ═══════════════════════════════════════════════════════════
 */

import {
  STRATEGY_PROFILES,
  strategyProfileFor,
  subjectKeyFor,
  type SituationKind,
  type SubjectKey,
  type StrategyProfile,
  type TeachingStrategy,
} from "@/data/strategies";
import { SITUATIONS } from "@/data/situations";
import type { StrategyProfileContent } from "@/schemas/lesson";
import { STRATEGIES_BANK } from "@/data/strategies-bank";

/* ─── تحويل أسماء المستويات والمواد ─── */

export function levelShortFromName(level: string | undefined | null): string {
  if (!level) return "";
  if (/الأولى|الاولى|الأولى|1/.test(level) && /متوسط/.test(level)) return "1AM";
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

/* ─── تحديد نوع الوضعية ─── */

/** من ترتيب الوضعية داخل المقطع: 1=معرفية، 2=منهجية، 3=قيمية */
export function situationKindFromIndex(index: number, integration: boolean): SituationKind {
  if (integration) return "integration";
  if (index === 1) return "methodological";
  if (index === 2) return "affective";
  return "cognitive";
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

/* ─── محرك الترشيح ─── */

export interface StrategyRecommendation {
  strategy: TeachingStrategy;
  score: number; // 0..100
  rank: number;
  rationale: string;
  profile: StrategyProfile;
}

/** تعديلات حسب المستوى: ما يلائم صغار المتوسط يختلف عن كبارهم */
const LEVEL_ADJUSTMENTS: Record<string, Partial<Record<TeachingStrategy, number>>> = {
  "1AM": { storytelling: 9, role_play: 5, think_pair_share: 4, learning_stations: 3, debate: -7, flipped_classroom: -9, project_based: -3 },
  "2AM": { storytelling: 5, role_play: 3, think_pair_share: 2, debate: -3, flipped_classroom: -5 },
  "3AM": { debate: 3, inquiry_based: 3, project_based: 2, jigsaw: 2 },
  "4AM": { debate: 6, project_based: 5, inquiry_based: 4, storytelling: -4, role_play: -3, flipped_classroom: 2 },
};

/** نقرات إضافية لوضعية الإدماج الكلي */
const INTEGRATION_NUDGES: Partial<Record<TeachingStrategy, number>> = {
  problem_solving: 5,
  cooperative_learning: 4,
  project_based: 4,
  role_play: -3,
  brainstorming: -3,
};

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** كلمات الوضعية المطابقة للاستراتيجية */
function matchedKeywords(profile: StrategyProfile, title: string): string[] {
  if (!profile.keywords.length || !title) return [];
  return profile.keywords.filter((k) => title.includes(k));
}

export function recommendStrategies(input: {
  subject: string;
  kind: SituationKind;
  title?: string;
  level?: string;
  count?: number;
}): StrategyRecommendation[] {
  const subjectKey: SubjectKey = subjectKeyFor(input.subject);
  const title = (input.title ?? "").trim();
  const levelShort = levelShortFromName(input.level);
  const count = clamp(input.count ?? 3, 1, 5);

  const scored = Object.values(STRATEGY_PROFILES).map((profile) => {
    const subjFit = profile.subjectFit[subjectKey];
    const kindFit = profile.kindFit[input.kind];

    // قاعدة الملاءمة: المادة + نوع الوضعية
    let score = 18 + subjFit * 8 + kindFit * 8;

    // الكلمات المفتاحية في عنوان الوضعية
    const hits = matchedKeywords(profile, title);
    if (hits.length > 0) score += Math.min(22, 14 + (hits.length - 1) * 4);

    // تعديل المستوى
    if (levelShort) {
      const adj = LEVEL_ADJUSTMENTS[levelShort]?.[profile.id] ?? 0;
      score += adj;
    }

    // نقرات الإدماج الكلي
    if (input.kind === "integration") {
      score += INTEGRATION_NUDGES[profile.id] ?? 0;
    }

    score = Math.round(clamp(score, 8, 99));

    return { profile, score, hits };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, count).map((entry, i) => ({
    strategy: entry.profile.id,
    score: entry.score,
    rank: i + 1,
    rationale: buildRationale(entry.profile, subjectKey, input.kind, entry.hits, levelShort),
    profile: entry.profile,
  }));
}

/** تعليل عربي طبيعي مبني من ملف الاستراتيجية والسياق */
function buildRationale(
  profile: StrategyProfile,
  subjectKey: SubjectKey,
  kind: SituationKind,
  hits: string[],
  levelShort: string,
): string {
  const parts: string[] = [];
  const subjRationale = profile.subjectRationale[subjectKey];
  if (subjRationale) parts.push(subjRationale);

  const kindRationale = profile.kindRationale[kind];
  if (kindRationale) parts.push(kindRationale);

  if (hits.length > 0) {
    parts.push(`عنوان الوضعية يوحي بها مباشرة (${hits.slice(0, 2).join("، ")})`);
  }

  const levelNote: Record<string, string> = {
    "1AM": "مناسبة كذلك لعمر متعلمي السنة الأولى المتوسط",
    "2AM": "تلائم متعلمي السنة الثانية المتوسط",
    "3AM": "مناسبة لنضج متعلمي السنة الثالثة المتوسط",
    "4AM": "تلائم نضج متعلمي السنة الرابعة المتوسط وقدرتهم على الحجاج والإنتاج",
  };
  const note = levelShort ? levelNote[levelShort] : undefined;
  if (note && (profile.kindFit[kind] >= 3 || hits.length > 0)) parts.push(note);

  return parts.join("، و") || profile.tagline;
}

/** ترشيح مباشر من بيانات الدرس (يستعمل في المعالج والواجهة) */
export function recommendStrategiesForMeta(meta: {
  subject: string;
  level?: string;
  title?: string;
  sequence?: string;
  unit?: string;
  situationKind?: SituationKind;
  situationType?: "learning" | "integration";
  count?: number;
}): StrategyRecommendation[] {
  const kind = inferSituationKind(meta);
  return recommendStrategies({
    subject: meta.subject,
    kind,
    title: meta.sequence || meta.title,
    level: meta.level,
    count: meta.count ?? 3,
  });
}

/** أفضل استراتيجية + تعليل — للاستعمال في الوضع التجريبي والاختيار التلقائي */
export function topStrategyForMeta(meta: {
  subject: string;
  level?: string;
  title?: string;
  sequence?: string;
  unit?: string;
  situationKind?: SituationKind;
  situationType?: "learning" | "integration";
}): { strategy: TeachingStrategy; rationale: string } {
  const top = recommendStrategiesForMeta(meta)[0];
  if (!top) return { strategy: "cooperative_learning", rationale: "" };
  return { strategy: top.strategy, rationale: top.rationale };
}

/** بناء قسم «ملف الاستراتيجية» لمحتوى مذكرة الدرس من قاعدة المعرفة */
export function buildStrategyProfileContent(
  strategyId: string,
  ctx?: { subject?: string; level?: string; title?: string; sequence?: string; unit?: string },
): StrategyProfileContent {
  const profile = strategyProfileFor(strategyId);
  if (!profile) {
    /* معرف من بنك الـ34 (المعالج الجديد): نبني المحتوى من حقول البنك الغنية */
    const bank = STRATEGIES_BANK.find((s) => s.id === strategyId);
    if (bank) {
      return {
        name: bank.name,
        rationale: bank.definition,
        teacherRole: bank.tips && bank.tips.length > 0 ? bank.tips : [bank.socialAdaptation],
        learnerRole: [
          bank.peerAssessment && bank.peerAssessment.length > 0
            ? bank.peerAssessment[0]!.question
            : bank.assessment,
        ],
        implementationSteps: bank.steps.map((s, i) => ({ title: `خطوة ${i + 1}`, description: s })),
        techniques: bank.tools,
        grouping: `${bank.family} — ${bank.name}`,
      };
    }
    return {
      name: strategyId,
      rationale: "",
      teacherRole: [],
      learnerRole: [],
      implementationSteps: [],
      techniques: [],
      grouping: "",
    };
  }
  const rationale = ctx?.subject
    ? recommendStrategies({
        subject: ctx.subject,
        kind: inferSituationKind({
          level: ctx.level,
          subject: ctx.subject,
          title: ctx.title,
          sequence: ctx.sequence,
          unit: ctx.unit,
        }),
        title: ctx.sequence || ctx.title,
        level: ctx.level,
        count: 5,
      }).find((r) => r.strategy === profile.id)?.rationale ?? profile.tagline
    : profile.tagline;

  return {
    name: profile.label,
    rationale,
    teacherRole: profile.teacherRole,
    learnerRole: profile.learnerRole,
    implementationSteps: profile.steps.map((s) => ({ title: s.title, description: s.description })),
    techniques: profile.techniques,
    grouping: profile.grouping,
  };
}

/** نص جاهز لحقنه في مطالبات الذكاء الاصطناعي — العقل الاستراتيجي */
export function strategyPromptText(strategyId: string): string {
  const profile = strategyProfileFor(strategyId);
  if (!profile) {
    /* بنك الـ34: نص موجّهات من حقول البنك */
    const bank = STRATEGIES_BANK.find((s) => s.id === strategyId);
    if (!bank) return "";
    return `
## الاستراتيجية المعتمدة: ${bank.name} — ${bank.definition}
العائلة: ${bank.family} | الزمن الأدنى: ${bank.minTime} دقيقة

### التكييف في الاجتماعيات الجزائرية:
- ${bank.socialAdaptation}

### خطوات التنفيذ:
${bank.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}

### الوسائل: ${bank.tools.join("، ")}
### معايير التقويم: ${bank.assessment}
`;
  }
  return `
## الاستراتيجية المعتمدة: ${profile.label} — ${profile.tagline}
التنظيم: ${profile.grouping} | الزمن الأنسب: ${profile.durationHint} | الأساس: ${profile.family}

### دور الأستاذ (يجسد في كل مرحلة):
${profile.teacherRole.map((r) => `- ${r}`).join("\n")}

### دور المتعلم (يجسد في كل مرحلة):
${profile.learnerRole.map((r) => `- ${r}`).join("\n")}

### خطوات التنفيذ:
${profile.steps.map((s, i) => `${i + 1}. ${s.title}: ${s.description}`).join("\n")}

### تقنيات مرافقة: ${profile.techniques.join("، ")}
### تجنب: ${profile.cautions.join("؛ ")}
`;
}


/** فقرة إرشادية عامة حول التعلم النشط تُلحق بالسياق البيداغوجي */
export const ACTIVE_LEARNING_GUIDANCE = `
## التعلم النشط (إلزامي)
حصة مبنية على استراتيجية تعلم نشط واحدة على الأقل، بدور محدد للأستاذ (منشّط يهيّئ السندات ويطرح المشكل ويقوّم بالمعايير) ودور فاعل للمتعلم (يقرأ السند، يستخرج، يناقش، يستنتج، ينتج). اجعل زمن كلام المتعلمين أطول من زمن كلام الأستاذ.
`;
