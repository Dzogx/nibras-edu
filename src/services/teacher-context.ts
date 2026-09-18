import { z } from "zod";

/* ============================================================
 * Teacher Context Engine — طبقة السياق الموحدة
 *
 * تجمع تلقائيًا كل ما يعرفه النظام عن الأستاذ وسياقه
 * الحالي (المستوى، المادة، الدرس، الكفاءة، ما دُرس،
 * نتائج التقويم) بحيث لا يعيد الأستاذ إدخال أي معلومة
 * يستطيع النظام استنتاجها.
 *
 * الاستعمال:
 *   const ctx = await buildTeacherContext(userId, { level, subject });
 *   // → { level, subject, segment, lesson, competency, ... }
 * ============================================================ */

import { getRepository } from "@/lib/data";
import { SITUATIONS } from "@/data/situations";
import { getCompetencyData } from "@/data/competencies";
import { buildKitFacts } from "@/services/kit-content";

/* ═══════════════ المخطط ═══════════════ */

export const matchingStatusSchema = z.enum([
  "confirmed",
  "probable_needs_review",
  "unmatched",
]);
export type MatchingStatus = z.infer<typeof matchingStatusSchema>;

export const provenanceSchema = z.object({
  sourceTitle: z.string().default(""),
  sourceFile: z.string().default(""),
  sourceLocation: z.string().default(""),
  matchingStatus: matchingStatusSchema.default("unmatched"),
  confidence: z.number().min(0).max(1).default(0),
  generatedAt: z.string().optional(),
  generator: z.string().optional(),
  model: z.string().optional(),
});
export type Provenance = z.infer<typeof provenanceSchema>;

export const teacherContextSchema = z.object({
  /* الأستاذ */
  userId: z.string(),
  teacherName: z.string().default(""),
  school: z.string().default(""),
  wilaya: z.string().default(""),

  /* السياق الدراسي */
  level: z.string(),
  levelShort: z.string().default(""),
  subject: z.string(),
  subjectKey: z.enum(["history", "geography", "civics"]).default("history"),
  segment: z.string().default(""),
  lessonTitle: z.string().default(""),

  /* المنهاج */
  competency: z.string().default(""),
  comprehensiveCompetency: z.string().default(""),
  officialSituations: z.array(z.string()).default([]),
  isOfficialLesson: z.boolean().default(false),

  /* التقدم */
  lessonsCreated: z.number().default(0),
  resourcesCreated: z.number().default(0),
  lastCorrections: z.number().default(0),
  weakestCriterion: z.string().default(""),

  /* المحتوى المرجعي */
  memoAvailable: z.boolean().default(false),
  memoSource: z.string().default(""),
  keyConcepts: z.array(z.string()).default([]),
  verifiedDates: z.array(z.object({ year: z.string(), event: z.string() })).default([]),

  /* التتبع */
  provenance: provenanceSchema.optional(),
});
export type TeacherContext = z.infer<typeof teacherContextSchema>;

/* ═══════════════ البناء ═══════════════ */

export function levelShortFromName(level: string): string {
  if (/الأولى|الاولى|1/.test(level)) return "1AM";
  if (/الثانية|2/.test(level)) return "2AM";
  if (/الثالثة|3/.test(level)) return "3AM";
  if (/الرابعة|4/.test(level)) return "4AM";
  return "";
}

export function subjectKeyFromName(subject: string): "history" | "geography" | "civics" {
  if (/جغراف/.test(subject)) return "geography";
  if (/مدني/.test(subject)) return "civics";
  return "history";
}

function subjectKeyToId(key: string): string {
  if (key === "geography") return "sub-geo";
  if (key === "civics") return "sub-civ";
  return "sub-hist";
}

/** ابحث عن مقطع يحتوي وضعية بعنوان مطابق */
function findSegmentForSituation(
  levelShort: string,
  subjectKey: string,
  lessonTitle: string,
): { segment: string; isOfficial: boolean } {
  const bySubject = (SITUATIONS as Record<string, Record<string, Record<string, { title: string; integration?: boolean }[]>>>)[
    levelShort
  ]?.[subjectKeyToId(subjectKey)];
  if (!bySubject) return { segment: "", isOfficial: false };
  for (const [seg, sits] of Object.entries(bySubject)) {
    const match = sits.find((s) => s.title === lessonTitle && !s.integration);
    if (match) return { segment: seg, isOfficial: true };
    /* مطابقة تقريبية: عنوان الدرس ⊂ عنوان رسمي أو العكس */
    const fuzzy = sits.find(
      (s) =>
        !s.integration &&
        (s.title.includes(lessonTitle) || lessonTitle.includes(s.title)),
    );
    if (fuzzy) return { segment: seg, isOfficial: true };
  }
  return { segment: "", isOfficial: false };
}

/**
 * بناء سياق الأستاذ من كل المصادر المتاحة.
 * يستقبل الحد الأدنى (userId + level + subject) ويستنتج الباقي.
 */
export async function buildTeacherContext(
  userId: string,
  input: { level: string; subject: string; lessonTitle?: string; segment?: string },
): Promise<TeacherContext> {
  const repo = await getRepository();

  /* بيانات الملف */
  const profile = await repo.getProfile(userId).catch(() => null);
  const levelShort = levelShortFromName(input.level);
  const subjectKey = subjectKeyFromName(input.subject);

  /* ابحث عن الدرس في البرنامج الرسمي */
  const lessonTitle = input.lessonTitle ?? "";
  const found = lessonTitle
    ? findSegmentForSituation(levelShort, subjectKey, lessonTitle)
    : { segment: input.segment ?? "", isOfficial: false };

  /* الكفاءة الرسمية للمقطع */
  const comp = getCompetencyData(levelShort, input.subject, found.segment || input.segment || "");
  const comprehensive = comp?.comprehensive ?? "";
  const final = comp?.final ?? "";

  /* الوضعيات الرسمية للمقطع */
  const bySubject = (SITUATIONS as Record<string, Record<string, Record<string, { title: string; integration?: boolean }[]>>>)[
    levelShort
  ]?.[subjectKeyToId(subjectKey)];
  const segSituations = found.segment ? bySubject?.[found.segment] : undefined;
  const officialSituations = segSituations
    ? segSituations.filter((s) => !s.integration).map((s) => s.title)
    : [];

  /* المحتوى المرجعي من المذكرات */
  const facts = lessonTitle
    ? buildKitFacts(input.level, input.subject, lessonTitle, found.segment || input.segment)
    : null;

  /* إحصائيات الأستاذ */
  const lessons = await repo.listLessons(userId).catch(() => []);
  const relevantLessons = lessons.filter(
    (l) => l.meta?.level === input.level && l.meta?.subject === input.subject,
  );

  return teacherContextSchema.parse({
    userId,
    teacherName: profile?.fullName ?? "",
    school: (profile?.settings as { school?: string } | undefined)?.school ?? "",
    wilaya: (profile?.settings as { wilaya?: string } | undefined)?.wilaya ?? "",
    level: input.level,
    levelShort,
    subject: input.subject,
    subjectKey,
    segment: found.segment || input.segment || "",
    lessonTitle,
    competency: final,
    comprehensiveCompetency: comprehensive,
    officialSituations,
    isOfficialLesson: found.isOfficial,
    lessonsCreated: relevantLessons.length,
    resourcesCreated: 0,
    lastCorrections: 0,
    weakestCriterion: "",
    memoAvailable: Boolean(facts?.found),
    memoSource: facts?.sourceLabel ?? "",
    keyConcepts: facts?.concepts.slice(0, 8) ?? [],
    verifiedDates: (facts?.dates ?? []).slice(0, 5).map((d) => ({ year: d.year, event: d.event })),
    provenance: {
      sourceTitle: facts?.sourceLabel ?? "",
      matchingStatus: found.isOfficial
        ? facts?.found
          ? "confirmed"
          : "probable_needs_review"
        : lessonTitle
          ? "unmatched"
          : "confirmed",
      confidence: found.isOfficial ? (facts?.found ? 0.95 : 0.7) : 0.3,
      generatedAt: new Date().toISOString(),
    },
  });
}

/**
 * هل هذا العنوان وضعية رسمية في البرنامج (مطابقة تامة أو تقريبية)؟
 * يستعملها المسار المحلي ليقرر: مذكرة مؤرَّضة «مؤكدة» أم مجرد تقارب
 * في المقطع يحتاج مسار AI وتحذير مراجعة.
 */
export function isOfficialSituationTitle(
  level: string,
  subject: string,
  lessonTitle: string,
): boolean {
  if (!lessonTitle) return false;
  const levelShort = levelShortFromName(level);
  const subjectKey = subjectKeyFromName(subject);
  const bySubject = (SITUATIONS as Record<string, Record<string, Record<string, { title: string; integration?: boolean }[]>>>)[
    levelShort
  ]?.[subjectKeyToId(subjectKey)];
  if (!bySubject) return false;
  for (const sits of Object.values(bySubject)) {
    if (sits.some((s) => s.title === lessonTitle && !s.integration)) return true;
    if (
      sits.some(
        (s) => !s.integration && (s.title.includes(lessonTitle) || lessonTitle.includes(s.title)),
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * حقن السياق في موجّه AI — يوفر على كل مولد بناء سياقه الخاص.
 */
export function teacherContextPromptSection(ctx: TeacherContext): string {
  const lines: string[] = [
    "\n## ═══ سياق الأستاذ (مستنتج تلقائيًا — لا تسأله عنه) ═══",
    `- المستوى: ${ctx.level}${ctx.levelShort ? ` (${ctx.levelShort})` : ""}`,
    `- المادة: ${ctx.subject}`,
  ];
  if (ctx.segment) lines.push(`- المقطع: ${ctx.segment}`);
  if (ctx.lessonTitle) lines.push(`- الدرس: «${ctx.lessonTitle}»`);
  if (ctx.competency) lines.push(`- الكفاءة الختامية للمقطع: ${ctx.competency}`);
  if (ctx.comprehensiveCompetency) lines.push(`- الكفاءة الشاملة: ${ctx.comprehensiveCompetency}`);
  if (ctx.isOfficialLesson) {
    lines.push(`- الوضعيات الرسمية للمقطع: ${ctx.officialSituations.join("، ")}`);
  } else if (ctx.lessonTitle) {
    lines.push(`- ⚠️ هذا الدرس غير موجود في البرنامج الرسمي — صُغ المحتوى بحذر ووضّح للأستاذ أنه يحتاج مراجعة`);
  }
  if (ctx.memoAvailable) {
    lines.push(`- 📚 مذكرة مرجعية مطابقة متاحة: ${ctx.memoSource}`);
    if (ctx.keyConcepts.length > 0) lines.push(`- المفاهيم الأساسية: ${ctx.keyConcepts.join("، ")}`);
    if (ctx.verifiedDates.length > 0) {
      lines.push(`- تواريخ موثقة: ${ctx.verifiedDates.map((d) => `${d.year} (${d.event.slice(0, 40)})`).join("، ")}`);
    }
  }
  return lines.join("\n") + "\n";
}

/**
 * اختصار: سياق + مواصفة جاهزان للحقن في أي موجّه.
 * لا يفشل في بيئة الاختبار (try-catch داخلي).
 */
export async function withPedagogicalContext(input: {
  level: string;
  subject: string;
  lessonTitle: string;
  segment?: string;
}): Promise<{ ctxText: string }> {
  try {
    const ctx = await buildTeacherContext("system", input);
    return { ctxText: teacherContextPromptSection(ctx) };
  } catch {
    return { ctxText: "" };
  }
}
