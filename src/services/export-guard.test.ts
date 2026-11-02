import { describe, expect, it, vi, beforeEach } from "vitest";

/* ============================================================
 * اختبارات بوابة التصدير على مستوى المسارات (P2.1-D)
 * Needs Review → export blocked / ?draft=1 → مسودة موسومة /
 * Validated → allowed / Teacher Approved → allowed
 * + التعديل بعد التحقق يعيد الوثيقة مسودة (انتقال الحالات)
 * ============================================================ */

const repoMock = vi.hoisted(() => {
  const state = { resources: [] as Record<string, unknown>[] };
  const repo = {
    kind: "local" as const,
    getResource: async (userId: string, type: string, id: string) =>
      state.resources.find((r) => r.userId === userId && r.type === type && r.id === id) ?? null,
    updateResource: async (userId: string, _type: string, id: string, patch: Record<string, unknown>) => {
      const r = state.resources.find((x) => x.id === id);
      if (r) Object.assign(r, patch);
      return r;
    },
    addVersion: async () => ({}),
    listVersions: async () => [],
  };
  return { repo, state, reset: () => { state.resources = []; } };
});

vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "teacher-1" }),
  getSessionUser: async () => ({ id: "teacher-1", firstName: "أستاذ", lastName: "تجربة" }),
  UnauthorizedError: class extends Error {},
}));
/* محرك docx/latex حقيقي ثقيل للاختبار — نحاكي مخارجه */
vi.mock("@/lib/export/docx", () => ({
  lessonPlanToDocx: () => ({ fake: "doc" }),
  activeCardToDocx: () => ({ fake: "doc" }),
  mindMapToDocx: () => ({ fake: "doc" }),
  activitiesToDocx: () => ({ fake: "doc" }),
  assessmentToDocx: () => ({ fake: "doc" }),
  rubricToDocx: () => ({ fake: "doc" }),
  docxToBuffer: async () => Buffer.from("fake-docx"),
}));
vi.mock("@/lib/export/latex", () => ({
  lessonPlanToTex: () => "\\documentclass{article}",
  activeCardToTex: () => "tex",
  activitiesToTex: () => "tex",
  assessmentToTex: () => "tex",
  rubricToTex: () => "tex",
}));

import { GET as docxExport } from "@/app/api/export/docx/[type]/[id]/route";
import { GET as pdfExport } from "@/app/api/export/pdf/[type]/[id]/route";
import { GET as texExport } from "@/app/api/export/tex/[type]/[id]/route";
import { GET as resourceGet, PATCH as resourcePatch } from "@/app/api/resources/[type]/[id]/route";

const VALIDATED_ASSESSMENT = {
  kind: "formative",
  title: "تقويم تكويني",
  instructions: "أجب",
  durationMin: 15,
  totalPoints: 10,
  questions: [
    { type: "short", text: "اذكر نتيجتين من نتائج مؤتمر برلين.", answer: "جواب وافٍ أول هنا", points: 4, bloom: "remember" },
    { type: "short", text: "وضّح المقصود بسياسة الاستيعاب.", answer: "جواب وافٍ ثانٍ هنا", points: 3, bloom: "understand" },
    { type: "short", text: "قارن بين سياسة الاستيعاب وسياسة الإبادة.", answer: "جواب وافٍ ثالث هنا", points: 3, bloom: "analyze" },
  ],
  validation: { state: "validated", checkedAt: new Date().toISOString(), issues: [], score: 100, checkedBy: "generator-pipeline" },
  provenance: { sourceTitle: "مذكرة رسمية", matchingStatus: "confirmed", confidence: 0.95 },
  meta_info: {},
};

const NEEDS_REVIEW_ASSESSMENT = {
  ...VALIDATED_ASSESSMENT,
  validation: {
    state: "needs_review",
    checkedAt: new Date().toISOString(),
    issues: ["مجموع النقاط 8 ≠ 10 المطلوبة", "الوضعية 1 — بلوم: تعارض واضح"],
    score: 60,
    checkedBy: "generator-pipeline",
  },
  needsReview: true,
  validationIssues: ["مجموع النقاط 8 ≠ 10 المطلوبة", "الوضعية 1 — بلوم: تعارض واضح"],
};

function seed(content: unknown) {
  repoMock.state.resources.push({
    id: "res-1", userId: "teacher-1", type: "assessment", kind: "formative",
    title: "تقويم تكويني", content, isFavorite: false, tags: [], version: 1,
    lessonId: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
}

function getReq(url: string): Request {
  return new Request(url, { headers: { cookie: "session=x" } });
}

describe("بوابة تصدير PDF للاختبار", () => {
  beforeEach(() => repoMock.reset());

  it("المسودة تحتاج draft=1 وتُوجّه إلى نفس صفحة ورقة الاختبار", async () => {
    seed(NEEDS_REVIEW_ASSESSMENT);
    const blocked = await pdfExport(getReq("https://app/api/export/pdf/assessment/res-1"), {
      params: Promise.resolve({ type: "assessment", id: "res-1" }),
    } as never);
    expect(blocked.status).toBe(403);
    const draft = await pdfExport(getReq("https://app/api/export/pdf/assessment/res-1?draft=1&answerKey=1"), {
      params: Promise.resolve({ type: "assessment", id: "res-1" }),
    } as never);
    expect(draft.status).toBe(302);
    expect(draft.headers.get("location")).toContain("/print/assessment/res-1?draft=1&answerKey=1");
  });
});

describe("بوابة التصدير — مسار DOCX", () => {
  beforeEach(() => repoMock.reset());

  it("Needs Review → 403 مع سبب عربي وقضايا", async () => {
    seed(NEEDS_REVIEW_ASSESSMENT);
    const res = await docxExport(getReq("https://app/api/export/docx/assessment/res-1"), {
      params: Promise.resolve({ type: "assessment", id: "res-1" }),
    } as never);
    expect(res.status).toBe(403);
    const body = (await res.json()) as { code: string; error: string };
    expect(body.code).toBe("NEEDS_REVIEW_EXPORT_BLOCKED");
    expect(body.error).toContain("تحتاج مراجعة");
    expect(body.error).toContain("بلوم");
  });

  it("Needs Review + ?draft=1 → 200 تصدير مسودة", async () => {
    seed(NEEDS_REVIEW_ASSESSMENT);
    const res = await docxExport(getReq("https://app/api/export/docx/assessment/res-1?draft=1"), {
      params: Promise.resolve({ type: "assessment", id: "res-1" }),
    } as never);
    expect(res.status).toBe(200);
  });

  it("Validated → 200 تصدير نهائي + ختم exportedAt", async () => {
    seed(VALIDATED_ASSESSMENT);
    const res = await docxExport(getReq("https://app/api/export/docx/assessment/res-1"), {
      params: Promise.resolve({ type: "assessment", id: "res-1" }),
    } as never);
    expect(res.status).toBe(200);
    await new Promise((r) => setTimeout(r, 20));
    const saved = repoMock.state.resources[0]!.content as Record<string, unknown>;
    expect(saved.exportedAt).toBeTruthy();
  });

  it("Teacher Approved → 200 حتى مع قضايا سابقة", async () => {
    seed({ ...NEEDS_REVIEW_ASSESSMENT, approval: { status: "approved", approvedAt: new Date().toISOString() } });
    const res = await docxExport(getReq("https://app/api/export/docx/assessment/res-1"), {
      params: Promise.resolve({ type: "assessment", id: "res-1" }),
    } as never);
    expect(res.status).toBe(200);
  });
});

describe("بوابة التصدير — مسار LaTeX", () => {
  beforeEach(() => repoMock.reset());

  it("Needs Review → 403، و?draft=1 → 200 بوسم مسودة في رأس الملف", async () => {
    seed(NEEDS_REVIEW_ASSESSMENT);
    const blocked = await texExport(getReq("https://app/api/export/tex/assessment/res-1"), {
      params: Promise.resolve({ type: "assessment", id: "res-1" }),
    } as never);
    expect(blocked.status).toBe(403);

    const draft = await texExport(getReq("https://app/api/export/tex/assessment/res-1?draft=1"), {
      params: Promise.resolve({ type: "assessment", id: "res-1" }),
    } as never);
    expect(draft.status).toBe(200);
    const tex = await draft.text();
    expect(tex).toContain("مسودة تحتاج مراجعة");
    expect(tex).toContain("ليست وثيقة نهائية");
  });

  it("Validated → 200 بلا وسم مسودة", async () => {
    seed(VALIDATED_ASSESSMENT);
    const res = await texExport(getReq("https://app/api/export/tex/assessment/res-1"), {
      params: Promise.resolve({ type: "assessment", id: "res-1" }),
    } as never);
    expect(res.status).toBe(200);
    const tex = await res.text();
    expect(tex).not.toContain("مسودة تحتاج مراجعة");
  });
});

describe("انتقال الحالات — التعديل يُبطل التحقق السابق", () => {
  beforeEach(() => repoMock.reset());

  it("إعدادات ورقة الاختبار تبقى بعد PATCH ثم GET (حفظ وإعادة تحميل)", async () => {
    seed(VALIDATED_ASSESSMENT);
    const paperSettings = {
      directorate: "مديرية التربية لولاية الجزائر",
      institution: "متوسطة الاختبار",
      level: "السنة الرابعة متوسط",
      className: "4م2",
      subject: "التاريخ والجغرافيا",
      examTitle: "اختبار الفصل الثاني",
      examDate: "15/03/2026",
      marginsMm: 14,
      fontSizePt: 12,
      pageNumbers: true,
      showStudentFields: false,
    };
    const savedResponse = await resourcePatch(
      new Request("https://app/api/resources/assessment/res-1", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: { ...VALIDATED_ASSESSMENT, paperSettings } }),
      }),
      { params: Promise.resolve({ type: "assessment", id: "res-1" }) } as never,
    );
    expect(savedResponse.status).toBe(200);

    const reloadedResponse = await resourceGet(
      new Request("https://app/api/resources/assessment/res-1"),
      { params: Promise.resolve({ type: "assessment", id: "res-1" }) } as never,
    );
    expect(reloadedResponse.status).toBe(200);
    const body = (await reloadedResponse.json()) as { resource: { content: { paperSettings: typeof paperSettings } } };
    expect(body.resource.content.paperSettings).toEqual(paperSettings);
  });

  it("PATCH محتوى على وثيقة متحققة → validation تعود draft والإشارات القديمة تُمسح", async () => {
    seed(VALIDATED_ASSESSMENT);
    const res = await resourcePatch(
      new Request("https://app/api/resources/assessment/res-1", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content: { ...VALIDATED_ASSESSMENT, title: "نسخة معدلة" } }),
      }),
      { params: Promise.resolve({ type: "assessment", id: "res-1" }) } as never,
    );
    expect(res.status).toBe(200);
    const saved = repoMock.state.resources[0]!.content as Record<string, unknown>;
    const validation = saved.validation as { state: string; checkedBy: string };
    expect(validation.state).toBe("draft");
    expect(validation.checkedBy).toBe("teacher-edit");
    expect(saved.needsReview).toBeUndefined();
    expect(saved.validationIssues).toBeUndefined();
  });

  it("PATCH اعتماد → approval.approved (كلمة الأستاذ النهائية)", async () => {
    seed(NEEDS_REVIEW_ASSESSMENT);
    const res = await resourcePatch(
      new Request("https://app/api/resources/assessment/res-1", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ approve: true }),
      }),
      { params: Promise.resolve({ type: "assessment", id: "res-1" }) } as never,
    );
    expect(res.status).toBe(200);
    const saved = repoMock.state.resources[0]!.content as { approval?: { status: string } };
    expect(saved.approval?.status).toBe("approved");
  });
});
