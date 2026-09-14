import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  buildSegmentChainPlan,
  generateSegmentChain,
  listSegmentOptions,
} from "./segment-chain";

/* ============================================================
 * سلسلة المقطع — الخطة من البرنامج الرسمي + التنفيذ الكامل
 * (المزود التجريبي المحلي — بلا مفاتيح ذكاء اصطناعي)
 * ============================================================ */

const lessons: Record<string, unknown>[] = [];
const resources: Record<string, unknown>[] = [];

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    createLesson: async (_u: string, data: Record<string, unknown>) => {
      const lesson = { id: `lesson-${lessons.length + 1}`, ...data };
      lessons.push(lesson);
      return lesson;
    },
    updateLesson: async (_u: string, id: string, patch: Record<string, unknown>) => {
      const l = lessons.find((x) => (x as { id: string }).id === id) as Record<string, unknown> | undefined;
      if (l) Object.assign(l, patch);
      return l ?? null;
    },
    getLesson: async (_u: string, id: string) =>
      lessons.find((x) => (x as { id: string }).id === id) ?? null,
    listLessons: async () => lessons,
    listResources: async (_u: string, opts?: { lessonId?: string }) =>
      resources.filter(
        (r) => !opts?.lessonId || (r as { lessonId: string | null }).lessonId === opts.lessonId,
      ),
    createResource: async (_u: string, data: Record<string, unknown>) => {
      const resource = { id: `res-${resources.length + 1}`, ...data };
      resources.push(resource);
      return resource;
    },
    addLessonDocument: async () => undefined,
    listBankTexts: async () => [],
    logGeneration: async () => undefined,
  }),
}));

beforeEach(() => {
  lessons.length = 0;
  resources.length = 0;
});

describe("خطة سلسلة المقطع — من البرنامج الرسمي حصرًا", () => {
  it("مقطع الوثائق التاريخية 1AM تاريخ: الوضعيات الثلاث + الإدماج + الاختبار", () => {
    const plan = buildSegmentChainPlan({
      levelId: "1AM",
      subjectKey: "sub-hist",
      unit: "الوثائق التاريخية",
    });
    expect(plan).not.toBeNull();
    expect(plan!.segment).toBe("الوثائق التاريخية");
    const titles = plan!.steps.map((s) => s.title);
    expect(titles).toContain("دراسة الآثار");
    expect(titles).toContain("كرونولوجيا عصور ما قبل التاريخ");
    expect(titles).toContain("الآثار عنوان الفترة التي عاشها الإنسان القديم");
    expect(titles.some((t) => t.startsWith("إدماج كلي"))).toBe(true);
    expect(titles.some((t) => t.startsWith("اختبار نهاية المقطع"))).toBe(true);
    /* خمس خطوات: 4 دروس + اختبار */
    expect(plan!.steps).toHaveLength(5);
    /* التناوب المعرفي عبر الوضعيات */
    expect(plan!.steps[0]!.situationKind).toBe("cognitive");
    expect(plan!.steps[1]!.situationKind).toBe("methodological");
    expect(plan!.steps[2]!.situationKind).toBe("affective");
  });

  it("بلا اختبار عند الاستبعاد", () => {
    const plan = buildSegmentChainPlan({
      levelId: "1AM",
      subjectKey: "sub-hist",
      unit: "الوثائق التاريخية",
      includeExam: false,
    });
    expect(plan!.steps).toHaveLength(4);
    expect(plan!.steps.every((s) => s.kind === "lesson")).toBe(true);
  });

  it("مقطع غير موجود → null", () => {
    expect(
      buildSegmentChainPlan({ levelId: "1AM", subjectKey: "sub-hist", unit: "مقطع مخترع" }),
    ).toBeNull();
  });

  it("قائمة الخيارات تعرض المقاطع الثلاثة بوضعياتها", () => {
    const options = listSegmentOptions("1AM", "sub-hist");
    expect(options).toHaveLength(3);
    expect(options[0]!.situations.some((s) => s.integration)).toBe(true);
  });
});

describe("تنفيذ سلسلة المقطع — محرك العرض المحلي", () => {
  it("ينشئ درسًا لكل وضعية + الإدماج + اختبار المقطع، بمراحل تقدم صحيحة", async () => {
    const events: { title: string; status: string }[] = [];
    const result = await generateSegmentChain(
      "test-user",
      { levelId: "1AM", subjectKey: "sub-hist", unit: "الوثائق التاريخية", depth: "memos" },
      async (step, status) => {
        events.push({ title: step.title, status });
      },
    );

    /* 4 دروس: الوضعيات الثلاث + الإدماج الكلي */
    expect(result.lessonIds).toHaveLength(4);
    expect(lessons).toHaveLength(4);
    /* كل درس بوضعيته الرسمية — لا اختراع */
    const sequences = lessons.map((l) => (l as { meta: { sequence: string } }).meta.sequence);
    expect(sequences).toContain("دراسة الآثار");
    expect(sequences).toContain("كرونولوجيا عصور ما قبل التاريخ");
    expect(sequences.some((s) => s.startsWith("إدماج كلي"))).toBe(true);
    /* كل درس له مذكرة (lesson_plan) */
    const plans = resources.filter((r) => (r as { type: string }).type === "lesson_plan");
    expect(plans).toHaveLength(4);
    /* اختبار المقطع فوق درس الإدماج */
    const exams = resources.filter(
      (r) => (r as { type: string }).type === "assessment" && (r as { kind: string | null }).kind === "exam",
    );
    expect(exams).toHaveLength(1);
    expect(result.examResourceId).toBeTruthy();
    /* أحداث التقدم: running ثم done لكل خطوة ناجحة */
    const runningCount = events.filter((e) => e.status === "running").length;
    const doneCount = events.filter((e) => e.status === "done").length;
    expect(runningCount).toBe(5);
    expect(doneCount).toBe(5);
    /* معرفات الطباعة = الدروس معًا */
    expect(result.printIds.split(",")).toHaveLength(4);
  }, 120_000);
});
