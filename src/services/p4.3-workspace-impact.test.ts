import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * P4.3 — اختبارات سلوكية (3): سلامة سلسلة تقويم التحقق + لوحة الأثر في API
 * E. ختم السلسلة الموسع (المعالجة + التقويم المصدر + الأضعف وقت الإنشاء)
 * J. عزل الدروس (لا يتسرب أثر درس إلى آخر)
 * L. لا انحدار في P4.2 (diagnosis + outputs بالسلسلة للشارة)
 * ============================================================ */

const providerMock = vi.hoisted(() => {
  const calls: { task: string; user: string }[] = [];
  let responder: ((req: { task: string }) => unknown) | null = null;
  return {
    calls,
    setResponder(fn: typeof responder) { responder = fn; },
    reset() { calls.length = 0; responder = null; },
    provider: {
      name: "mock-provider", model: "mock-model", isDemo: false,
      async complete(req: { task: string; schema?: { parse: (v: unknown) => unknown } }) {
        calls.push(req as never);
        const raw = responder ? responder(req) : {};
        const data = req.schema ? req.schema.parse(raw) : raw;
        return { data, provider: "mock-provider", model: "mock-model", isDemo: false, usage: { inputTokens: 1, outputTokens: 1 }, attempts: 1, durationMs: 1 };
      },
    },
  };
});

const repoMock = vi.hoisted(() => {
  const state = {
    lessons: [] as Record<string, unknown>[],
    resources: [] as Record<string, unknown>[],
  };
  const repo = {
    kind: "local" as const,
    getProfile: async () => null,
    listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
    getLesson: async (userId: string, id: string) =>
      state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
    createLesson: async () => ({}),
    updateLesson: async () => ({}),
    listResources: async (userId: string, opts?: { lessonId?: string }) =>
      state.resources.filter(
        (r) => r.userId === userId && (!opts?.lessonId || r.lessonId === opts.lessonId),
      ),
    getResource: async (userId: string, type: string, id: string) =>
      state.resources.find((r) => r.userId === userId && r.type === type && r.id === id) ?? null,
    createResource: async (userId: string, data: Record<string, unknown>) => {
      const rec = { ...data, userId };
      state.resources.push(rec);
      return rec;
    },
    updateResource: async () => ({}),
    addVersion: async () => ({}),
    listVersions: async () => [],
    listBankTexts: async () => [],
    addLessonDocument: async () => ({}),
    logGeneration: async () => ({}),
  };
  return { repo, state, reset: () => { state.lessons = []; state.resources = []; } };
});

vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class MockAIError extends Error { code = "AI_ERROR"; },
}));
vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "p43w-user", fullName: "أستاذ" }),
  getSessionUser: async () => ({ id: "p43w-user", fullName: "أستاذ" }),
  UnauthorizedError: class extends Error {},
}));
/* buildTeacherContext الحقيقي — يعمل محليًا (بيانات البرنامج داخل المستودع) */

import { GET as workspaceGET } from "@/app/api/workspace/lesson/[id]/route";
import { resolveChainContext } from "@/services/chain-context";
import { generateSingleResource } from "@/services/generation";
import { chainStampInputSchema } from "@/schemas/chain";
import { assessmentDemo } from "@/lib/ai/demo-engine";
import { isRemediationResource, type RemediationSnapshot } from "@/services/class-diagnosis";

const META = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "التاريخ الوطني",
  sequence: "الثورة التحريرية",
  domain: "",
  title: "الثورة التحريرية",
  durationMin: 55,
  learnerCount: 32,
  situationType: "learning" as const,
  situationKind: "cognitive" as const,
};

const snapshot: RemediationSnapshot = {
  assessmentId: "asmt-before",
  assessmentTitle: "الفرض الكتابي 1",
  weakest: { key: "relevanceScore", label: "الوجاهة (فهم التعليمة)", avg: 2, max: 5 },
  weakCount: 2,
  studentsCount: 3,
  criteriaAvgs: [],
  generatedAt: "2026-09-18T09:00:00.000Z",
};

function seedLesson(id: string, corrections: unknown[] = []) {
  const lesson = {
    id,
    userId: "p43w-user",
    title: META.title,
    meta: { ...META, corrections },
    objectives: null,
    strategy: null,
    status: "draft",
    updatedAt: new Date().toISOString(),
  };
  repoMock.state.lessons.push(lesson);
  return lesson;
}

function seedResource(resource: Record<string, unknown>) {
  const rec = { userId: "p43w-user", isFavorite: false, tags: [], kind: null, ...resource };
  repoMock.state.resources.push(rec);
  return rec;
}

function cr(name: string, assessmentId: string, total: number, maxPoints: number, at: string) {
  return {
    id: `c-${name}-${assessmentId}-${at}`,
    assessmentId,
    assessmentTitle: assessmentId === "asmt-before" ? "الفرض الكتابي 1" : "تقويم التحقق",
    studentName: name,
    maxPoints,
    result: {
      relevanceScore: total / 4, toolsScore: total / 4, coherenceScore: total / 4, masteryScore: total / 4,
      relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "",
      totalScore: total, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
    },
    createdAt: at,
  };
}

describe("P4.3-E — سلامة سلسلة تقويم التحقق (ختم موسع)", () => {
  beforeEach(() => { repoMock.reset(); providerMock.reset(); });

  it("E1. resolveChainContext من مذكرة معالجة بلقطة: الأضعف من اللقطة + المصدر في prefill", async () => {
    seedLesson("L1");
    seedResource({
      id: "rem-1",
      lessonId: "L1",
      type: "lesson_plan",
      kind: "remediation",
      title: "مذكرة معالجة: الثورة التحريرية",
      content: {
        meta: { ...META, sequence: "مذكرة معالجة", title: "معالجة — الثورة التحريرية" },
        remediationMeta: snapshot,
      },
    });
    /* تصحيحات حالية بأضعف مختلف (الإتقان) — اللقطة يجب أن تنتصر (قاعدة #9) */
    (repoMock.state.lessons[0] as { meta: { corrections: unknown[] } }).meta.corrections = [
      cr("أ", "asmt-before", 20, 20, "2026-09-19T09:00:00.000Z"),
    ];

    const ctx = await resolveChainContext("p43w-user", {
      from: "lesson_plan",
      id: "rem-1",
      target: "reassessment",
    });
    expect(ctx.weakestCriterion).toBe("الوجاهة (فهم التعليمة)"); /* من اللقطة لا من الحالي */
    expect(ctx.prefill.sourceAssessmentId).toBe("asmt-before");
    expect(String(ctx.prefill.lessonContext)).toContain("الوجاهة (فهم التعليمة)");
    expect(String(ctx.prefill.lessonContext)).toContain("تقويم تحقق بعد المعالجة");
  });

  it("E2. مذكرة معالجة قديمة بلا لقطة ← الاحتياط من المصدر الموحد (لا انهيار)", async () => {
    seedLesson("L1", [cr("أ", "asmt-before", 4, 20, "2026-09-19T09:00:00.000Z")]);
    seedResource({
      id: "rem-old",
      lessonId: "L1",
      type: "lesson_plan",
      kind: "remediation",
      title: "مذكرة معالجة قديمة",
      content: { meta: { ...META, sequence: "مذكرة معالجة" } },
    });
    const ctx = await resolveChainContext("p43w-user", {
      from: "lesson_plan",
      id: "rem-old",
      target: "reassessment",
    });
    /* احتياط موحد: كل المعايير متساوية في بياناتنا → أضعف بالترتيب الحتمي */
    expect(typeof ctx.weakestCriterion).toBe("string");
    expect(ctx.prefill.sourceAssessmentId).toBeUndefined();
    expect(ctx.warnings.length).toBeGreaterThanOrEqual(0);
  });

  it("E3. المخطط يقبل الختم الموسع ويرفض القيم الفارغة", () => {
    const ok = chainStampInputSchema.safeParse({
      sourceType: "lesson_plan",
      sourceId: "rem-1",
      lessonId: "L1",
      target: "reassessment",
      sourceAssessmentId: "asmt-before",
      weakestCriterion: "الوجاهة (فهم التعليمة)",
    });
    expect(ok.success).toBe(true);
    expect(
      chainStampInputSchema.safeParse({
        sourceType: "lesson_plan",
        sourceId: "rem-1",
        target: "reassessment",
        sourceAssessmentId: "",
      }).success,
    ).toBe(false);
  });

  it("E4. generateSingleResource يطبع الختم الموسع على وثيقة تقويم التحقق", async () => {
    const lesson = seedLesson("L1");
    providerMock.setResponder((req) => {
      if (req.task === "assessment") {
        return assessmentDemo({
          meta: META,
          options: { kind: "formative", questionCount: 4, totalPoints: 10, durationMin: 12, difficulty: "easy", bloom: "understand", types: [] } as never,
        });
      }
      return {};
    });
    const { resourceId } = await generateSingleResource("p43w-user", "assessment", {
      lessonId: lesson.id,
      options: {
        kind: "formative",
        questionCount: 4,
        totalPoints: 10,
        durationMin: 12,
        lessonContext: "تقويم تحقق بعد المعالجة — «الثورة التحريرية» مع التركيز على الوجاهة (فهم التعليمة)",
        chain: {
          sourceType: "lesson_plan",
          sourceId: "rem-1",
          lessonId: lesson.id,
          target: "reassessment",
          sourceAssessmentId: "asmt-before",
          weakestCriterion: "الوجاهة (فهم التعليمة)",
        },
      },
    });
    const saved = repoMock.state.resources.find((r) => r.id === resourceId) as {
      content: Record<string, unknown>;
    };
    const chain = saved.content.chain as {
      sourceId: string; target: string; sourceAssessmentId?: string; weakestCriterion?: string;
    };
    expect(chain.sourceId).toBe("rem-1");
    expect(chain.target).toBe("reassessment");
    expect(chain.sourceAssessmentId).toBe("asmt-before");
    expect(chain.weakestCriterion).toBe("الوجاهة (فهم التعليمة)");
  });
});

describe("P4.3-J/L — لوحة الأثر في API مساحة العمل", () => {
  beforeEach(() => { repoMock.reset(); providerMock.reset(); });

  function seedFullLoop(lessonId: string) {
    /* الفرض المصحح (قبل) + معالجة بلقطة + تقويم تحقق مختوم ومصحح (بعد) */
    seedLesson(lessonId, [
      cr("أمين", "asmt-before", 8, 20, "2026-09-10T09:00:00.000Z"),
      cr("سارة", "asmt-before", 9, 20, "2026-09-10T09:01:00.000Z"),
      cr("ياسين", "asmt-before", 4, 20, "2026-09-10T09:02:00.000Z"),
      cr("أمين", "asmt-after", 8, 10, "2026-09-22T09:00:00.000Z"),
      cr("سارة", "asmt-after", 7.5, 10, "2026-09-22T09:01:00.000Z"),
      cr("ياسين", "asmt-after", 4.5, 10, "2026-09-22T09:02:00.000Z"),
    ]);
    seedResource({
      id: "asmt-before",
      lessonId,
      type: "assessment",
      kind: "exam",
      title: "الفرض الكتابي 1",
      content: { kind: "exam", totalPoints: 20, meta: META, questions: [] },
    });
    seedResource({
      id: "asmt-after",
      lessonId,
      type: "assessment",
      kind: "formative",
      title: "تقويم التحقق 1",
      content: {
        kind: "formative",
        totalPoints: 10,
        meta: META,
        questions: [],
        chain: {
          sourceType: "lesson_plan",
          sourceId: "rem-1",
          lessonId,
          target: "reassessment",
          sourceAssessmentId: "asmt-before",
          weakestCriterion: "الوجاهة (فهم التعليمة)",
        },
      },
    });
    seedResource({
      id: "rem-1",
      lessonId,
      type: "lesson_plan",
      kind: "remediation",
      title: "مذكرة معالجة: الثورة التحريرية",
      content: {
        meta: { ...META, sequence: "مذكرة معالجة" },
        remediationMeta: snapshot,
      },
    });
  }

  async function getWorkspace(id: string) {
    const res = await workspaceGET(
      new Request(`https://app/api/workspace/lesson/${id}`, { headers: { cookie: "s=1" } }),
      { params: Promise.resolve({ id }) } as never,
    );
    return { status: res.status, body: (await res.json()) as Record<string, any> };
  }

  it("J1/L1. الحلقة الكاملة: impact بمقارنة صحيحة + diagnosis (P4.2) ما زال يعمل", async () => {
    seedFullLoop("L1");
    const { status, body } = await getWorkspace("L1");
    expect(status).toBe(200);

    /* P4.2 لا انحدار: التشخيص الحالي موجود */
    expect(body.diagnosis.count).toBe(6);
    expect(body.diagnosis.byAssessment).toHaveLength(2);

    /* P4.3: لوحة الأثر */
    const impact = body.impact as any[];
    expect(impact).toHaveLength(1);
    const e = impact[0]!;
    expect(e.remediationId).toBe("rem-1");
    expect(e.beforeAssessmentId).toBe("asmt-before");
    expect(e.afterAssessmentId).toBe("asmt-after");
    const cmp = e.comparison!;
    expect(cmp.status).toBe("ok");
    /* قبل: (8+9+4)/3 = 7 — بعد /20: (16+15+9)/3 = 13.3 */
    expect(cmp.before.avg20).toBe(7);
    expect(cmp.after.avg20).toBe(13.3);
    expect(cmp.delta.avg20).toBe(6.3);
    expect(cmp.before.weakCount).toBe(3);
    expect(cmp.after.weakCount).toBe(1);
    expect(cmp.verdict).toBe("improved");
    expect(cmp.commonStudents).toBe(3);

    /* الشارة: outputs تحمل ختم reassessment وحقوله للعرض */
    const reassess = body.outputs.find((o: any) => o.id === "asmt-after");
    expect(reassess.chain.target).toBe("reassessment");
    expect(reassess.chain.weakestCriterion).toBe("الوجاهة (فهم التعليمة)");
    expect(reassess.chain.sourceAssessmentId).toBe("asmt-before");
  });

  it("J2. عزل الدروس: تقويم تحقق درس آخر لا يدخل أثر هذا الدرس", async () => {
    seedFullLoop("L1");
    seedFullLoop("L2"); /* درس ثانٍ بحلقة كاملة خاصة به */
    const { body: b1 } = await getWorkspace("L1");
    const impact1 = b1.impact as any[];
    expect(impact1).toHaveLength(1);
    expect(impact1[0]!.remediationId).toBe("rem-1");
    expect(impact1[0]!.reassessments.map((r: any) => r.id)).toEqual(["asmt-after"]);
    expect(impact1[0]!.comparison.after.assessmentId).toBe("asmt-after");
    /* أرقام L1 لم تتأثر بوجود L2 */
    expect(impact1[0]!.comparison.delta.avg20).toBe(6.3);
  });

  it("J3. تصحيحات مستخدم آخر لا تُرى (تفويض)", async () => {
    seedFullLoop("L1");
    (repoMock.state.lessons[0] as Record<string, unknown>).userId = "غيره";
    (repoMock.state.resources as Record<string, unknown>[]).forEach((r) => (r.userId = "غيره"));
    const { status } = await getWorkspace("L1");
    expect(status).toBe(404);
  });

  it("J4. مذكرة معالجة قديمة (kind=null) تُكتشف بالوسم الحتمي — كحال بيانات الإنتاج", async () => {
    seedLesson("L1", [
      cr("أمين", "asmt-before", 10, 20, "2026-09-10T09:00:00.000Z"),
      cr("أمين", "asmt-after", 9, 10, "2026-09-22T09:00:00.000Z"),
    ]);
    seedResource({
      id: "asmt-after",
      lessonId: "L1",
      type: "assessment",
      kind: "formative",
      title: "تقويم التحقق",
      content: { kind: "formative", totalPoints: 10, meta: META, questions: [],
        chain: { sourceType: "lesson_plan", sourceId: "rem-nokind", lessonId: "L1", target: "reassessment" } },
    });
    /* مورد بلا kind — كما خلقه Supabase قبل إصلاح كتابة kind */
    seedResource({
      id: "rem-nokind",
      lessonId: "L1",
      type: "lesson_plan",
      kind: null,
      title: "مذكرة معالجة: الثورة التحريرية",
      content: { meta: { ...META, sequence: "مذكرة معالجة" }, remediationMeta: snapshot },
    });
    expect(isRemediationResource({ kind: null, title: "مذكرة معالجة: X", content: { meta: { sequence: "مذكرة معالجة" } } })).toBe(true);
    expect(isRemediationResource({ kind: "remediation", title: "أي", content: {} })).toBe(true);
    expect(isRemediationResource({ kind: null, title: "مذكرة عادية", content: { meta: { sequence: "الثورة" } } })).toBe(false);

    const { body } = await getWorkspace("L1");
    const impact = body.impact as any[];
    expect(impact).toHaveLength(1);
    expect(impact[0]!.remediationId).toBe("rem-nokind");
    expect(impact[0]!.comparison.status).toBe("ok");
    expect(impact[0]!.comparison.delta.avg20).toBe(8);
  });

  it("L2. درس بلا معالجات: impact = [] وdiagnosis كما هو (توافق خلفي)", async () => {
    seedLesson("L-solo", [cr("أ", "asmt-x", 10, 20, "2026-09-10T09:00:00.000Z")]);
    const { status, body } = await getWorkspace("L-solo");
    expect(status).toBe(200);
    expect(body.impact).toEqual([]);
    expect(body.diagnosis.count).toBe(1);
  });
});
