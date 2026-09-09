/**
 * ═════════════════════════════════════════════════════════
 * الاحتياطي التربوي — «صندوق الأمان» لانقطاع الأنترنت والذكاء الاصطناعي
 * توليد دفعي محلي 100٪: مذكرات كاملة (بوضعيات مرجعية حقيقية
 * وإدماج جزئي مضمّن) + بطاقات التعلم النشط، لكل مقاطع السنة،
 * بدون أي استدعاء خارجي — ثم تصديرها ZIP للعمل دون اتصال.
 * ═════════════════════════════════════════════════════════
 */
import { randomUUID } from "crypto";
import { getRepository } from "@/lib/data";
import { SITUATIONS, type Situation } from "@/data/situations";
import {
  objectivesDemo,
  competencyDemo,
  lessonPlanDemo,
  activeCardDemo,
  pickStrategy,
  DEMO_NOTE,
} from "@/lib/ai/demo-engine";
import { validateLessonPlan } from "@/lib/validation/pedagogical";
import {
  lessonPlanContentSchema,
  type LessonMeta,
  type ObjectivesSet,
  type Competency,
} from "@/schemas/lesson";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { logger } from "@/lib/logger";

export const RESERVE_TAG = "احتياطي";

export const RESERVE_LEVELS = [
  { id: "1AM", name: "السنة الأولى متوسط" },
  { id: "2AM", name: "السنة الثانية متوسط" },
  { id: "3AM", name: "السنة الثالثة متوسط" },
  { id: "4AM", name: "السنة الرابعة متوسط" },
] as const;

export const RESERVE_SUBJECTS = [
  { id: "sub-hist", name: "التاريخ" },
  { id: "sub-geo", name: "الجغرافيا" },
  { id: "sub-civ", name: "التربية المدنية" },
] as const;

export interface ReserveItem {
  /** المقطع */
  segment: string;
  /** عنوان الوضعية */
  title: string;
  situationType: "learning" | "integration";
  situationKind: "cognitive" | "methodological" | "affective" | "integration";
  /** ترتيب الوضعية داخل المقطع (1-4) */
  index: number;
}

export interface ReserveBatchInput {
  level: string;
  subjectKey: string;
  /** أسماء مقاطع محددة — undefined = كل المقاطع */
  segments?: string[];
  /** توليد بطاقات التعلم النشط (افتراضي: نعم) */
  includeCards?: boolean;
  durationMin?: number;
  learnerCount?: number;
}

export interface ReserveCreated {
  lessonId: string;
  title: string;
  segment: string;
  situationType: "learning" | "integration";
  created: string[];
}

export interface ReserveBatchResult {
  created: ReserveCreated[];
  skipped: { title: string; segment: string }[];
  failed: { title: string; reason: string }[];
}

/* ============================================================
 * بناء خطة الاحتياطي — من الوضعيات الرسمية للبرنامج السنوي
 * ============================================================ */

export function levelName(levelId: string): string | null {
  return RESERVE_LEVELS.find((l) => l.id === levelId)?.name ?? null;
}

export function subjectName(subjectKey: string): string | null {
  return RESERVE_SUBJECTS.find((s) => s.id === subjectKey)?.name ?? null;
}

/** الوضعيات التعليمية + الإدماج الكلي لمستوى/مادة (كل المقاطع أو مقاطع مختارة) */
export function buildReservePlan(
  level: string,
  subjectKey: string,
  segments?: string[],
): ReserveItem[] {
  const bySubject = SITUATIONS[level];
  if (!bySubject) return [];
  const bySegment = bySubject[subjectKey];
  if (!bySegment) return [];

  const items: ReserveItem[] = [];
  for (const [segment, situations] of Object.entries(bySegment)) {
    if (segments && segments.length > 0 && !segments.includes(segment)) continue;
    items.push(...situationsToItems(segment, situations));
  }
  return items;
}

function situationsToItems(segment: string, situations: Situation[]): ReserveItem[] {
  // الوضعيات التعليمية: معرفية ← منهجية ← قيمية، ثم الإدماج الكلي
  const learning = situations.filter((s) => !s.integration);
  const kinds: ReserveItem["situationKind"][] = ["cognitive", "methodological", "affective"];
  const items: ReserveItem[] = learning.map((s, i) => ({
    segment,
    title: s.title,
    situationType: "learning" as const,
    situationKind: kinds[Math.min(i, kinds.length - 1)]!,
    index: i + 1,
  }));
  const integration = situations.find((s) => s.integration);
  if (integration) {
    items.push({
      segment,
      title: integration.title,
      situationType: "integration",
      situationKind: "integration",
      index: items.length + 1,
    });
  }
  return items;
}

/* ============================================================
 * توليد دفعة الاحتياطي — محلي بالكامل
 * ============================================================ */

function buildMeta(
  item: ReserveItem,
  level: string,
  subject: string,
  durationMin: number,
  learnerCount: number,
): LessonMeta {
  return {
    country: "الجزائر",
    systemId: "sys-dz",
    cycle: "التعليم المتوسط",
    level,
    subject,
    unit: item.segment,
    sequence: item.title,
    domain: item.segment,
    title: item.title,
    durationMin,
    learnerCount,
    situationType: item.situationType,
    situationKind: item.situationKind,
  };
}

/**
 * التوليد الدفعي — كل وضعيات المقاطع المطلوبة، مذكرة + بطاقة نشط لكل واحدة.
 * لا يستدعي أي مزود ذكاء اصطناعي: المحرك المحلي + الوضعيات المرجعية فقط.
 * آمن للتكرار: الوضعيات المجهزة سابقًا (بنفس الوسم) تُتخطى.
 */
export async function generateReserveBatch(
  userId: string,
  input: ReserveBatchInput,
): Promise<ReserveBatchResult> {
  const level = levelName(input.level);
  const subject = subjectName(input.subjectKey);
  if (!level || !subject) {
    throw new Error("مستوى أو مادة غير معروفة.");
  }
  const items = buildReservePlan(input.level, input.subjectKey, input.segments);
  if (items.length === 0) {
    throw new Error("لا توجد وضعيات لهذا الاختيار.");
  }

  const repo = await getRepository();

  /* الوضعيات المجهزة سابقًا — نتجنب التكرار */
  const existing = await repo.listLessons(userId);
  const done = new Set(
    existing
      .filter(
        (l) =>
          l.tags?.includes(RESERVE_TAG) &&
          l.meta?.level === level &&
          l.meta?.subject === subject,
      )
      .map((l) => `${l.meta?.unit ?? ""}::${l.title}`),
  );

  const durationMin = input.durationMin ?? 55;
  const learnerCount = input.learnerCount ?? 32;
  const includeCards = input.includeCards !== false;

  const result: ReserveBatchResult = { created: [], skipped: [], failed: [] };

  for (const item of items) {
    const key = `${item.segment}::${item.title}`;
    if (done.has(key)) {
      result.skipped.push({ title: item.title, segment: item.segment });
      continue;
    }

    try {
      const meta = buildMeta(item, level, subject, durationMin, learnerCount);
      const strategy = pickStrategy({
        subject,
        level,
        title: item.title,
        sequence: item.title,
        unit: item.segment,
        situationType: item.situationType,
        situationKind: item.situationKind,
      });
      const objectives: ObjectivesSet = objectivesDemo(meta);
      const competency: Competency = competencyDemo(meta);

      /* المذكرة (مع الوضعية الانطلاقية + التعليمات + الإدماج الجزئي المضمّن) */
      const plan = lessonPlanDemo({ meta, objectives, competency, strategy });
      plan.pedagogicalScore = validateLessonPlan(plan);
      const checkedPlan = lessonPlanContentSchema.parse({
        ...plan,
        approval: { status: "draft" },
      });

      /* إنشاء الدرس */
      const lesson = await repo.createLesson(userId, {
        title: item.title,
        meta,
        objectives,
        strategy,
        status: "generating",
      });
      await repo.updateLesson(userId, lesson.id, { tags: [RESERVE_TAG] });

      const createdTypes: string[] = [];

      await repo.createResource(userId, {
        id: randomUUID(),
        lessonId: lesson.id,
        userId,
        type: "lesson_plan",
        kind: null,
        title: `مذكرة: ${item.title}`,
        content: checkedPlan,
        isFavorite: false,
        tags: [RESERVE_TAG],
      });
      createdTypes.push("lesson_plan");

      /* بطاقة التعلم النشط */
      if (includeCards) {
        const card = activeCardDemo({
          meta,
          strategy,
          objective:
            objectives.skill[0]?.text ?? objectives.cognitive[0]?.text ?? "",
        });
        const checkedCard = activeCardContentSchema.parse(card);
        await repo.createResource(userId, {
          id: randomUUID(),
          lessonId: lesson.id,
          userId,
          type: "active_card",
          kind: null,
          title: `بطاقة تعلم نشط: ${item.title}`,
          content: checkedCard,
          isFavorite: false,
          tags: [RESERVE_TAG],
        });
        createdTypes.push("active_card");
      }

      await repo.updateLesson(userId, lesson.id, { status: "complete" });
      result.created.push({
        lessonId: lesson.id,
        title: item.title,
        segment: item.segment,
        situationType: item.situationType,
        created: createdTypes,
      });
      done.add(key);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "خطأ غير متوقع";
      logger.error("reserve generation failed", { title: item.title, reason });
      result.failed.push({ title: item.title, reason });
    }
  }

  return result;
}

/* ============================================================
 * حالة الاحتياطي — ما جهّزه الأستاذ وما ينقصه
 * ============================================================ */

export interface ReserveSegmentStatus {
  segment: string;
  total: number;
  covered: number;
  lessons: { id: string; title: string; integration: boolean }[];
}

export interface ReserveStatus {
  level: string;
  subjectKey: string;
  segments: ReserveSegmentStatus[];
  totalSituations: number;
  totalCovered: number;
}

export async function getReserveStatus(
  userId: string,
  level: string,
  subjectKey: string,
): Promise<ReserveStatus> {
  const levelNm = levelName(level);
  const subjectNm = subjectName(subjectKey);
  if (!levelNm || !subjectNm) {
    throw new Error("مستوى أو مادة غير معروفة.");
  }

  const repo = await getRepository();
  const existing = (await repo.listLessons(userId)).filter(
    (l) =>
      l.tags?.includes(RESERVE_TAG) &&
      l.meta?.level === levelNm &&
      l.meta?.subject === subjectNm,
  );

  const bySubject = SITUATIONS[level]?.[subjectKey] ?? {};
  const segments: ReserveSegmentStatus[] = Object.entries(bySubject).map(
    ([segment, situations]) => {
      const segLessons = existing.filter((l) => l.meta?.unit === segment);
      return {
        segment,
        total: situations.length,
        covered: segLessons.length,
        lessons: segLessons
          .sort((a, b) => a.title.localeCompare(b.title, "ar"))
          .map((l) => ({ id: l.id, title: l.title, integration: l.title.includes("إدماج") })),
      };
    },
  );

  return {
    level,
    subjectKey,
    segments,
    totalSituations: segments.reduce((a, s) => a + s.total, 0),
    totalCovered: segments.reduce((a, s) => a + s.covered, 0),
  };
}

/** دروس الاحتياطي لفلتر معين — أساس تصدير ZIP */
export async function listReserveLessons(
  userId: string,
  filter?: { level?: string; subjectKey?: string; segments?: string[] },
) {
  const repo = await getRepository();
  let lessons = (await repo.listLessons(userId)).filter((l) =>
    l.tags?.includes(RESERVE_TAG),
  );
  if (filter?.level) {
    const levelNm = levelName(filter.level);
    if (levelNm) lessons = lessons.filter((l) => l.meta?.level === levelNm);
  }
  if (filter?.subjectKey) {
    const subjectNm = subjectName(filter.subjectKey);
    if (subjectNm) lessons = lessons.filter((l) => l.meta?.subject === subjectNm);
  }
  if (filter?.segments?.length) {
    lessons = lessons.filter((l) => filter.segments!.includes(l.meta?.unit ?? ""));
  }
  return lessons;
}

/** ملاحظة الجودة المرفقة مع كل وثائق الاحتياطي */
export const RESERVE_NOTE = DEMO_NOTE;
