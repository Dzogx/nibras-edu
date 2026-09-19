import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * P4.3 — اختبارات سلوكية (1): توحيد التشخيص
 * A. نفس التشخيص في الجهات الثلاث (الخدمة + المعالجة + السلسلة)
 * B. قاعدة آخر تصحيح تسري على المعالجة
 * C. اختيار التقويم المصدر (الأحدث / الصريح / الرفض)
 * D. ثبات لقطة remediationMeta + نجاة حقول النسب عبر التحرير
 * ============================================================ */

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
    updateLesson: async (_u: string, id: string, patch: Record<string, unknown>) => {
      const l = state.lessons.find((x) => x.id === id);
      if (l) Object.assign(l, patch);
      return l;
    },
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
    updateResource: async (userId: string, type: string, id: string, patch: Record<string, unknown>) => {
      const r = state.resources.find(
        (x) => x.userId === userId && x.type === type && x.id === id,
      );
      if (r) Object.assign(r, patch);
      return r;
    },
    addVersion: async () => ({}),
    listVersions: async () => [],
    listBankTexts: async () => [],
    addLessonDocument: async () => ({}),
    logGeneration: async () => ({}),
  };
  return { repo, state, reset: () => { state.lessons = []; state.resources = []; } };
});

vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "p43-user", fullName: "أستاذ" }),
  getSessionUser: async () => ({ id: "p43-user", fullName: "أستاذ" }),
  UnauthorizedError: class extends Error {},
}));
/* المزود يفشل دائمًا ← المسار المحلي الحتمي للمعالجة (بلا شبكة ولا AI) */
vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => ({
    name: "mock-provider",
    model: "mock-model",
    isDemo: false,
    async complete() {
      throw new Error("تعذر مزود الاختبار — المسار المحلي مقصود");
    },
  }),
  AIError: class MockAIError extends Error { code = "AI_ERROR"; },
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: () => ({ allowed: true, resetInMs: 0 }),
}));
vi.mock("@/lib/logger", () => ({
  logger: { warn: () => {}, error: () => {}, info: () => {}, debug: () => {} },
}));
vi.mock("@/services/teacher-context", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/teacher-context")>();
  return {
    ...actual,
    buildTeacherContext: async () => null,
  };
});

import { POST as remediationPOST } from "@/app/api/generate/remediation/route";
import { PATCH as resourcePATCH } from "@/app/api/resources/[type]/[id]/route";
import { resolveChainContext } from "@/services/chain-context";
import { buildClassDiagnosis } from "@/services/class-diagnosis";

const LESSON_META = {
  country: "الجزائر",
  cycle: "التعليم المتوسط",
  level: "السنة الرابعة متوسط",
  subject: "التاريخ",
  unit: "التاريخ الوطني",
  sequence: "الثورة التحريرية",
  title: "الثورة التحريرية",
  durationMin: 55,
};

function correctionRec(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: `c-${Math.random().toString(36).slice(2, 8)}`,
    assessmentId: "a-1",
    assessmentTitle: "الفرض الكتابي 1",
    studentName: "أمين",
    maxPoints: 20,
    result: {
      relevanceScore: 4,
      toolsScore: 3,
      coherenceScore: 3,
      masteryScore: 2,
      relevanceNote: "",
      toolsNote: "",
      coherenceNote: "",
      masteryNote: "",
      totalScore: 12,
      feedback: "محاولة جيدة",
      strengths: [] as string[],
      improvements: [] as string[],
      teacherPrivateNote: "",
    },
    createdAt: "2026-09-10T10:00:00.000Z",
    ...overrides,
  };
}

/** بيانات مرجعية: أضعف معيار = الوجاهة (بوضوح) + آخر تصحيح لياسين أحدث */
function seedCorrections(): Record<string, unknown>[] {
  return [
    /* a-1 (الفرض /20): أمين تحسن في محاولته الثانية */
    correctionRec({ studentName: "أمين", createdAt: "2026-09-10T09:00:00.000Z", result: { relevanceScore: 1, toolsScore: 4, coherenceScore: 4, masteryScore: 4, relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "", totalScore: 13, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "" } }),
    correctionRec({ studentName: "أمين", createdAt: "2026-09-12T09:00:00.000Z", result: { relevanceScore: 4, toolsScore: 4, coherenceScore: 4, masteryScore: 4, relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "", totalScore: 16, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "" } }),
    correctionRec({ studentName: "سارة", createdAt: "2026-09-10T09:05:00.000Z", result: { relevanceScore: 1, toolsScore: 3, coherenceScore: 3, masteryScore: 2, relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "", totalScore: 9, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "" } }),
    correctionRec({ studentName: "ياسين", createdAt: "2026-09-10T09:10:00.000Z", result: { relevanceScore: 1, toolsScore: 1, coherenceScore: 1, masteryScore: 1, relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "", totalScore: 4, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "" } }),
    /* a-2 (تقويم /10): أوراق أحدث — يجب أن يُختار مصدرًا افتراضيًا */
    correctionRec({ studentName: "أمين", assessmentId: "a-2", assessmentTitle: "تقويم قصير", maxPoints: 10, createdAt: "2026-09-15T09:00:00.000Z", result: { relevanceScore: 3, toolsScore: 2, coherenceScore: 2, masteryScore: 1, relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "", totalScore: 8, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "" } }),
  ];
}

function seedLesson(corrections: Record<string, unknown>[]) {
  repoMock.state.lessons.push({
    id: "p43-lesson",
    userId: "p43-user",
    title: "الثورة التحريرية",
    meta: { ...LESSON_META, corrections },
    objectives: null,
    strategy: null,
    status: "draft",
    updatedAt: new Date().toISOString(),
  });
  /* مورد التقويمين + مذكرة أصلية (لسياق المعالجة) */
  repoMock.state.resources.push(
    {
      userId: "p43-user",
      lessonId: "p43-lesson",
      type: "assessment",
      kind: "exam",
      id: "a-1",
      title: "الفرض الكتابي 1",
      content: { kind: "exam", totalPoints: 20, meta: { ...LESSON_META }, questions: [] },
    },
    {
      userId: "p43-user",
      lessonId: "p43-lesson",
      type: "assessment",
      kind: "formative",
      id: "a-2",
      title: "تقويم قصير",
      content: { kind: "formative", totalPoints: 10, meta: { ...LESSON_META }, questions: [] },
    },
    {
      userId: "p43-user",
      lessonId: "p43-lesson",
      type: "lesson_plan",
      kind: null,
      id: "plan-1",
      title: "مذكرة: الثورة التحريرية",
      content: { meta: { ...LESSON_META } },
    },
  );
}

async function postRemediation(body: Record<string, unknown>) {
  const res = await remediationPOST(
    new Request("https://app/api/generate/remediation", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
}

describe("P4.3-A/B — توحيد التشخيص: الجهات الثلاث مصدر واحد", () => {
  beforeEach(() => repoMock.reset());

  it("A1. نفس الأضعف ونفس الأرقام: الخدمة = مسار المعالجة = محلل السلسلة", async () => {
    const corrections = seedCorrections();
    seedLesson(corrections);

    const service = buildClassDiagnosis(corrections)!;
    const { status, body } = await postRemediation({ lessonId: "p43-lesson" });
    expect(status).toBe(200);
    const chain = await resolveChainContext("p43-user", {
      from: "results",
      id: "p43-lesson",
      target: "reassessment",
    });

    /* الأضعف متطابق في الجهات الثلاث — بالتسمية المعيارية نفسها */
    expect(service.weakest?.label).toBe("الوجاهة (فهم التعليمة)");
    expect(body.weakest).toBe(service.weakest?.label);
    expect(chain.weakestCriterion).toBe(service.weakest?.label);
    /* weakCount = تلاميذ (لا أوراق) ومطابق للخدمة */
    expect(body.weakCount).toBe(service.weakStudents.length);
    expect(body.count).toBe(service.count);
    /* لقطة المعالجة تحمل نفس أرقام الخدمة وقت التوليد */
    const meta = body.remediationMeta as { weakest: { key: string; label: string; avg?: number }; weakCount: number; studentsCount: number };
    expect(meta.weakest.key).toBe(service.weakest?.key);
    expect(meta.weakest.label).toBe(service.weakest?.label);
    expect(meta.weakest.avg).toBe(service.weakest?.avg);
    expect(meta.weakCount).toBe(service.weakStudents.length);
    expect(meta.studentsCount).toBe(service.studentsCount);
  });

  it("B. قاعدة آخر تصحيح تسري على المعالجة: أمين (تحسن لاحقًا) لا يُعد متعثرًا", async () => {
    const corrections = seedCorrections();
    seedLesson(corrections);
    const service = buildClassDiagnosis(corrections)!;
    /* آخر تصحيح لأمين 16/20 — ليس متعثرًا؛ المتعثران: سارة وياسين */
    expect(service.weakStudents.sort()).toEqual(["سارة", "ياسين"].sort());
    const { body } = await postRemediation({ lessonId: "p43-lesson" });
    expect(body.weakCount).toBe(2);
  });
});

describe("P4.3-C — اختيار التقويم المصدر (حتمي)", () => {
  beforeEach(() => repoMock.reset());

  it("C1. افتراضيًا: أحدث تقويم له أوراق (a-2 الأحدث)", async () => {
    seedLesson(seedCorrections());
    const { body } = await postRemediation({ lessonId: "p43-lesson" });
    expect(body.sourceAssessmentId).toBe("a-2");
    const meta = body.remediationMeta as { assessmentId: string; assessmentTitle: string };
    expect(meta.assessmentId).toBe("a-2");
    expect(meta.assessmentTitle).toBe("تقويم قصير");
  });

  it("C2. صريح من الأستاذ: assessmentId المحدد هو المصدر (a-1 الأقدم لكنه المطلوب)", async () => {
    seedLesson(seedCorrections());
    const { body } = await postRemediation({ lessonId: "p43-lesson", assessmentId: "a-1" });
    expect(body.sourceAssessmentId).toBe("a-1");
    expect((body.remediationMeta as { assessmentId: string }).assessmentId).toBe("a-1");
  });

  it("C3. تقويم صريح بلا تصحيحات ← رفض واضح 400", async () => {
    seedLesson(seedCorrections());
    const { status, body } = await postRemediation({
      lessonId: "p43-lesson",
      assessmentId: "غير-موجود",
    });
    expect(status).toBe(400);
    expect(String(body.error)).toContain("لا توجد له تصحيحات");
  });

  it("C4. لا تصحيحات إطلاقًا ← 400 برسالة الإرشاد نفسها (توافق خلفي)", async () => {
    seedLesson([]);
    const { status } = await postRemediation({ lessonId: "p43-lesson" });
    expect(status).toBe(400);
  });
});

describe("P4.3-D — لقطة remediationMeta: ثبات + نجاة عبر التحرير", () => {
  beforeEach(() => repoMock.reset());

  it("D1. اللقطة تُحفظ مرة في مورد المعالجة ولا تعاد حسابها بعد تغير التصحيحات", async () => {
    const corrections = seedCorrections();
    seedLesson(corrections);
    const { body } = await postRemediation({ lessonId: "p43-lesson", assessmentId: "a-1" });
    const rid = body.resourceId as string;
    const saved = repoMock.state.resources.find((r) => r.id === rid);
    const savedMeta = (saved!.content as { remediationMeta: Record<string, unknown> }).remediationMeta;
    expect(savedMeta).toEqual(body.remediationMeta);

    /* أوراق جديدة تُضاف للدرس — اللقطة القديمة لا تتغير */
    const lesson = repoMock.state.lessons[0] as { meta: { corrections: unknown[] } };
    lesson.meta.corrections = [
      ...corrections,
      correctionRec({ studentName: "تلميذ جديد قوي جدًا", assessmentId: "a-1", createdAt: "2026-09-20T09:00:00.000Z", result: { relevanceScore: 5, toolsScore: 5, coherenceScore: 5, masteryScore: 5, relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "", totalScore: 20, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "" } }),
    ];
    const stillSaved = repoMock.state.resources.find((r) => r.id === rid);
    expect(
      (stillSaved!.content as { remediationMeta: Record<string, unknown> }).remediationMeta,
    ).toEqual(savedMeta);
  });

  it("D2. تحرير الأستاذ للمذكرة لا يفقد اللقطة ولا النسب ولا الختم (PATCH passthrough)", async () => {
    const corrections = seedCorrections();
    seedLesson(corrections);
    const { body } = await postRemediation({ lessonId: "p43-lesson", assessmentId: "a-1" });
    const rid = body.resourceId as string;
    const before = repoMock.state.resources.find((r) => r.id === rid) as {
      content: Record<string, unknown>;
    };
    expect(before.content.remediationMeta).toBeDefined();

    /* المحرر يرسل المحتوى المعلن فقط (بلا حقول النظام) — كما يفعل useResourceEditor */
    const editedContent = {
      meta: { ...LESSON_META, title: "معالجة — الثورة التحريرية", sequence: "مذكرة معالجة" },
      competency: before.content.competency,
    };
    const res = await resourcePATCH(
      new Request(`https://app/api/resources/lesson_plan/${rid}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: editedContent }),
      }),
      { params: Promise.resolve({ type: "lesson_plan", id: rid }) } as never,
    );
    expect(res.status).toBe(200);
    const after = repoMock.state.resources.find((r) => r.id === rid) as {
      content: Record<string, unknown>;
    };
    /* اللقطة والنسب نجوا — التحرير يغير المحتوى التعليمي لا الهوية */
    expect(after.content.remediationMeta).toEqual(before.content.remediationMeta);
    expect(after.content.provenance).toEqual(before.content.provenance);
  });
});
