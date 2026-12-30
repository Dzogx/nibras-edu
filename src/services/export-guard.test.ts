import { describe, expect, it, vi, beforeEach } from "vitest";
import JSZip from "jszip";

/* ============================================================
 * اختبارات بوابة التصدير على مستوى المسارات (P2.1-D)
 * Needs Review → export blocked / ?draft=1 → مسودة موسومة /
 * Validated → allowed / Teacher Approved → allowed
 * + التعديل بعد التحقق يعيد الوثيقة مسودة (انتقال الحالات)
 * ============================================================ */

const repoMock = vi.hoisted(() => {
  const state = {
    resources: [] as Record<string, unknown>[],
    lessons: [] as Record<string, unknown>[],
    docxOpts: [] as unknown[],
  };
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
    getLesson: async (userId: string, id: string) =>
      state.lessons.find((l) => l.userId === userId && l.id === id) ?? null,
    listLessons: async (userId: string) => state.lessons.filter((l) => l.userId === userId),
    listResources: async (userId: string, filters?: { lessonId?: string }) =>
      state.resources.filter(
        (r) => r.userId === userId && (!filters?.lessonId || r.lessonId === filters.lessonId),
      ),
  };
  return {
    repo,
    state,
    reset: () => {
      state.resources = [];
      state.lessons = [];
      state.docxOpts = [];
    },
  };
});

vi.mock("@/lib/data", () => ({ getRepository: async () => repoMock.repo }));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "teacher-1" }),
  getSessionUser: async () => ({ id: "teacher-1", firstName: "أستاذ", lastName: "تجربة" }),
  UnauthorizedError: class extends Error {},
}));
/* محرك docx/latex حقيقي ثقيل للاختبار — نحاكي مخارجه */
vi.mock("@/lib/export/docx", () => {
  const record = (opts?: unknown) => {
    repoMock.state.docxOpts.push(opts ?? null);
    return { fake: "doc" };
  };
  return {
    lessonPlanToDocx: (_c: unknown, opts?: unknown) => record(opts),
    activeCardToDocx: (_c: unknown, opts?: unknown) => record(opts),
    mindMapToDocx: (_c: unknown, opts?: unknown) => record(opts),
    activitiesToDocx: (_c: unknown, opts?: unknown) => record(opts),
    assessmentToDocx: (_c: unknown, opts?: unknown) => record(opts),
    rubricToDocx: (_c: unknown, opts?: unknown) => record(opts),
    docxToBuffer: async () => Buffer.from("fake-docx"),
  };
});
vi.mock("@/lib/export/latex", () => ({
  lessonPlanToTex: () => "\\documentclass{article}",
  activeCardToTex: () => "tex",
  activitiesToTex: () => "tex",
  assessmentToTex: () => "tex",
  rubricToTex: () => "tex",
}));

/* خدمة الاحتياطي الحقيقية ثقيلة على هذه الاختبارات — واجهة حدّية بنفس العقد */
vi.mock("@/services/reserve", () => ({
  listReserveLessons: async (userId: string) =>
    repoMock.state.lessons.filter((l) => l.userId === userId),
  sortLessonsByPlan: (lessons: unknown[]) => lessons,
  RESERVE_NOTE: "ملاحظة اختبار",
  levelName: (x: string) => x,
  subjectName: (x: string) => x,
}));

import { GET as docxExport } from "@/app/api/export/docx/[type]/[id]/route";
import { GET as pdfExport } from "@/app/api/export/pdf/[type]/[id]/route";
import { GET as texExport } from "@/app/api/export/tex/[type]/[id]/route";
import { GET as resourceGet, PATCH as resourcePatch } from "@/app/api/resources/[type]/[id]/route";
import { POST as zipExport } from "@/app/api/export/zip/route";
import { GET as studentPageGet } from "@/app/api/lessons/[id]/student-page/route";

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

/* ============================================================
 * إصلاح A1 — توحيد البوابة على ZIP وصفحة التلميذ (PILOT-06-REPAIR-A1)
 * ============================================================ */

describe("بوابة التصدير الموحدة — مسار ZIP", () => {
  beforeEach(() => repoMock.reset());

  const EDITED_ASSESSMENT = {
    ...VALIDATED_ASSESSMENT,
    title: "تقويم معدل",
    validation: {
      state: "draft",
      checkedAt: new Date().toISOString(),
      issues: [],
      score: 100,
      checkedBy: "teacher-edit",
    },
  };
  const APPROVED_ASSESSMENT = {
    ...NEEDS_REVIEW_ASSESSMENT,
    approval: { status: "approved", approvedAt: new Date().toISOString() },
  };

  function seedLesson(id: string, title: string, resources: { id: string; content: unknown }[]) {
    repoMock.state.lessons.push({
      id,
      userId: "teacher-1",
      title,
      meta: {
        subject: "التاريخ",
        level: "السنة الرابعة متوسط",
        unit: "مقطع الاختبار",
        sequence: "1",
        durationMin: 60,
      },
      tags: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as never);
    for (const r of resources) {
      repoMock.state.resources.push({
        id: r.id,
        userId: "teacher-1",
        type: "assessment",
        kind: "formative",
        title: r.id,
        content: r.content,
        isFavorite: false,
        tags: [],
        version: 1,
        lessonId: id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as never);
    }
  }

  function seedMixed() {
    seedLesson("L1", "درس سليم", [{ id: "a-validated", content: VALIDATED_ASSESSMENT }]);
    seedLesson("L2", "درس مراجعة", [{ id: "a-review", content: NEEDS_REVIEW_ASSESSMENT }]);
    seedLesson("L3", "درس معدل", [{ id: "a-edited", content: EDITED_ASSESSMENT }]);
    seedLesson("L4", "درس معتمد", [{ id: "a-approved", content: APPROVED_ASSESSMENT }]);
  }

  async function postZip(body: unknown) {
    return zipExport(
      new Request("https://app/api/export/zip", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: "session=x" },
        body: JSON.stringify(body),
      }),
    );
  }

  async function unzip(res: Response) {
    const zip = await JSZip.loadAsync(Buffer.from(await res.arrayBuffer()));
    const names = Object.keys(zip.files).filter((n) => !zip.files[n]!.dir);
    const texts: Record<string, string> = {};
    for (const n of names) texts[n] = await zip.files[n]!.async("string");
    return { names, texts };
  }

  it("مزيج مسموح/ممنوع: المحجوب لا يتسرب للأرشيف ويُوثَّق بالاسم والسبب", async () => {
    seedMixed();
    const res = await postZip({ lessonIds: ["L1", "L2", "L3", "L4"] });
    expect(res.status).toBe(200);
    const { names, texts } = await unzip(res);
    const docxs = names.filter((n) => n.endsWith(".docx"));
    expect(docxs.length).toBe(2); // السليم + المعتمد فقط
    expect(names.some((n) => n.includes("درس سليم"))).toBe(true);
    expect(names.some((n) => n.includes("درس معتمد"))).toBe(true);
    expect(names.some((n) => n.includes("درس مراجعة"))).toBe(false);
    expect(names.some((n) => n.includes("درس معدل"))).toBe(false);
    const blockedName = names.find((n) => n.includes("وثائق-محجوبة"))!;
    expect(blockedName).toBeTruthy();
    const blockedText = texts[blockedName]!;
    expect(blockedText).toContain("درس مراجعة");
    expect(blockedText).toContain("درس معدل");
    expect(blockedText).toContain("NEEDS_REVIEW_EXPORT_BLOCKED");
    expect(blockedText).toContain("EDITED_NOT_REVALIDATED");
  });

  it("draft:true → الكل يدخل، والمحجوب سابقاً موسوم draftExport في المنشئ", async () => {
    seedMixed();
    const res = await postZip({ lessonIds: ["L1", "L2", "L3", "L4"], draft: true });
    expect(res.status).toBe(200);
    const { names } = await unzip(res);
    expect(names.filter((n) => n.endsWith(".docx")).length).toBe(4);
    const opts = repoMock.state.docxOpts as { draftExport?: boolean }[];
    expect(opts.filter((o) => o?.draftExport === true).length).toBe(2);
    expect(opts.filter((o) => o?.draftExport === false).length).toBe(2);
  });

  it("كل الوثائق محجوبة → 400 بلا أي أرشيف", async () => {
    seedLesson("L9", "درس مراجعة فقط", [{ id: "a-review", content: NEEDS_REVIEW_ASSESSMENT }]);
    const res = await postZip({ lessonIds: ["L9"] });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string };
    expect(body.code).toBe("EXPORT_EMPTY");
  });

  it("عزل كامل: وثيقة محجوبة لا تتسرب حتى مع بقية صالحة في نفس الطلب", async () => {
    seedLesson("L5", "درس وحيد مراجعة", [{ id: "a-review", content: NEEDS_REVIEW_ASSESSMENT }]);
    seedLesson("L6", "درس وحيد سليم", [{ id: "a-validated", content: VALIDATED_ASSESSMENT }]);
    const res = await postZip({ lessonIds: ["L5", "L6"] });
    expect(res.status).toBe(200);
    const { names, texts } = await unzip(res);
    expect(names.filter((n) => n.endsWith(".docx")).length).toBe(1);
    expect(names.some((n) => n.includes("درس وحيد سليم"))).toBe(true);
    expect(names.some((n) => n.includes("درس وحيد مراجعة"))).toBe(false);
    expect(Object.values(texts).join("\n")).toContain("درس وحيد مراجعة");
  });
});

describe("بوابة التصدير الموحدة — صفحة التلميذ", () => {
  beforeEach(() => repoMock.reset());

  const NR_PLAN = {
    dailyMemo: { entrySituation: "وضعية انطلاق" },
    objectives: { cognitive: [{ text: "هدف" }], skill: [], affective: [] },
    keyTerms: [],
    validation: {
      state: "needs_review",
      checkedAt: new Date().toISOString(),
      issues: ["قضية تحقق"],
      score: 50,
      checkedBy: "generator-pipeline",
    },
  };

  function seedStudentLesson() {
    repoMock.state.lessons.push({
      id: "L9",
      userId: "teacher-1",
      title: "درس",
      meta: {
        subject: "التاريخ",
        level: "السنة الرابعة متوسط",
        unit: "مقطع",
        title: "درس",
        sequence: "1",
      },
      tags: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as never);
    repoMock.state.resources.push({
      id: "p1",
      userId: "teacher-1",
      type: "lesson_plan",
      kind: null,
      title: "مذكرة",
      content: NR_PLAN,
      isFavorite: false,
      tags: [],
      version: 1,
      lessonId: "L9",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as never);
  }

  it("مذكرة تحتاج مراجعة → 403 بلا صفحة؛ ?draft=1 → 200 بوسم مسودة", async () => {
    seedStudentLesson();
    const blocked = await studentPageGet(getReq("https://app/api/lessons/L9/student-page"), {
      params: Promise.resolve({ id: "L9" }),
    } as never);
    expect(blocked.status).toBe(403);
    const body = (await blocked.json()) as { code: string };
    expect(body.code).toBe("NEEDS_REVIEW_EXPORT_BLOCKED");

    const draft = await studentPageGet(getReq("https://app/api/lessons/L9/student-page?draft=1"), {
      params: Promise.resolve({ id: "L9" }),
    } as never);
    expect(draft.status).toBe(200);
    const html = await draft.text();
    expect(html).toContain("مسودة تحتاج مراجعة");
  });

  it("مكوّن محجوب داخل الصفحة المركّبة: تقويم needs_review لا يتسرب لصفحة نهائية، ويدخل موسوماً في المسودة", async () => {
    seedStudentLesson();
    const plan = repoMock.state.resources.find((r) => r.id === "p1")!;
    plan.content = {
      ...(plan.content as Record<string, unknown>),
      validation: {
        state: "validated",
        checkedAt: new Date().toISOString(),
        issues: [],
        score: 100,
        checkedBy: "generator-pipeline",
      },
    };
    repoMock.state.resources.push({
      id: "a-blocked",
      userId: "teacher-1",
      type: "assessment",
      kind: "formative",
      title: "تقويم محجوب",
      content: NEEDS_REVIEW_ASSESSMENT,
      isFavorite: false,
      tags: [],
      version: 1,
      lessonId: "L9",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as never);

    const finalRes = await studentPageGet(getReq("https://app/api/lessons/L9/student-page"), {
      params: Promise.resolve({ id: "L9" }),
    } as never);
    expect(finalRes.status).toBe(200);
    const finalHtml = await finalRes.text();
    expect(finalHtml).toContain("وضعية انطلاق");
    expect(finalHtml).not.toContain("اذكر نتيجتين من نتائج مؤتمر برلين");
    expect(finalHtml).not.toContain("مسودة تحتاج مراجعة");

    const draftRes = await studentPageGet(getReq("https://app/api/lessons/L9/student-page?draft=1"), {
      params: Promise.resolve({ id: "L9" }),
    } as never);
    expect(draftRes.status).toBe(200);
    const draftHtml = await draftRes.text();
    expect(draftHtml).toContain("مسودة تحتاج مراجعة");
    expect(draftHtml).toContain("اذكر نتيجتين من نتائج مؤتمر برلين");
  });
});
