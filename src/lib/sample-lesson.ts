import { randomUUID } from "crypto";
import { getRepository } from "@/lib/data";
import {
  lessonPlanDemo,
  mindMapDemo,
  assessmentDemo,
  objectivesDemo,
} from "@/lib/ai/demo-engine";
import { defaultColumns, type GradebookContent } from "@/schemas/gradebook";
import type { LessonMeta, ObjectivesSet, Competency } from "@/schemas/lesson";

/* ============================================================
 * البيانات التجريبية — تُزرع لكل مستخدم جديد عند التسجيل:
 * درس نموذجي كامل + دفتر تنقيط تجريبي بنقاط جاهزة للجولة
 * تُوسم بـ«تجريبي» ويُحذف الكل بزر واحد من صفحة الدفتر.
 * ============================================================ */

const SAMPLE_META: LessonMeta = {
  country: "الجزائر",
  situationOrigin: "memo",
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

/* تلاميذ تجريبيون بنقاط واقعية (معايير + فرض) */
const DEMO_STUDENTS: { name: string; discipline: number; tools: number; participation: number; homework: number; devoir: number; note?: string }[] = [
  { name: "بن عيسى محمد", discipline: 4, tools: 4, participation: 5, homework: 4, devoir: 16, note: "متفوق — يمكن إشراكه في دعم الأقران" },
  { name: "قاسمي أمينة", discipline: 5, tools: 4, participation: 5, homework: 5, devoir: 18 },
  { name: "بلحاج سمير", discipline: 3, tools: 3, participation: 3, homework: 2, devoir: 9, note: "يحتاج متابعة في الواجبات" },
  { name: "مرابط ياسين", discipline: 4, tools: 5, participation: 4, homework: 4, devoir: 14 },
  { name: "زروقي فاطمة", discipline: 5, tools: 4, participation: 4, homework: 5, devoir: 17 },
  { name: "شريفي عمر", discipline: 2, tools: 3, participation: 3, homework: 2, devoir: 7, note: "خطة دعم فورية" },
  { name: "بوقرة حذيفة", discipline: 4, tools: 4, participation: 3, homework: 4, devoir: 12 },
  { name: "خويلدات إناس", discipline: 3, tools: 4, participation: 5, homework: 3, devoir: 13 },
];

export async function seedSampleData(userId: string): Promise<boolean> {
  try {
    const repo = await getRepository();
    const objectives: ObjectivesSet = objectivesDemo(SAMPLE_META);

    /* ═══ الدرس النموذجي ═══ */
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
      tags: ["تجريبي", "نموذج"],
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
      tags: ["تجريبي", "نموذج"],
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
      tags: ["تجريبي", "نموذج"],
    });

    /* ═══ دفتر التنقيط التجريبي ═══ */
    const columns = defaultColumns();
    const colByKind = new Map(columns.map((c) => [c.kind, c.id]));

    const students = DEMO_STUDENTS.map((st, i) => ({
      id: `demo-st-${i}`,
      name: st.name,
      marks: {
        [colByKind.get("discipline")!]: st.discipline,
        [colByKind.get("tools")!]: st.tools,
        [colByKind.get("participation")!]: st.participation,
        [colByKind.get("homework")!]: st.homework,
        [colByKind.get("devoir")!]: st.devoir,
      } as Record<string, number>,
      note: st.note,
    }));

    const months: GradebookContent["months"] = {
      "2026-10": {
        entries: Object.fromEntries(
          DEMO_STUDENTS.map((st, i) => [
            `demo-st-${i}`,
            {
              discipline: st.discipline,
              tools: st.tools,
              participation: st.participation,
              homework: st.homework,
            },
          ]),
        ),
        updatedAt: new Date().toISOString(),
      },
    };

    await repo.createGradebook(userId, {
      className: "4/1 (تجريبي)",
      level: "4AM",
      semester: 1,
      content: { columns, students, months, reminders: [], attendance: {}, seating: { rows: 4, cols: 5, seats: {} } },
    });

    return true;
  } catch {
    /* البيانات التجريبية ترف — لا تُفشل التسجيل أبدًا */
    return false;
  }
}

/** القديم — للتوافق */
export const seedSampleLesson = seedSampleData;
