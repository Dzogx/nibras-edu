import { randomUUID } from "node:crypto";
import type { ResourceRecord } from "../../types";
import type { ResourceType } from "@/schemas/common";

/**
 * W12 — ثوابت اختبارات التكامل.
 *
 * `TABLES` مرآة موثقة لخريطة `repository.ts:26` (غير مُصدَّرة) —
 * تُستعمل لقراءة الصف الخام ومقارنة الأعمدة المشتقة مستقلًا،
 * بلا استيراد دالة الإسقاط نفسها (حتى يكون التوقع مستقلًا فعلًا).
 */
export const TABLES: Record<ResourceType, string> = {
  lesson_plan: "lesson_plans",
  active_card: "active_learning_cards",
  mind_map: "mind_maps",
  activities: "activities",
  assessment: "assessments",
  rubric: "rubrics",
};

export interface TypeFixture {
  type: ResourceType;
  title: string;
  /** قيمة عمود kind عند الإنشاء (assessment/lesson_plan فقط تُكتب) */
  columnKind: string | null;
  content: Record<string, unknown>;
  /** توقعات الأعمدة بعد الإنشاء — تُقارن بقيم DB الخام */
  expectedColumns: Record<string, unknown>;
}

export const FIXTURES: TypeFixture[] = [
  {
    type: "assessment",
    title: "W12 Assessment",
    columnKind: "formative",
    content: {
      kind: "formative",
      title: "تقويم و12",
      questions: [
        { type: "mcq", text: "ما العاصمة؟", options: ["الجزائر", "سطيف"], answer: "الجزائر" },
        { type: "short", text: "عرّف النظام البيئي" },
      ],
      totalPoints: 10,
      durationMin: 45,
      instructions: "تعليمات و12",
    },
    expectedColumns: {
      kind: "formative",
      questions: [
        { type: "mcq", text: "ما العاصمة؟", options: ["الجزائر", "سطيف"], answer: "الجزائر" },
        { type: "short", text: "عرّف النظام البيئي" },
      ],
      total_points: 10,
      duration: 45,
    },
  },
  {
    type: "lesson_plan",
    title: "W12 Lesson Plan",
    columnKind: null,
    content: {
      objectives: ["هدف أول", "هدف ثانٍ"],
      competency: "كفاءة و12",
      teachingMethods: { default: "شرح مباشر" },
      phases: [{ title: "تمهيد", minutes: 5 }],
      assessment: { note: "تقويم ختامي" },
      materials: ["كتاب المدرسة"],
      prerequisites: ["درس سابق"],
      summary: "ملخص و12",
      keyTerms: ["مصطلح"],
      meta_info: { provider: "w12-integration" },
    },
    expectedColumns: {
      objectives: ["هدف أول", "هدف ثانٍ"],
      competencies: "كفاءة و12",
      methodology: { default: "شرح مباشر" },
      phases: [{ title: "تمهيد", minutes: 5 }],
      assessment: { note: "تقويم ختامي" },
      metadata: {
        materials: ["كتاب المدرسة"],
        prerequisites: ["درس سابق"],
        summary: "ملخص و12",
        keyTerms: ["مصطلح"],
        meta_info: { provider: "w12-integration" },
      },
    },
  },
  {
    type: "active_card",
    title: "W12 Active Card",
    columnKind: null,
    content: {
      strategy: "تعلم تعاوني",
      objective: "هدف البطاقة",
      durationMin: 20,
      teacherInstructions: "وجّه المجموعات",
      learnerInstructions: "ناقش مع زميلك",
      steps: [{ title: "خطوة أولى" }],
      assessment: "بطاقة خروج",
    },
    expectedColumns: {
      strategy: "تعلم تعاوني",
      objective: "هدف البطاقة",
      duration: 20,
      instructions: { teacher: "وجّه المجموعات", learner: "ناقش مع زميلك" },
      activities: [{ title: "خطوة أولى" }],
      assessment: "بطاقة خروج",
    },
  },
  {
    type: "mind_map",
    title: "W12 Mind Map",
    columnKind: null,
    content: {
      root: { text: "الجذر" },
      branches: [{ text: "فرع أول" }, { text: "فرع ثانٍ" }],
      meta_info: { provider: "w12-integration" },
    },
    expectedColumns: {
      nodes: { text: "الجذر" },
      edges: [{ text: "فرع أول" }, { text: "فرع ثانٍ" }],
      metadata: { meta_info: { provider: "w12-integration" } },
    },
  },
  {
    type: "activities",
    title: "W12 Activities",
    columnKind: null,
    content: {
      items: [
        { type: "بحث", difficulty: "متوسط" },
        { type: "لعبة أدوار", difficulty: "سهل" },
      ],
    },
    expectedColumns: {
      // من العنصر الأول فقط — سلوك الإسقاط الموثّق في التشخيص
      type: "بحث",
      difficulty: "متوسط",
    },
  },
  {
    type: "rubric",
    title: "W12 Rubric",
    columnKind: null,
    content: {
      criteria: [{ name: "الوضوح", points: 5 }],
      levels: ["ممتاز", "جيد"],
    },
    expectedColumns: {
      criteria: [{ name: "الوضوح", points: 5 }],
      // مسبار تباين مقصود: عمود levels ثابت برمجيًا في الإسقاط الحالي
      // ولا يعكس content.levels — الاختبار يوثّق السلوك الفعلي كما هو
      levels: ["excellent", "very_good", "good", "needs_improvement"],
    },
  },
];

export function makeResourceInput(
  fixture: TypeFixture,
  userId: string,
  contentOverride?: Record<string, unknown>
): Omit<ResourceRecord, "createdAt" | "updatedAt" | "version"> {
  return {
    id: randomUUID(),
    lessonId: null,
    userId,
    type: fixture.type,
    kind: fixture.columnKind,
    title: fixture.title,
    content: contentOverride ?? fixture.content,
    isFavorite: false,
    tags: [],
  };
}

export const assessmentFixture: TypeFixture =
  FIXTURES.find((f) => f.type === "assessment") as TypeFixture;
