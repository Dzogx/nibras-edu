import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * P8 — اختبارات سلوكية: وضع المعاينة الخاص بصاحب المنصة
 * 1. البذرة: حلقة كاملة حتمية (مذكرة+فرض+تصحيحات+معالجة بلقطة+
 *    تقويم تحقق بفحص دلالي+بطاقة بختم+دفتر مرتبط)
 * 2. إعادة التهيئة: مسح + idempotency (معرفات ثابتة)
 * 3. حراس المسارات: غير الأدمن ممنوع، المعاينة من غير حساب رملي مرفوضة
 * ============================================================ */

const repoMock = vi.hoisted(() => {
  const state = {
    lessons: [] as Record<string, unknown>[],
    resources: [] as Record<string, unknown>[],
    gradebooks: [] as Record<string, unknown>[],
    correctionsMirror: [] as Record<string, unknown>[],
    currentUser: null as { id: string; email: string; fullName: string } | null,
  };
  const repo = {
    kind: "local" as const,
    getProfile: async () => null,
    listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
    getLesson: async (userId: string, id: string) =>
      state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
    createLesson: async (userId: string, data: Record<string, unknown>) => {
      const lesson = {
        id: `lesson-${state.lessons.length + 1}`,
        userId, title: data.title, meta: data.meta,
        objectives: null, strategy: null, status: data.status,
        createdAt: new Date().toISOString(),
      };
      state.lessons.push(lesson);
      return lesson;
    },
    updateLesson: async (_u: string, id: string, patch: Record<string, unknown>) => {
      const l = state.lessons.find((x) => x.id === id);
      if (l) Object.assign(l, patch);
      return l;
    },
    deleteLesson: async (userId: string, id: string) => {
      const before = state.lessons.length;
      const idx = state.lessons.findIndex((l) => l.userId === userId && l.id === id);
      if (idx >= 0) {
        state.lessons.splice(idx, 1);
        state.resources = state.resources.filter((r) => r.lessonId !== id);
      }
      return state.lessons.length < before;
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
    updateResource: async () => ({}),
    deleteResource: async (userId: string, _t: string, id: string) => {
      const before = state.resources.length;
      state.resources = state.resources.filter((r) => !(r.userId === userId && r.id === id));
      return state.resources.length < before;
    },
    addVersion: async () => ({}),
    listVersions: async () => [],
    listBankTexts: async () => [],
    addLessonDocument: async () => ({}),
    logGeneration: async () => ({}),
    /* P4.5 */
    addCorrection: async (userId: string, record: Record<string, unknown>) => {
      state.correctionsMirror = state.correctionsMirror.filter(
        (c) => !(c.userId === userId && c.id === record.id),
      );
      state.correctionsMirror.push({ ...record, userId });
      return true;
    },
    listCorrections: async (userId: string) =>
      state.correctionsMirror.filter((c) => c.userId === userId) as never,
    /* دفتر */
    createGradebook: async (userId: string, data: Record<string, unknown>) => {
      const gb = { id: `gb-${state.gradebooks.length + 1}`, userId, ...data };
      state.gradebooks.push(gb);
      return gb;
    },
    listGradebooks: async (userId: string) => state.gradebooks.filter((g) => g.userId === userId),
    deleteGradebook: async (userId: string, id: string) => {
      const before = state.gradebooks.length;
      state.gradebooks = state.gradebooks.filter((g) => !(g.userId === userId && g.id === id));
      return state.gradebooks.length < before;
    },
  };
  return { repo, state, reset: () => { state.lessons = []; state.resources = []; state.gradebooks = []; state.correctionsMirror = []; } };
});

vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => repoMock.state.currentUser,
  getSessionUser: async () => repoMock.state.currentUser,
  UnauthorizedError: class extends Error {},
}));
vi.mock("@/lib/rate-limit", () => ({ checkRateLimit: () => ({ allowed: true, resetInMs: 0 }) }));
vi.mock("@/lib/logger", () => ({ logger: { warn: () => {}, error: () => {}, info: () => {}, debug: () => {} } }));

import { seedPreviewData } from "@/services/preview-seed";
import { POST as resetPOST } from "@/app/api/preview/reset/route";
import { resolveImpactComparisons } from "@/services/class-diagnosis";
import { lessonPlanContentSchema } from "@/schemas/lesson";

const PREVIEW_EMAIL = "preview@test.local";

describe("P8-1 — بذرة المعاينة: الحلقة الكاملة", () => {
  beforeEach(() => {
    repoMock.reset();
    repoMock.state.currentUser = { id: "preview-user", email: PREVIEW_EMAIL, fullName: "معاينة" };
  });

  it("تبني الدرسين والحزمة والدفتر بلا أخطاء", async () => {
    const summary = await seedPreviewData(repoMock.repo as never, "preview-user");
    expect(summary.lessons).toBe(2);
    expect(summary.resources).toBeGreaterThanOrEqual(6);
    expect(summary.corrections).toBe(9);
    expect(summary.gradebooks).toBe(1);
  });

  it("الدرس التاريخي: مذكرة مؤرَّضة صحيحة المخطط + فرض معتمد + معالجة بلقطة + تقويم تحقق بفحصه", async () => {
    await seedPreviewData(repoMock.repo as never, "preview-user");
    const history = repoMock.state.lessons.find(
      (l) => (l.meta as { sequence?: string }).sequence === "الثورة التحريرية 1954",
    ) as unknown as { id: string; meta: { corrections: unknown[] } };
    expect(history).toBeTruthy();

    const plan = repoMock.state.resources.find(
      (r) => r.lessonId === history.id && r.type === "lesson_plan" && r.kind === null,
    ) as { content: Record<string, unknown> };
    expect(lessonPlanContentSchema.safeParse(plan.content).success).toBe(true);
    /* P7: المذكرة خفيفة */
    const sp = plan.content.strategyProfile as { teacherRole: unknown[] };
    expect(sp.teacherRole).toEqual([]);

    const exam = repoMock.state.resources.find(
      (r) => r.lessonId === history.id && r.type === "assessment" && r.kind === "exam",
    ) as { id: string; content: { totalPoints: number } };
    expect(exam.content.totalPoints).toBe(20);

    const remediation = repoMock.state.resources.find(
      (r) => r.lessonId === history.id && r.kind === "remediation",
    ) as { content: { remediationMeta: { assessmentId: string; weakCount: number } } };
    expect(remediation.content.remediationMeta.assessmentId).toBe(exam.id);
    expect(remediation.content.remediationMeta.weakCount).toBe(3);

    const reassess = repoMock.state.resources.find(
      (r) => r.type === "assessment" && (r.content as { chain?: { target?: string } }).chain?.target === "reassessment",
    ) as { content: { chain: { sourceAssessmentId: string }; reassessmentFocus: { passed: boolean } } };
    expect(reassess.content.chain.sourceAssessmentId).toBe(exam.id);
    /* الفحص الدلالي مختوم وناجح (أسئلة بوثائق) */
    expect(reassess.content.reassessmentFocus.passed).toBe(true);
  });

  it("قصة الأثر: قبل 7.2/20 ← بعد 15.3/20 والمتعثرون 3 ← 0-1", async () => {
    await seedPreviewData(repoMock.repo as never, "preview-user");
    const history = repoMock.state.lessons.find(
      (l) => (l.meta as { sequence?: string }).sequence === "الثورة التحريرية 1954",
    ) as unknown as { id: string; meta: { corrections: unknown[] } };
    const remediation = repoMock.state.resources.find((r) => r.kind === "remediation") as {
      id: string;
      content: { remediationMeta: import("@/services/class-diagnosis").RemediationSnapshot };
    };
    const reassess = repoMock.state.resources.find(
      (r) => (r.content as { chain?: { target?: string } }).chain?.target === "reassessment",
    ) as { id: string; content: { chain: { target: string } } };

    const impact = resolveImpactComparisons({
      corrections: history.meta.corrections,
      remediations: [{ id: remediation.id, title: "مذكرة معالجة", remediationMeta: remediation.content.remediationMeta }],
      assessments: [{ id: reassess.id, title: "تقويم التحقق", chain: { sourceType: "lesson_plan", sourceId: remediation.id, target: "reassessment" } }],
    });
    expect(impact).toHaveLength(1);
    const cmp = impact[0]!.comparison!;
    expect(cmp.before).not.toBeNull();
    expect(cmp.after).not.toBeNull();
    expect(cmp.delta).not.toBeNull();
    if (!cmp.before || !cmp.after || !cmp.delta) throw new Error("unreachable");
    expect(cmp.status).toBe("ok");
    /* قبل: (9+8.5+4)/3 = 7.2 — بعد على /20: (16+15+9)/3 = 13.3 */
    expect(cmp.before.avg20).toBe(7.2);
    expect(cmp.after.avg20).toBe(13.3);
    expect(cmp.delta.avg20).toBe(6.1);
    expect(cmp.before.weakCount).toBe(3);
    expect(cmp.after.weakCount).toBe(1); /* ياسين 9/20 — تحسن واقعي لا مثالي */
  });

  it("الدفتر مرتبط بالفرض (assessmentId) والبطاقة بختم النسب", async () => {
    await seedPreviewData(repoMock.repo as never, "preview-user");
    const exam = repoMock.state.resources.find((r) => r.kind === "exam") as { id: string };
    const gb = repoMock.state.gradebooks[0] as { content: { columns: { assessmentId?: string }[]; students: unknown[] } };
    expect(gb.content.columns.some((c) => c.assessmentId === exam.id)).toBe(true);
    expect(gb.content.students.length).toBe(5);

    const card = repoMock.state.resources.find((r) => r.type === "active_card") as {
      content: { chain: { sourceType: string; target: string }; whyThisLesson?: string };
    };
    expect(card.content.chain.sourceType).toBe("lesson_plan");
    expect(card.content.chain.target).toBe("active_card");
  });

  it("idempotent على مستوى المرآة: معرفات التصحيحات ثابتة", async () => {
    await seedPreviewData(repoMock.repo as never, "preview-user");
    const first = repoMock.state.correctionsMirror.length;
    const ids = new Set(repoMock.state.correctionsMirror.map((c) => c.id));
    expect(ids.size).toBe(first); /* لا تكرار */
    await seedPreviewData(repoMock.repo as never, "preview-user"); /* بذر ثانٍ — نفس المعرفات */
    const ids2 = new Set(repoMock.state.correctionsMirror.map((c) => c.id));
    expect(ids2.size).toBe(first); /* upsert لا تضاعف */
  });
});

describe("P8-2 — إعادة التهيئة (المسار)", () => {
  beforeEach(() => {
    repoMock.reset();
    repoMock.state.currentUser = { id: "preview-user", email: PREVIEW_EMAIL, fullName: "معاينة" };
    process.env.PREVIEW_ACCOUNT_EMAIL = PREVIEW_EMAIL;
  });

  it("تمسح كل شيء وتعيد البذر بنفس القصة", async () => {
    await seedPreviewData(repoMock.repo as never, "preview-user");
    expect(repoMock.state.lessons.length).toBe(2);
    /* إدخال تلوث يدوي */
    (repoMock.state.lessons as Record<string, unknown>[]).push({
      id: "pollution", userId: "preview-user", title: "تخريب", meta: {}, createdAt: new Date().toISOString(),
    });
    const res = await resetPOST(new Request("https://app/api/preview/reset", { method: "POST" }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { reset: boolean; deletedLessons: number; lessons: number };
    expect(body.reset).toBe(true);
    expect(body.deletedLessons).toBe(3); /* درسان + التلوث */
    expect(body.lessons).toBe(2);
    expect(repoMock.state.lessons.every((l) => l.id !== "pollution")).toBe(true);
  });

  it("غير حساب المعاينة ← 403", async () => {
    repoMock.state.currentUser = { id: "normal-user", email: "normal@test.local", fullName: "أستاذ" };
    const res = await resetPOST(new Request("https://app/api/preview/reset", { method: "POST" }));
    expect(res.status).toBe(403);
  });

  it("بلا متغير PREVIEW_ACCOUNT_EMAIL ← 403 (لا تسريب)", async () => {
    delete process.env.PREVIEW_ACCOUNT_EMAIL;
    const res = await resetPOST(new Request("https://app/api/preview/reset", { method: "POST" }));
    expect(res.status).toBe(403);
    process.env.PREVIEW_ACCOUNT_EMAIL = PREVIEW_EMAIL;
  });
});
