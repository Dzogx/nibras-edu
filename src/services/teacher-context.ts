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
import curriculumMap from "@/data/curriculum-map.json";
import { getExtendedSituationForMeta } from "@/data/curriculum-map-lookup";
import { SITUATIONS } from "@/data/situations";
import { getCompetencyData } from "@/data/competencies";
import { buildKitFacts } from "@/services/kit-content";

/* ═══════════════ المخطط ═══════════════ */

/* المخطط نفسه انتقل إلى طبقة المخططات النقية (schemas/provenance)
   لتبقى المخططات العميلية خالية من خدمات الخادم — يُعاد تصديره هنا
   توافقًا مع كل المستوردين الحاليين */
export {
  matchingStatusSchema,
  provenanceSchema,
  type MatchingStatus,
  type Provenance,
} from "@/schemas/provenance";
import { provenanceSchema } from "@/schemas/provenance";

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

/** levelCode ("4AM") → الاسم العربي في curriculum-map.json */
const LEVEL_NAME_BY_CODE: Record<string, string> = {
  "1AM": "السنة الأولى متوسط",
  "2AM": "السنة الثانية متوسط",
  "3AM": "السنة الثالثة متوسط",
  "4AM": "السنة الرابعة متوسط",
};

/** subjectCode ("sub-hist") → الاسم العربي في curriculum-map.json */
const SUBJECT_NAME_BY_CODE: Record<string, string> = {
  "sub-hist": "التاريخ",
  "sub-geo": "الجغرافيا",
  "sub-civ": "التربية المدنية",
};

/** مفتاح المادة من subjectKey ("history") → مرمّز النظام ("sub-hist") */
function subjectCodeFromKey(key: string): string {
  if (key === "geography") return "sub-geo";
  if (key === "civics") return "sub-civ";
  return "sub-hist";
}

/**
 * إيجاد المقطع عبر المفتاح الرباعي — exact only.
 *
 * ⚠️ لا fuzzy، لا includes()، لا similarity.
 * هذه سياسة صارمة بعد commit 3e7ee51:
 *   - تطابق exact → provenance: confirmed
 *   - لا تطابق → null → provenance: unmatched + تحذير للمراجعة
 *
 * سبب الحذف:
 *   النسخة السابقة كانت تُرجع أول تطابق ضعيف عند شبه بكلمة مشتركة،
 *   مما أدى إلى خلط بين المقطع 1 (الوثائق التاريخية) والمقطع 2
 *   (التاريخ الوطني) في بعض المسارات.
 */
export function findSegmentForSituation(input: {
  levelCode: string;
  subjectCode: string;
  lessonTitle: string;
}): {
  segment: string;
  unitNumber: number;
  situationTitle: string;
  situationNumber: number;
} | null {
  const { levelCode, subjectCode, lessonTitle } = input;
  const clean = lessonTitle.trim();
  if (!clean) return null;

  const levelName = LEVEL_NAME_BY_CODE[levelCode];
  if (!levelName) return null;
  const subjectName = SUBJECT_NAME_BY_CODE[subjectCode];
  if (!subjectName) return null;

  const year = (curriculumMap as Record<string, Record<string, { units: unknown[] }>>)[levelName];
  if (!year) return null;
  const subjectData = year[subjectName];
  if (!subjectData) return null;

  const units = (subjectData.units ?? []) as {
    unitNumber: number;
    unitTitle: string;
    situations?: { situationNumber: number; situationTitle: string }[];
  }[];

  /* exact match فقط — مقارنة === بعد trim */
  for (const unit of units) {
    for (const sit of unit.situations ?? []) {
      if (sit.situationTitle.trim() === clean) {
        return {
          segment: unit.unitTitle,
          unitNumber: unit.unitNumber,
          situationTitle: sit.situationTitle,
          situationNumber: sit.situationNumber,
        };
      }
    }
  }

  /* لا تطابق → null (لا fuzzy، لا تخمين) */
  return null;
}

/**
 * غلاف متوافق مع الاستدعاء الداخلي القديم (level + subjectKey + title)
 * → { segment, isOfficial } — يستدعي المطابقة التامة حصرًا.
 */
function findSegmentForSituationCompat(
  levelShort: string,
  subjectKey: string,
  lessonTitle: string,
): { segment: string; isOfficial: boolean } {
  const found = findSegmentForSituation({
    levelCode: levelShort,
    subjectCode: subjectCodeFromKey(subjectKey),
    lessonTitle,
  });
  if (!found) return { segment: "", isOfficial: false };
  return { segment: found.segment, isOfficial: true };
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
    ? findSegmentForSituationCompat(levelShort, subjectKey, lessonTitle)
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
    memoAvailable: Boolean(facts?.found) && found.isOfficial,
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
  /* مطابقة تامة حصرًا عبر الخريطة — لا fuzzy (سياسة 3e7ee51) */
  return (
    findSegmentForSituation({
      levelCode: levelShortFromName(level),
      subjectCode: subjectCodeFromKey(subjectKeyFromName(subject)),
      lessonTitle,
    }) !== null
  );
}

/** تعليمة منهجية بصيغتيها (نص | {text,supports,knowledge}) كسطر مقروء للموجّه */
export function instructionLine(v: unknown): string {
  if (typeof v === "string") return v.trim();
  if (!v || typeof v !== "object") return "";
  const o = v as { text?: unknown; supports?: unknown; knowledge?: unknown };
  const text = typeof o.text === "string" ? o.text.trim() : "";
  if (!text) return "";
  const extras: string[] = [];
  if (typeof o.supports === "string" && o.supports.trim()) extras.push(`السندات: ${o.supports.trim()}`);
  if (typeof o.knowledge === "string" && o.knowledge.trim()) {
    const k = o.knowledge.trim();
    extras.push(`المضامين المعرفية: ${k.length > 160 ? `${k.slice(0, 160)}…` : k}`);
  }
  return extras.length ? `${text} (${extras.join(" — ")})` : text;
}

/**
 * حقن السياق في موجّه AI — يوفر على كل مولد بناء سياقه الخاص.
 */
/**
 * مقطع Knowledge Base الموسّع — يُحقن فقط إن وُجدت الحقول الجديدة.
 * المبدأ: النموذج لا يخترع — يقرأ من الخريطة.
 */
function knowledgeBasePromptSection(ctx: TeacherContext): string {
  const ext = getExtendedSituationForMeta({
    level: ctx.level,
    subject: ctx.subject,
    unit: ctx.segment,
    title: ctx.lessonTitle,
    sequence: ctx.lessonTitle,
  });
  if (!ext) return "";

  const parts: string[] = [];

  if (ext.problemSituation) {
    parts.push(
      `## الوضعية المشكلة الأم\n${ext.problemSituation.global}`,
      `## الوضعية المشكلة الجزئية\n${ext.problemSituation.partial}`,
    );
  }

  if (ext.supports) {
    const lines: string[] = ["## السندات المتوفرة"];
    if (ext.supports.maps?.length) lines.push(`- خرائط: ${ext.supports.maps.join("، ")}`);
    if (ext.supports.texts?.length) lines.push(`- نصوص: ${ext.supports.texts.join("، ")}`);
    if (ext.supports.tables?.length) lines.push(`- جداول: ${ext.supports.tables.join("، ")}`);
    if (ext.supports.images?.length) lines.push(`- صور: ${ext.supports.images.join("، ")}`);
    if (lines.length > 1) parts.push(lines.join("\n"));
  }

  if (ext.instructions) {
    const lines: string[] = ["## التعليمات الرسمية"];
    const order: (keyof typeof ext.instructions)[] = [
      "first",
      "second",
      "third",
      "fourth",
      "fifth",
    ];
    let n = 1;
    for (const key of order) {
      /* P1-7: التعليمة قد تكون كائنًا {text,supports,knowledge} (378 تعليمة في الخريطة)؛
         كانت تُطبع «[object Object]» فيتلقى النموذج تعليمات بلا معنى */
      const line = instructionLine(ext.instructions[key]);
      if (line) lines.push(`${n++}. ${line}`);
    }
    if (lines.length > 1) parts.push(lines.join("\n"));
  }

  if (ext.product) parts.push(`## المنتوج المتوقع\n${ext.product}`);
  if (ext.partialIntegration) parts.push(`## الإدماج الجزئي\n${ext.partialIntegration}`);

  if (ext.concepts?.length) {
    parts.push(`## المفاهيم الأساسية\n${ext.concepts.map((c) => `- ${c}`).join("\n")}`);
  }
  if (ext.values?.length) {
    parts.push(`## القيم المستهدفة\n${ext.values.map((v) => `- ${v}`).join("\n")}`);
  }
  if (ext.bloomTags?.length) {
    parts.push(
      `## توزيع Bloom المتوقع\n${ext.bloomTags
        .map((tag) => `- [${tag.bloom}] ${tag.element}`)
        .join("\n")}`,
    );
  }

  return parts.join("\n\n");
}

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
  const base = lines.join("\n") + "\n";
  /* Knowledge Base — يُضاف فقط للوضعيات المُثراة (بلا كسر للقديم) */
  const kb = ctx.lessonTitle ? knowledgeBasePromptSection(ctx) : "";
  return kb ? `${base}\n${kb}\n` : base;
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
