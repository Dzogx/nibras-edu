import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  buildReservePlan,
  generateReserveBatch,
  getReserveStatus,
  listReserveLessons,
  RESERVE_TAG,
  levelName,
  subjectName,
} from "./reserve";
import { SITUATIONS } from "@/data/situations";
import { lessonPlanContentSchema } from "@/schemas/lesson";
import { activeCardContentSchema } from "@/schemas/active-learning";
import { assessmentContentSchema } from "@/schemas/assessment";

/* ============================================================
 * الاحتياطي التربوي — التوليد الدفعي المحلي (صندوق الأمان)
 * ============================================================ */

/* مستودع وهمي يحاكي سلوك الحقيقي */
function makeMockRepo(
  seed: { title: string; unit: string; level?: string; subject?: string }[] = [],
) {
  const lessons: {
    id: string;
    userId: string;
    title: string;
    meta: Record<string, unknown>;
    objectives: unknown;
    strategy: string | null;
    status: string;
    isFavorite: boolean;
    tags: string[];
    createdAt: string;
  }[] = [];
  const resources: {
    id: string;
    lessonId: string | null;
    userId: string;
    type: string;
    kind: string | null;
    title: string;
    content: unknown;
    isFavorite: boolean;
    tags: string[];
    version: number;
    createdAt: string;
    updatedAt: string;
  }[] = [];
  let seq = 0;
  const nid = () => `id-${++seq}`;

  for (const s of seed) {
    lessons.push({
      id: nid(),
      userId: "u1",
      title: s.title,
      meta: {
        level: s.level ?? "السنة الرابعة متوسط",
        subject: s.subject ?? "التاريخ",
        unit: s.unit,
        title: s.title,
      },
      objectives: null,
      strategy: null,
      status: "complete",
      isFavorite: false,
      tags: [RESERVE_TAG],
      createdAt: new Date().toISOString(),
    });
  }

  return {
    lessons,
    resources,
    createLesson: async (_userId: string, data: { title: string; meta: unknown }) => {
      const lesson = {
        id: nid(),
        userId: "u1",
        title: data.title,
        meta: data.meta as Record<string, unknown>,
        objectives: null,
        strategy: null,
        status: "generating",
        isFavorite: false,
        tags: [] as string[],
        createdAt: new Date().toISOString(),
      };
      lessons.push(lesson);
      return lesson;
    },
    listLessons: async (userId: string) => lessons.filter((l) => l.userId === userId),
    updateLesson: async (_userId: string, lessonId: string, patch: Record<string, unknown>) => {
      const lesson = lessons.find((l) => l.id === lessonId);
      if (lesson) Object.assign(lesson, patch);
      return lesson ?? null;
    },
    createResource: async (_userId: string, resource: Record<string, unknown>) => {
      const record = {
        id: nid(),
        lessonId: null,
        userId: "u1",
        type: "",
        kind: null,
        title: "",
        content: null,
        isFavorite: false,
        tags: [] as string[],
        version: 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...resource,
      } as (typeof resources)[number];
      resources.push(record);
      return record;
    },
    listResources: async (
      userId: string,
      filters?: { lessonId?: string; types?: string[] },
    ) =>
      resources.filter(
        (r) =>
          r.userId === userId &&
          (!filters?.lessonId || r.lessonId === filters.lessonId) &&
          (!filters?.types || filters.types.includes(r.type)),
      ),
  };
}

const mocks = vi.hoisted(() => ({ repo: makeMockRepo() }));

vi.mock("@/lib/data", () => ({
  getRepository: async () => mocks.repo,
}));

beforeEach(() => {
  mocks.repo = makeMockRepo();
});

describe("الاحتياطي — بناء الخطة", () => {
  it("يعيد 4 وضعيات لكل مقطع (3 تعليمية + إدماج كلي في الأخير)", () => {
    const plan = buildReservePlan("4AM", "sub-hist");
    expect(plan.length).toBeGreaterThan(0);
    const segments = Object.keys(SITUATIONS["4AM"]!["sub-hist"]!);
    for (const segment of segments) {
      const items = plan.filter((i) => i.segment === segment);
      expect(items.length).toBe(4);
      expect(items[3]!.situationType).toBe("integration");
      expect(items[3]!.situationKind).toBe("integration");
      expect(items[0]!.situationKind).toBe("cognitive");
      expect(items[1]!.situationKind).toBe("methodological");
      expect(items[2]!.situationKind).toBe("affective");
    }
  });

  it("يفلتر بالمقاطع المطلوبة فقط", () => {
    const segment = Object.keys(SITUATIONS["1AM"]!["sub-geo"]!)[0]!;
    const plan = buildReservePlan("1AM", "sub-geo", [segment]);
    expect(plan.length).toBe(4);
    expect(plan.every((i) => i.segment === segment)).toBe(true);
  });

  it("يعيد قائمة فارغة لمدخلات غير معروفة", () => {
    expect(buildReservePlan("XX", "sub-hist")).toEqual([]);
    expect(buildReservePlan("1AM", "nope")).toEqual([]);
  });
});

describe("الاحتياطي — التوليد الدفعي المحلي", () => {
  it("يولّد مذكرة سليمة + بطاقة نشط لكل وضعية ويوسمها «احتياطي»", async () => {
    const segment = Object.keys(SITUATIONS["4AM"]!["sub-hist"]!)[0]!;
    const result = await generateReserveBatch("u1", {
      level: "4AM",
      subjectKey: "sub-hist",
      segments: [segment],
    });

    expect(result.created.length).toBe(4);
    expect(result.failed.length).toBe(0);

    /* المذكرة تجتاز مخطط المحتوى الكامل */
    const plans = mocks.repo.resources.filter((r) => r.type === "lesson_plan");
    expect(plans.length).toBe(4);
    for (const plan of plans) {
      const parsed = lessonPlanContentSchema.parse(plan.content);
      const memo = parsed.dailyMemo!;
      expect(memo.entrySituation.length).toBeGreaterThan(30);
      expect(memo.instructions.length).toBeGreaterThan(0);
      expect(memo.integrationSituation).toMatch(/إدماج|BEM|مكتسبات/);
    }

    /* بطاقات النشط */
    const cards = mocks.repo.resources.filter((r) => r.type === "active_card");
    expect(cards.length).toBe(4);
    for (const card of cards) {
      expect(() => activeCardContentSchema.parse(card.content)).not.toThrow();
    }

    /* كل درس مكتمل وموسم */
    for (const created of result.created) {
      const lesson = mocks.repo.lessons.find((l) => l.id === created.lessonId)!;
      expect(lesson.status).toBe("complete");
      expect(lesson.tags).toContain(RESERVE_TAG);
    }
  });

  it("آمن للتكرار: الوضعيات المجهزة سابقًا تُتخطى ولا تتكرر", async () => {
    const segment = Object.keys(SITUATIONS["1AM"]!["sub-civ"]!)[0]!;
    const first = await generateReserveBatch("u1", {
      level: "1AM",
      subjectKey: "sub-civ",
      segments: [segment],
    });
    expect(first.created.length).toBe(4);

    const second = await generateReserveBatch("u1", {
      level: "1AM",
      subjectKey: "sub-civ",
      segments: [segment],
    });
    expect(second.created.length).toBe(0);
    expect(second.skipped.length).toBe(4);
    expect(mocks.repo.lessons.length).toBe(4);
  });

  it("يولّد التقويم التحصيلي للمقطع ويرفقه بدرس الإدماج الكلي", async () => {
    const segment = Object.keys(SITUATIONS["4AM"]!["sub-hist"]!)[0]!;
    const result = await generateReserveBatch("u1", {
      level: "4AM",
      subjectKey: "sub-hist",
      segments: [segment],
    });

    const exams = mocks.repo.resources.filter(
      (r) => r.type === "assessment" && r.kind === "exam",
    );
    expect(exams.length).toBe(1);
    expect(exams[0]!.title).toContain("التقويم التحصيلي");
    expect(exams[0]!.tags).toContain(RESERVE_TAG);

    /* مرفق بدرس الإدماج الكلي */
    const integrationLesson = mocks.repo.lessons.find((l) => (l.meta as { situationType?: string } | undefined)?.situationType === "integration" || l.title.startsWith("إدماج كلي"))!;
    expect(exams[0]!.lessonId).toBe(integrationLesson.id);

    /* المحتوى سليم البنية وفق مخطط التقويم */
    expect(() => assessmentContentSchema.parse(exams[0]!.content)).not.toThrow();
    /* W2: ورقة الاحتياطي المحلية مختومة demo صراحة عند الإنشاء */
    expect((exams[0]!.content as { paperSource?: string }).paperSource).toBe("demo");

    /* مذكرة الإدماج الكلي أنشئت ضمن الدفعة */
    expect(result.created.length).toBe(4);
  });

  it("الترقية: مقطع قائم بلا تحصيلي يُلحق به التقويم دون تكرار الدروس", async () => {
    const segment = Object.keys(SITUATIONS["1AM"]!["sub-civ"]!)[0]!;
    /* مرة أولى بدون تقويم تحصيلي */
    await generateReserveBatch("u1", {
      level: "1AM",
      subjectKey: "sub-civ",
      segments: [segment],
      includeExams: false,
    });
    expect(
      mocks.repo.resources.filter((r) => r.type === "assessment").length,
    ).toBe(0);

    /* مرة ثانية مع التقويم — الدروس تتخطى والتقويم يُلحق */
    const second = await generateReserveBatch("u1", {
      level: "1AM",
      subjectKey: "sub-civ",
      segments: [segment],
      includeExams: true,
    });
    expect(second.created.length).toBe(0);
    expect(second.skipped.length).toBe(4);
    expect(second.examsAdded.length).toBe(1);
    expect(mocks.repo.lessons.length).toBe(4); // لا تكرار
    expect(
      mocks.repo.resources.filter((r) => r.type === "assessment" && r.kind === "exam").length,
    ).toBe(1);

    /* مرة ثالثة — كل شيء مجهز، لا إضافات */
    const third = await generateReserveBatch("u1", {
      level: "1AM",
      subjectKey: "sub-civ",
      segments: [segment],
      includeExams: true,
    });
    expect(third.examsAdded.length).toBe(0);
    expect(mocks.repo.resources.filter((r) => r.type === "assessment").length).toBe(1);
  });

  it("حالة الاحتياطي ترصد وجود التقويم التحصيلي لكل مقطع", async () => {
    const segments = Object.keys(SITUATIONS["3AM"]!["sub-geo"]!);
    await generateReserveBatch("u1", {
      level: "3AM",
      subjectKey: "sub-geo",
      segments: [segments[0]!],
      includeExams: true,
    });
    const status = await getReserveStatus("u1", "3AM", "sub-geo");
    expect(status.segments[0]!.hasExam).toBe(true);
    expect(status.segments[1]!.hasExam).toBe(false);
  });

  it("احترام خيار إسقاط البطاقات", async () => {
    const segment = Object.keys(SITUATIONS["2AM"]!["sub-geo"]!)[0]!;
    await generateReserveBatch("u1", {
      level: "2AM",
      subjectKey: "sub-geo",
      segments: [segment],
      includeCards: false,
    });
    expect(mocks.repo.resources.filter((r) => r.type === "active_card").length).toBe(0);
    expect(mocks.repo.resources.filter((r) => r.type === "lesson_plan").length).toBe(4);
  });
});

describe("الاحتياطي — الحالة والفهرسة", () => {
  it("يرصد التغطية لكل مقطع", async () => {
    /* نجهّز مقطعًا واحدًا فقط — بمستوى ومادة 3AM تاريخ */
    const segments = Object.keys(SITUATIONS["3AM"]!["sub-hist"]!);
    mocks.repo = makeMockRepo([
      {
        title: "إدماج كلي",
        unit: segments[0]!,
        level: "السنة الثالثة متوسط",
        subject: "التاريخ",
      },
    ]);
    const status = await getReserveStatus("u1", "3AM", "sub-hist");
    expect(status.segments.length).toBe(3);
    const first = status.segments[0]!;
    expect(first.covered).toBe(1);
    expect(first.total).toBe(4);
    expect(status.totalSituations).toBe(12);
    expect(status.totalCovered).toBe(1);
  });

  it("يفهرس دروس الاحتياطي حسب المستوى والمادة", async () => {
    mocks.repo = makeMockRepo([{ title: "الوثيقة التاريخية", unit: "الوثائق التاريخية" }]);
    const all = await listReserveLessons("u1");
    expect(all.length).toBe(1);
    const filtered = await listReserveLessons("u1", { level: "1AM" });
    expect(filtered.length).toBe(0); // البذرة بمستوى 4AM
    const hist4 = await listReserveLessons("u1", { level: "4AM", subjectKey: "sub-hist" });
    expect(hist4.length).toBe(1);
  });

  it("أسماء المستويات والمواد صحيحة", () => {
    expect(levelName("4AM")).toBe("السنة الرابعة متوسط");
    expect(levelName("bad")).toBeNull();
    expect(subjectName("sub-geo")).toBe("الجغرافيا");
  });
});
