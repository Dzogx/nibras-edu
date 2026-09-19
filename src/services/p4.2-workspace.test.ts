import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * P4.2 — اختبارات سلوكية: النتائج والتشخيص في مساحة الدرس
 * تثبت أن ذاكرة التصحيحات (lesson.meta.corrections) تصل
 * إلى مساحة العمل كتشخيص كامل — عرضًا فقط (قراءة، لا تخزين).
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
    updateLesson: async () => ({}),
    listResources: async (userId: string, opts?: { lessonId?: string }) =>
      state.resources.filter(
        (r) => r.userId === userId && (!opts?.lessonId || r.lessonId === opts.lessonId),
      ),
    getResource: async (userId: string, type: string, id: string) =>
      state.resources.find((r) => r.userId === userId && r.type === type && r.id === id) ?? null,
    createResource: async () => ({}),
    updateResource: async () => ({}),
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
  requireUser: async () => ({ id: "p42-user", fullName: "أستاذ" }),
  getSessionUser: async () => ({ id: "p42-user", fullName: "أستاذ" }),
  UnauthorizedError: class extends Error {},
}));
/* السياق التربوي يُمحاكى — هذه اختبارات تشخيص لا سياق (له اختباراته) */
vi.mock("@/services/teacher-context", () => ({
  buildTeacherContext: async () => null,
}));

import { GET as workspaceGET } from "@/app/api/workspace/lesson/[id]/route";
import type { ClassDiagnosis } from "@/services/class-diagnosis";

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

function seedLesson(overrides: Record<string, unknown> = {}) {
  const lesson = {
    id: "p42-lesson",
    userId: "p42-user",
    title: "الثورة التحريرية",
    meta: { ...LESSON_META },
    objectives: { cognitive: [], skill: [], affective: [] },
    strategy: null,
    status: "draft",
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
  repoMock.state.lessons.push(lesson);
  return lesson;
}

function correctionRec(overrides: Record<string, unknown> = {}) {
  return {
    id: `c-${Math.random().toString(36).slice(2, 8)}`,
    assessmentId: "a-1",
    assessmentTitle: "الفرض الكتابي 1",
    studentName: "أحمد",
    maxPoints: 20,
    result: {
      relevanceScore: 4,
      toolsScore: 3,
      coherenceScore: 3,
      masteryScore: 2,
      totalScore: 12,
      feedback: "محاولة جيدة",
      strengths: [],
      improvements: [],
      teacherPrivateNote: "",
    },
    createdAt: "2026-09-10T10:00:00.000Z",
    ...overrides,
  };
}

function makeReq(id = "p42-lesson"): Request {
  return new Request(`https://app/api/workspace/lesson/${id}`, { headers: { cookie: "session=x" } });
}

type WorkspaceBody = {
  diagnosis: ClassDiagnosis | null;
  outputs: { type: string; kind?: string | null }[];
  lesson: { id: string };
};

async function getBody(id?: string): Promise<{ status: number; body: WorkspaceBody }> {
  const res = await workspaceGET(makeReq(id), { params: Promise.resolve({ id: id ?? "p42-lesson" }) } as never);
  return { status: res.status, body: (await res.json()) as WorkspaceBody };
}

describe("P4.2 — النتائج والتشخيص في مساحة الدرس (API)", () => {
  beforeEach(() => repoMock.reset());

  it("1. يعيد diagnosis كاملة من ذاكرة تصحيحات الدرس", async () => {
    seedLesson({
      meta: {
        ...LESSON_META,
        corrections: [
          correctionRec({ studentName: "أحمد" }),
          correctionRec({ studentName: "سمير", result: { ...correctionRec().result, totalScore: 4, relevanceScore: 1, toolsScore: 1, coherenceScore: 1, masteryScore: 1 } }),
        ],
      },
    });
    const { status, body } = await getBody();
    expect(status).toBe(200);
    const d = body.diagnosis;
    expect(d).not.toBeNull();
    expect(d!.count).toBe(2);
    expect(d!.studentsCount).toBe(2);
    expect(d!.byStudent).toHaveLength(2);
    expect(d!.criteriaAvgs).toHaveLength(4);
  });

  it("2. درس بلا تصحيحات: diagnosis = null (وليس كائنًا فارغًا)", async () => {
    seedLesson();
    const { status, body } = await getBody();
    expect(status).toBe(200);
    expect(body.diagnosis).toBeNull();
  });

  it("3. درس بلا مفتاح corrections أصلًا: 200 + null (توافق خلفي)", async () => {
    seedLesson({ meta: { ...LESSON_META } });
    const { status, body } = await getBody();
    expect(status).toBe(200);
    expect(body.diagnosis).toBeNull();
  });

  it("4. سجلات تالفة داخل corrections لا تكسر المساحة — تُستبعد", async () => {
    seedLesson({
      meta: {
        ...LESSON_META,
        corrections: [correctionRec({ studentName: "صالح" }), null, { id: "تالف" }, 42],
      },
    });
    const { status, body } = await getBody();
    expect(status).toBe(200);
    expect(body.diagnosis!.count).toBe(1);
    expect(body.diagnosis!.byStudent[0]!.name).toBe("صالح");
  });

  it("5. عقد الواجهة: byStudent يحمل ما يعرضه جدول نتائج التلاميذ", async () => {
    seedLesson({
      meta: {
        ...LESSON_META,
        corrections: [
          correctionRec({ studentName: "ليلى", assessmentId: "a-1", assessmentTitle: "تكويني" }),
          correctionRec({ studentName: "ليلى", assessmentId: "a-2", assessmentTitle: "الفرض", createdAt: "2026-09-12T10:00:00.000Z" }),
        ],
      },
    });
    const { body } = await getBody();
    const s = body.diagnosis!.byStudent.find((x) => x.name === "ليلى")!;
    expect(s.byAssessment).toHaveLength(2);
    expect(s.criteria).toHaveLength(4);
    expect(s.criteria[0]!.label).toContain("الوجاهة");
    expect(s.criteria[0]!.max).toBe(5);
    expect(s.feedback).toBe("محاولة جيدة");
    expect(s.needsSupport).toBe(false);
  });

  it("6. عقد الواجهة: byAssessment يعرض التجميع حسب التقويم", async () => {
    seedLesson({
      meta: {
        ...LESSON_META,
        corrections: [
          correctionRec({ studentName: "أ", assessmentId: "a-1" }),
          correctionRec({ studentName: "ب", assessmentId: "a-1" }),
          correctionRec({ studentName: "أ", assessmentId: "a-2", assessmentTitle: "الفرض" }),
        ],
      },
    });
    const { body } = await getBody();
    expect(body.diagnosis!.byAssessment).toHaveLength(2);
    const a1 = body.diagnosis!.byAssessment.find((x) => x.assessmentId === "a-1")!;
    expect(a1.count).toBe(2);
    expect(a1.weakCount).toBe(0);
  });

  it("7. تشخيص الدرس لا يتسرب لدرس آخر (عزل البيانات)", async () => {
    seedLesson({
      id: "p42-lesson",
      meta: { ...LESSON_META, corrections: [correctionRec({ studentName: "أحمد" })] },
    });
    seedLesson({ id: "p42-lesson-b", meta: { ...LESSON_META, sequence: "درس آخر" } });
    const a = await getBody("p42-lesson");
    const b = await getBody("p42-lesson-b");
    expect(a.body.diagnosis!.count).toBe(1);
    expect(b.body.diagnosis).toBeNull();
  });

  it("8. تصحيحات مستخدم آخر غير مرئية (تفويض)", async () => {
    seedLesson({
      userId: "مستخدم-آخر",
      meta: { ...LESSON_META, corrections: [correctionRec()] },
    });
    const { status, body } = await getBody("p42-lesson");
    expect(status).toBe(404);
    expect(body.diagnosis).toBeUndefined();
  });

  it("9. المسار للقراءة فقط: لا يكتب في الدرس ولا ينشئ مواردًا", async () => {
    const lesson = seedLesson({
      meta: { ...LESSON_META, corrections: [correctionRec()] },
    });
    await getBody();
    const stored = repoMock.state.lessons.find((l) => l.id === lesson.id);
    expect((stored!.meta as Record<string, unknown>).corrections).toHaveLength(1);
    expect(repoMock.state.resources).toHaveLength(0);
  });

  it("10. المخرجات ما تزال تعمل جنبًا إلى جنب مع التشخيص (لا انحدار)", async () => {
    seedLesson({ meta: { ...LESSON_META, corrections: [correctionRec()] } });
    repoMock.state.resources.push({
      userId: "p42-user",
      lessonId: "p42-lesson",
      type: "assessment",
      kind: "exam",
      title: "الفرض",
      content: { totalPoints: 20 },
    });
    const { body } = await getBody();
    expect(body.outputs).toHaveLength(1);
    expect(body.outputs[0]!.type).toBe("assessment");
    expect(body.diagnosis!.count).toBe(1);
  });
});
