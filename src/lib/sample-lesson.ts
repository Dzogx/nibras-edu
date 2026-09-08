import { randomUUID } from "crypto";
import { getRepository } from "@/lib/data";
import {
  lessonPlanDemo,
  mindMapDemo,
  assessmentDemo,
  objectivesDemo,
} from "@/lib/ai/demo-engine";
import type { LessonMeta, ObjectivesSet, Competency } from "@/schemas/lesson";

/* ============================================================
 * درس نموذجي يُزرع لكل مستخدم جديد عند التسجيل —
 * ليساهم جولة حقيقية في الواجهة بدل صفحة فارغة.
 * محتوى محلي بالكامل (بلا ذكاء اصطناعي وبلا تكلفة).
 * ============================================================ */

const SAMPLE_META: LessonMeta = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "الوثائق التاريخية",
  sequence: "دراسة نقدية لرسالة بولينياك",
  domain: "التعامل مع الوثائق التاريخية",
  title: "دراسة نقدية لرسالة بولينياك",
  durationMin: 55,
  learnerCount: 42,
  region: "الجزائر (العاصمة)",
};

const SAMPLE_COMPETENCY: Competency = {
  target: "التعامل مع الوثائق التاريخية ونقدها",
  finals: ["التمكن من أدوات التعامل مع الوثائق"],
  components: ["نقد الوثيقة التاريخية"],
  knowledgeResources: ["رسالة بولينياك"],
  methodologicalResources: ["خطوات نقد الوثيقة"],
};

export async function seedSampleLesson(userId: string): Promise<string | null> {
  try {
    const repo = await getRepository();
    const objectives: ObjectivesSet = objectivesDemo(SAMPLE_META);

    const lesson = await repo.createLesson(userId, {
      title: "درس نموذجي — دراسة نقدية لرسالة بولينياك",
      meta: { ...SAMPLE_META },
      status: "complete",
    });

    const plan = lessonPlanDemo({
      meta: SAMPLE_META,
      objectives,
      competency: SAMPLE_COMPETENCY,
      strategy: "cooperative_learning",
    });
    await repo.createResource(userId, {
      id: randomUUID(),
      lessonId: lesson.id,
      userId,
      type: "lesson_plan",
      kind: null,
      title: "مذكرة: دراسة نقدية لرسالة بولينياك",
      content: plan,
      isFavorite: false,
      tags: ["نموذج"],
    });

    const mindMap = mindMapDemo({ meta: SAMPLE_META, objectives });
    await repo.createResource(userId, {
      id: randomUUID(),
      lessonId: lesson.id,
      userId,
      type: "mind_map",
      kind: null,
      title: "خريطة ذهنية: رسالة بولينياك",
      content: mindMap,
      isFavorite: false,
      tags: ["نموذج"],
    });

    const formative = assessmentDemo({
      meta: SAMPLE_META,
      objectives,
      options: {
        kind: "formative",
        questionCount: 5,
        totalPoints: 10,
        difficulty: "medium",
        durationMin: 15,
        bloom: "understand",
        types: [],
      },
    });
    await repo.createResource(userId, {
      id: randomUUID(),
      lessonId: lesson.id,
      userId,
      type: "assessment",
      kind: "formative",
      title: "تقويم تكويني: رسالة بولينياك",
      content: formative,
      isFavorite: false,
      tags: ["نموذج"],
    });

    return lesson.id;
  } catch {
    /* الدرس النموذجي ترف — لا يُفشل التسجيل أبدًا */
    return null;
  }
}
