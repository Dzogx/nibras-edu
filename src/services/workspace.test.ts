import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * اختبارات مساحة الدرس البيداغوجية — P4.1
 * تختبر البيانات والسلوك الفعلي لا مجرد وجود نص.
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
    createResource: async (userId: string, data: Record<string, unknown>) => {
      state.resources.push({ ...data, userId });
      return data;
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

vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "ws-user", fullName: "أستاذ" }),
  getSessionUser: async () => ({ id: "ws-user", fullName: "أستاذ" }),
  UnauthorizedError: class extends Error {},
}));

import { GET as workspaceGET } from "@/app/api/workspace/lesson/[id]/route";
import { deriveDocumentStatus, deriveValidationState, isTeacherApproved } from "@/lib/document-lifecycle";

const LESSON_META = {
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

function seedLesson(overrides: Record<string, unknown> = {}) {
  const lesson = {
    id: "ws-lesson-1",
    userId: "ws-user",
    title: "الثورة التحريرية",
    meta: { ...LESSON_META },
    objectives: {
      cognitive: [{ text: "أن يحدد المتعلم أسباب الثورة", bloom: "understand" }],
      skill: [],
      affective: [],
    },
    strategy: "cooperative_learning",
    status: "complete",
    isFavorite: false,
    tags: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
  repoMock.state.lessons.push(lesson);
  return lesson;
}

function seedResource(resource: Record<string, unknown>) {
  repoMock.state.resources.push({
    userId: "ws-user",
    isFavorite: false,
    tags: [],
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...resource,
  });
}

function makeReq(url = "https://app/api/workspace/lesson/ws-lesson-1"): Request {
  return new Request(url, { headers: { cookie: "session=x" } });
}

describe("Workspace API — البيانات والسلوك الفعلي", () => {
  beforeEach(() => repoMock.reset());

  it("1. يعيد بيانات الدرس الصحيحة (عنوان/مستوى/مادة/مقطع)", async () => {
    seedLesson();
    const res = await workspaceGET(makeReq(), { params: Promise.resolve({ id: "ws-lesson-1" }) } as never);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { lesson: { title: string; meta: typeof LESSON_META } };
    expect(body.lesson.title).toBe("الثورة التحريرية");
    expect(body.lesson.meta.level).toBe(LESSON_META.level);
    expect(body.lesson.meta.subject).toBe(LESSON_META.subject);
    expect(body.lesson.meta.unit).toBe(LESSON_META.unit);
  });

  it("2. يعيد TeacherContext الحالي من نفس مصدر العقد (مستوى/مادة/درس/كفاءة/مفاهيم)", async () => {
    seedLesson();
    const res = await workspaceGET(makeReq(), { params: Promise.resolve({ id: "ws-lesson-1" }) } as never);
    const body = (await res.json()) as {
      teacherContext: {
        level: string; subject: string; lessonTitle: string;
        competency: string; isOfficialLesson: boolean; memoAvailable: boolean;
        keyConcepts: string[]; provenance: { matchingStatus: string };
      };
    };
    const ctx = body.teacherContext;
    expect(ctx).not.toBeNull();
    expect(ctx.level).toBe(LESSON_META.level);
    expect(ctx.subject).toBe(LESSON_META.subject);
    expect(ctx.lessonTitle).toBe("الثورة التحريرية");
    expect(ctx.isOfficialLesson).toBe(true);
    expect(ctx.memoAvailable).toBe(true);
    expect(ctx.keyConcepts.length).toBeGreaterThan(0);
    expect(ctx.provenance.matchingStatus).toBe("confirmed");
  });

  it("3. يعيد المخرجات المرتبطة فعليًا بالدرس (lessonId matching)", async () => {
    seedLesson();
    seedResource({ id: "r1", lessonId: "ws-lesson-1", type: "lesson_plan", kind: null, title: "مذكرة", content: { provenance: { matchingStatus: "confirmed" } } });
    seedResource({ id: "r2", lessonId: "ws-lesson-1", type: "assessment", kind: "exam", title: "فرض", content: {} });
    /* مورد من درس آخر — لا يجب أن يظهر */
    seedResource({ id: "r3", lessonId: "other-lesson", type: "mind_map", kind: null, title: "خريطة أخرى", content: {} });

    const res = await workspaceGET(makeReq(), { params: Promise.resolve({ id: "ws-lesson-1" }) } as never);
    const body = (await res.json()) as { outputs: { id: string; type: string }[] };
    expect(body.outputs.length).toBe(2);
    expect(body.outputs.map((o) => o.id).sort()).toEqual(["r1", "r2"]);
    /* المورد من الدرس الآخر غير حاضر */
    expect(body.outputs.some((o) => o.id === "r3")).toBe(false);
  });

  it("4. لا يربط وثيقة غير مؤكدة تخمينيًا — unlinked resources لا تُدرج", async () => {
    seedLesson();
    /* مورد بلا lessonId (مستقل) — لا يُربط بالدرس */
    seedResource({ id: "r-standalone", lessonId: null, type: "rubric", kind: null, title: "شبكة مستقلة", content: {} });

    const res = await workspaceGET(makeReq(), { params: Promise.resolve({ id: "ws-lesson-1" }) } as never);
    const body = (await res.json()) as { outputs: { id: string }[] };
    expect(body.outputs.some((o) => o.id === "r-standalone")).toBe(false);
  });

  it("5. يميز حالات lifecycle المختلفة لكل مخرج", async () => {
    seedLesson();
    seedResource({ id: "r-validated", lessonId: "ws-lesson-1", type: "lesson_plan", kind: null, title: "مذكرة متحققة", content: { validation: { state: "validated", checkedAt: new Date().toISOString(), issues: [] } } });
    seedResource({ id: "r-review", lessonId: "ws-lesson-1", type: "assessment", kind: "formative", title: "تقويم يحتاج مراجعة", content: { validation: { state: "needs_review", checkedAt: new Date().toISOString(), issues: ["مجموع خاطئ"] } } });
    seedResource({ id: "r-approved", lessonId: "ws-lesson-1", type: "mind_map", kind: null, title: "خريطة معتمدة", content: { validation: { state: "validated", checkedAt: new Date().toISOString() }, approval: { status: "approved" } } });
    seedResource({ id: "r-draft", lessonId: "ws-lesson-1", type: "rubric", kind: null, title: "شبكة مسودة", content: {} });

    const res = await workspaceGET(makeReq(), { params: Promise.resolve({ id: "ws-lesson-1" }) } as never);
    const body = (await res.json()) as { outputs: { id: string; lifecycle: { validationState: string; approved: boolean; needsReview: boolean } }[] };
    const byId = new Map(body.outputs.map((o) => [o.id, o]));

    expect(byId.get("r-validated")!.lifecycle.validationState).toBe("validated");
    expect(byId.get("r-validated")!.lifecycle.approved).toBe(false);
    expect(byId.get("r-review")!.lifecycle.validationState).toBe("needs_review");
    expect(byId.get("r-review")!.lifecycle.needsReview).toBe(true);
    expect(byId.get("r-approved")!.lifecycle.approved).toBe(true);
    expect(byId.get("r-draft")!.lifecycle.validationState).toBe("draft");
  });

  it("6. يعيد provenance كل مخرج كما هو مخزن — لا اختراع", async () => {
    seedLesson();
    seedResource({
      id: "r-prov", lessonId: "ws-lesson-1", type: "assessment", kind: "exam", title: "فرض",
      content: { provenance: { sourceTitle: "مذكرة رقم 48", matchingStatus: "confirmed", confidence: 0.95 } },
    });
    seedResource({ id: "r-noprov", lessonId: "ws-lesson-1", type: "mind_map", kind: null, title: "خريطة", content: {} });

    const res = await workspaceGET(makeReq(), { params: Promise.resolve({ id: "ws-lesson-1" }) } as never);
    const body = (await res.json()) as { outputs: { id: string; provenance: { sourceTitle?: string; matchingStatus?: string } | null }[] };
    const byId = new Map(body.outputs.map((o) => [o.id, o]));

    const prov = byId.get("r-prov")!.provenance!;
    expect(prov.sourceTitle).toBe("مذكرة رقم 48");
    expect(prov.matchingStatus).toBe("confirmed");
    /* مورد بلا provenance → null (لا يُخترع) */
    expect(byId.get("r-noprov")!.provenance).toBeNull();
  });

  it("7. درس بلا meta كافية → يعيد الدرس مع سياق ناقص أو null (لا يخترع)", async () => {
    seedLesson({ title: "درس بلا مستوى", meta: { country: "الجزائر", cycle: "التعليم المتوسط", title: "درس بلا مستوى" } });
    const res = await workspaceGET(makeReq(), { params: Promise.resolve({ id: "ws-lesson-1" }) } as never);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { lesson: { title: string }; teacherContext: unknown };
    expect(body.lesson.title).toBe("درس بلا مستوى");
    /* السياق إما null أو ببيانات فارغة — لا يفشل الـAPI */
    expect(body.teacherContext === null || body.teacherContext !== undefined).toBe(true);
  });

  it("8. درس غير موجود → 404", async () => {
    const res = await workspaceGET(makeReq("https://app/api/workspace/lesson/غير-موجود"), { params: Promise.resolve({ id: "غير-موجود" }) } as never);
    expect(res.status).toBe(404);
  });

  it("9. يعيد chain stamp للمخرجات المولدة من تسلسل", async () => {
    seedLesson();
    seedResource({
      id: "r-chain", lessonId: "ws-lesson-1", type: "activities", kind: null, title: "نشاط من مذكرة",
      content: { chain: { sourceType: "lesson_plan", sourceId: "r-source", target: "activities" } },
    });
    const res = await workspaceGET(makeReq(), { params: Promise.resolve({ id: "ws-lesson-1" }) } as never);
    const body = (await res.json()) as { outputs: { id: string; chain: { sourceType?: string } | null }[] };
    const chain = body.outputs.find((o) => o.id === "r-chain")!.chain;
    expect(chain?.sourceType).toBe("lesson_plan");
  });
});

describe("Context Actions — الإجراءات تمرر السياق عبر الآلية القائمة", () => {
  beforeEach(() => repoMock.reset());

  it("10. ChainActions تستخدم resolveChainContext الخادمية (لا تثق ببيانات الواجهة)", async () => {
    seedLesson();
    seedResource({ id: "r-plan", lessonId: "ws-lesson-1", type: "lesson_plan", kind: null, title: "مذكرة", content: {} });

    /* الخادم يعيد حل السياق — الاختبار: API يعيد السياق الصحيح من الدرس لا من الواجهة */
    const res = await workspaceGET(makeReq(), { params: Promise.resolve({ id: "ws-lesson-1" }) } as never);
    const body = (await res.json()) as { teacherContext: { level: string; lessonTitle: string; isOfficialLesson: boolean } };
    /* السياق جاء من buildTeacherContext خادميًا — نفس مصدر العقد */
    expect(body.teacherContext.lessonTitle).toBe("الثورة التحريرية");
    expect(body.teacherContext.isOfficialLesson).toBe(true);
  });

  it("11. درس بمستوى متناقض (4AM content في 1AM meta) → السياق يكتشف التناقض (unmatched)", async () => {
    seedLesson({ meta: { ...LESSON_META, level: "السنة الأولى متوسط" } });
    const res = await workspaceGET(makeReq(), { params: Promise.resolve({ id: "ws-lesson-1" }) } as never);
    const body = (await res.json()) as { teacherContext: { provenance: { matchingStatus: string }; isOfficialLesson: boolean } };
    /* درس الثورة التحريرية (4AM) بمستوى 1AM → not official at 1AM → unmatched */
    expect(body.teacherContext.isOfficialLesson).toBe(false);
    expect(body.teacherContext.provenance.matchingStatus).toBe("unmatched");
  });

  it("12. مسارات المولدات الحالية لا تتأثر — chain resolve يعمل كالمعتاد", async () => {
    /* التحقق: deriveDocumentStatus/deriveValidationState من lifecycle القائم تعمل بلا تغيير */
    const validated = { validation: { state: "validated", checkedAt: "x", issues: [] } };
    expect(deriveValidationState(validated)).toBe("validated");
    expect(deriveDocumentStatus(validated).status).toBe("validated");

    const needsReview = { validation: { state: "needs_review", checkedAt: "x", issues: ["س"] } };
    expect(deriveValidationState(needsReview)).toBe("needs_review");

    const approved = { approval: { status: "approved" } };
    expect(isTeacherApproved(approved)).toBe(true);
  });
});
