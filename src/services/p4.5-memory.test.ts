import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * P4.5 — اختبارات سلوكية: الذاكرة والإحصاء
 * 1. اتجاهات القسم (حتمية) — buildTrends
 * 2. قراءة الاتجاهات: الجدول ثم السقوط الآمن إلى المصدر الأصلي
 * 3. المرآة الكتابية best-effort (فشلها لا يُفشل التصحيح)
 * 4. ربط التقويم التحصيلي بدروس الوضعيات (عرض مساحة العمل)
 * ============================================================ */

const repoMock = vi.hoisted(() => {
  const state = {
    lessons: [] as Record<string, unknown>[],
    resources: [] as Record<string, unknown>[],
    correctionsMirror: [] as Record<string, unknown>[],
    listCorrectionsBehavior: "table" as "table" | "throw" | "empty",
    addCorrectionImpl: null as null | (() => Promise<boolean>),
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
    listResources: async (userId: string, opts?: { lessonId?: string; types?: string[] }) =>
      state.resources.filter(
        (r) =>
          r.userId === userId &&
          (!opts?.lessonId || r.lessonId === opts.lessonId) &&
          (!opts?.types || opts.types.includes(r.type as string)),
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
    /* P4.5 */
    addCorrection: async (userId: string, record: Record<string, unknown>) => {
      if (state.addCorrectionImpl) return state.addCorrectionImpl();
      state.correctionsMirror.push({ ...record, userId });
      return true;
    },
    listCorrections: async (userId: string) => {
      if (state.listCorrectionsBehavior === "throw") {
        throw new Error('relation "corrections" does not exist');
      }
      if (state.listCorrectionsBehavior === "empty") return [];
      return state.correctionsMirror.filter((c) => c.userId === userId) as never;
    },
  };
  return { repo, state, reset: () => { state.lessons = []; state.resources = []; state.correctionsMirror = []; state.listCorrectionsBehavior = "table"; state.addCorrectionImpl = null; } };
});

vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "p45-user", fullName: "أستاذ" }),
  getSessionUser: async () => ({ id: "p45-user", fullName: "أستاذ" }),
  UnauthorizedError: class extends Error {},
}));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true, resetInMs: 0 }) }));
vi.mock("@/lib/logger", () => ({ logger: { warn: () => {}, error: () => {}, info: () => {}, debug: () => {} } }));

const providerMock = vi.hoisted(() => ({
  responder: null as null | ((req: { task: string }) => unknown),
  provider: {
    name: "mock", model: "mock", isDemo: false,
    async complete(req: { task: string; schema?: { parse: (v: unknown) => unknown } }) {
      const raw = providerMock.responder ? providerMock.responder(req) : {};
      const data = req.schema ? req.schema.parse(raw) : raw;
      return { data, provider: "mock", model: "mock", isDemo: false, usage: { inputTokens: 1, outputTokens: 1 }, attempts: 1, durationMs: 1 };
    },
  },
}));
vi.mock("@/lib/ai", () => ({
  resolveAIProvider: () => providerMock.provider,
  AIError: class extends Error { code = "AI_ERROR"; },
}));

import { buildTrends } from "@/services/class-trends";
import { GET as trendsGET } from "@/app/api/insights/trends/route";
import { GET as workspaceGET } from "@/app/api/workspace/lesson/[id]/route";
import { POST as correctPOST } from "@/app/api/correct/route";

function cr(name: string, assessmentId: string, total: number, at: string, maxp = 10) {
  return {
    id: `c-${name}-${assessmentId}-${at}`,
    lessonId: "L1",
    assessmentId,
    assessmentTitle: "تقويم",
    studentName: name,
    maxPoints: maxp,
    result: {
      relevanceScore: total / 4, toolsScore: total / 4, coherenceScore: total / 4, masteryScore: total / 4,
      relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "",
      totalScore: total, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
    },
    createdAt: at,
  };
}

const SEPT = "2026-09-15T09:00:00.000Z";
const OCT = "2026-10-15T09:00:00.000Z";

describe("P4.5-1 — buildTrends (حتمية)", () => {
  it("T1. شهريًا: متوسط /20 مرتبًا زمنيًا + نسبة التعثر", () => {
    const t = buildTrends([
      cr("أ", "a", 5, SEPT), cr("ب", "a", 3, SEPT),   /* 10/20 و6/20 */
      cr("أ", "b", 8, OCT), cr("ب", "b", 7, OCT),     /* 16/20 و14/20 */
    ])!;
    expect(t.papers).toBe(4);
    expect(t.students).toBe(2);
    expect(t.monthly).toHaveLength(2);
    expect(t.monthly[0]).toMatchObject({ month: "2026-09", avg20: 8, papers: 2, weakRate: 50 });
    expect(t.monthly[1]).toMatchObject({ month: "2026-10", avg20: 15, papers: 2, weakRate: 0 });
    expect(t.monthly[0]!.label).toContain("سبتمبر");
  });

  it("T2. التلميذ: متوسط أول شهر مقابل متوسط آخر شهر + حالة الدعم من آخر ورقة", () => {
    const t = buildTrends([
      cr("أمين", "a", 4, SEPT), cr("أمين", "b", 9, OCT),
      cr("ياسين", "a", 3, SEPT), cr("ياسين", "b", 3, OCT),
    ])!;
    const amin = t.studentsTrend.find((s) => s.name === "أمين")!;
    expect(amin.firstAvg20).toBe(8);
    expect(amin.lastAvg20).toBe(18);
    expect(amin.delta).toBe(10);
    expect(amin.needsSupport).toBe(false);
    const yasin = t.studentsTrend.find((s) => s.name === "ياسين")!;
    expect(yasin.needsSupport).toBe(true);
    /* الأكثر حاجة أولًا */
    expect(t.studentsTrend[0]!.name).toBe("ياسين");
  });

  it("T3. المعايير: أول شهر ← آخر شهر على /5", () => {
    const t = buildTrends([cr("أ", "a", 4, SEPT), cr("أ", "b", 8, OCT)])!;
    const rel = t.criteria.find((c) => c.key === "relevanceScore")!;
    /* سبتمبر: 1/2.5×5=2 — أكتوبر: 2/2.5×5=4 */
    expect(rel.first).toBe(2);
    expect(rel.last).toBe(4);
    expect(rel.delta).toBe(2);
  });

  it("T4. شهر واحد → overall = null؛ لا بيانات → null؛ تالف يُرشَّح", () => {
    expect(buildTrends([cr("أ", "a", 5, SEPT)])!.overall).toBeNull();
    expect(buildTrends([])).toBeNull();
    expect(buildTrends([null, "تالف"])).toBeNull();
  });
});

describe("P4.5-2 — قراءة الاتجاهات (جدول ثم سقوط آمن)", () => {
  beforeEach(() => repoMock.reset());

  async function getTrends() {
    const res = await trendsGET(new Request("https://app/api/insights/trends"));
    return (await res.json()) as { trends: { papers: number; students?: number } | null; source: string };
  }

  it("R1. من الجدول عند توفره (المصدر: corrections-table)", async () => {
    repoMock.state.correctionsMirror.push({ ...cr("أ", "a", 6, SEPT), userId: "p45-user" } as never);
    const d = await getTrends();
    expect(d.source).toBe("corrections-table");
    expect(d.trends!.papers).toBe(1);
  });

  it("R2. الجدول غير منشأ → السقوط إلى ذاكرة الدروس (المصدر الأصلي نفسه)", async () => {
    repoMock.state.listCorrectionsBehavior = "throw";
    repoMock.state.lessons.push({
      id: "L1", userId: "p45-user", title: "درس",
      meta: { level: "x", subject: "التاريخ", corrections: [cr("ب", "a", 7, SEPT)] },
      objectives: null, strategy: null, status: "draft", updatedAt: new Date().toISOString(),
    });
    const d = await getTrends();
    expect(d.source).toBe("lessons-meta");
    expect(d.trends!.papers).toBe(1);
    expect(d.trends!.students).toBe(1);
  });

  it("R3. الجدول فارغ والدروس فيها تصحيحات → المصدر الأصلي (لا أصفار مضللة)", async () => {
    repoMock.state.listCorrectionsBehavior = "empty";
    repoMock.state.lessons.push({
      id: "L1", userId: "p45-user", title: "درس",
      meta: { level: "x", subject: "التاريخ", corrections: [cr("ج", "a", 5, SEPT)] },
      objectives: null, strategy: null, status: "draft", updatedAt: new Date().toISOString(),
    });
    const d = await getTrends();
    expect(d.source).toBe("lessons-meta");
    expect(d.trends!.papers).toBe(1);
  });
});

describe("P4.5-3 — المرآة الكتابية best-effort", () => {
  beforeEach(() => repoMock.reset());

  it("M1. التصحيح الناجح يكتب في المصدر والمرآة معًا", async () => {
    repoMock.state.lessons.push({
      id: "L1", userId: "p45-user", title: "درس", meta: { level: "x", subject: "التاريخ" },
      objectives: null, strategy: null, status: "draft", updatedAt: new Date().toISOString(),
    });
    repoMock.state.resources.push({
      userId: "p45-user", lessonId: "L1", type: "assessment", kind: "exam", id: "a1", title: "الفرض",
      content: { kind: "exam", totalPoints: 10, questions: [{ text: "س", points: 10, type: "short", answer: "", options: [], pairs: [], orderItems: [], correctOrder: [], bloom: "understand", difficulty: "medium" }] },
    });
    providerMock.responder = () => ({
      relevanceScore: 2, toolsScore: 2, coherenceScore: 2, masteryScore: 2,
      relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "",
      totalScore: 8, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
    });
    const res = await correctPOST(
      new Request("https://app/api/correct", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ lessonId: "L1", assessmentId: "a1", studentName: "أمين", answerText: "إجابة" }),
      }),
    );
    expect(res.status).toBe(200);
    /* المصدر: lesson.meta */
    const lesson = repoMock.state.lessons[0] as { meta: { corrections: unknown[] } };
    expect(lesson.meta.corrections).toHaveLength(1);
    /* المرآة */
    expect(repoMock.state.correctionsMirror).toHaveLength(1);
    expect((repoMock.state.correctionsMirror[0] as { studentName: string }).studentName).toBe("أمين");
  });

  it("M2. فشل المرآة (جدول غائب) لا يُفشل التصحيح — المصدر سليم", async () => {
    repoMock.state.addCorrectionImpl = async () => {
      throw new Error('relation "corrections" does not exist');
    };
    repoMock.state.lessons.push({
      id: "L1", userId: "p45-user", title: "درس", meta: { level: "x", subject: "التاريخ" },
      objectives: null, strategy: null, status: "draft", updatedAt: new Date().toISOString(),
    });
    repoMock.state.resources.push({
      userId: "p45-user", lessonId: "L1", type: "assessment", kind: "exam", id: "a1", title: "الفرض",
      content: { kind: "exam", totalPoints: 10, questions: [{ text: "س", points: 10, type: "short", answer: "", options: [], pairs: [], orderItems: [], correctOrder: [], bloom: "understand", difficulty: "medium" }] },
    });
    providerMock.responder = () => ({
      relevanceScore: 2, toolsScore: 2, coherenceScore: 2, masteryScore: 2,
      relevanceNote: "", toolsNote: "", coherenceNote: "", masteryNote: "",
      totalScore: 8, feedback: "", strengths: [], improvements: [], teacherPrivateNote: "",
    });
    const res = await correctPOST(
      new Request("https://app/api/correct", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ lessonId: "L1", assessmentId: "a1", studentName: "سارة", answerText: "إجابة" }),
      }),
    );
    expect(res.status).toBe(200);
    const lesson = repoMock.state.lessons[0] as { meta: { corrections: unknown[] } };
    expect(lesson.meta.corrections).toHaveLength(1);
  });
});

describe("P4.5-4 — ربط التقويم التحصيلي بدروس الوضعيات (العرض)", () => {
  beforeEach(() => repoMock.reset());

  it("L1. مساحة عمل الدرس تعرض الاختبار الذي يغطيه في linkedLessons — ولا غيره", async () => {
    repoMock.state.lessons.push({
      id: "L1", userId: "p45-user", title: "درس الوضعية",
      meta: { level: "السنة الرابعة متوسط", subject: "التاريخ", unit: "u", sequence: "s", title: "t", durationMin: 55 },
      objectives: null, strategy: null, status: "draft", updatedAt: new Date().toISOString(),
    });
    repoMock.state.resources.push(
      {
        userId: "p45-user", lessonId: "L-container", type: "assessment", kind: "exam",
        id: "exam-1", title: "اختبار الفصل الأول: التاريخ",
        content: { kind: "exam", totalPoints: 20, linkedLessons: ["L1", "L2"] },
      },
      {
        userId: "p45-user", lessonId: "L-container", type: "assessment", kind: "exam",
        id: "exam-2", title: "اختبار لا يشمل هذا الدرس",
        content: { kind: "exam", totalPoints: 20, linkedLessons: ["L9"] },
      },
    );
    const res = await workspaceGET(
      new Request("https://app/api/workspace/lesson/L1", { headers: { cookie: "s=1" } }),
      { params: Promise.resolve({ id: "L1" }) } as never,
    );
    const body = (await res.json()) as { linkedExams: { id: string; title: string }[] };
    expect(body.linkedExams).toHaveLength(1);
    expect(body.linkedExams[0]!.id).toBe("exam-1");
    expect(body.linkedExams[0]!.title).toContain("الفصل الأول");
  });

  it("L2. درس غير مغطى → لا قسم تحصيلي (توافق خلفي)", async () => {
    repoMock.state.lessons.push({
      id: "L1", userId: "p45-user", title: "درس",
      meta: { level: "x", subject: "التاريخ", unit: "u", sequence: "s", title: "t", durationMin: 55 },
      objectives: null, strategy: null, status: "draft", updatedAt: new Date().toISOString(),
    });
    const res = await workspaceGET(
      new Request("https://app/api/workspace/lesson/L1", { headers: { cookie: "s=1" } }),
      { params: Promise.resolve({ id: "L1" }) } as never,
    );
    const body = (await res.json()) as { linkedExams: unknown[] };
    expect(body.linkedExams).toEqual([]);
  });
});
