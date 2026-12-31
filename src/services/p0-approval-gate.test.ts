import { describe, expect, it, vi, beforeEach } from "vitest";
import { goldenExam } from "./p0-golden-exam.fixture";

/* ============================================================
 * اختبارات انحدار P0 — بوابة الاعتماد والتصدير لأوراق التحصيلي
 * (تدقيق 28 نوفمبر 2026؛ المجسّات T1 T3 T6 T7 H1 L2)
 *
 * P0-1 الاعتماد يعيد التحقق الحتمي ولا يمرّ إلا بإقرار صريح بنصّ كل قضية
 * P0-2 دمج نتائج التأصيل في سجل التحقق بدل استبداله
 * P0-3 التعديل لا يمحو قضية (تُعاد القواعد على المحتوى الجديد وتُحمل قضايا التأصيل)
 * P0-4 التصدير النهائي لورقة التحصيلي يتطلب اعتماد الأستاذ (D-1)
 *
 * لا يُحذف أي اختبار قائم؛ هذه إضافات.
 * ============================================================ */

const repoMock = vi.hoisted(() => {
  const state = { resources: [] as Record<string, unknown>[] };
  const repo = {
    kind: "local" as const,
    getResource: async (userId: string, type: string, id: string) =>
      state.resources.find((r) => r.userId === userId && r.type === type && r.id === id) ?? null,
    updateResource: async (_userId: string, _type: string, id: string, patch: Record<string, unknown>) => {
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
import { PATCH as resourcePatch } from "@/app/api/resources/[type]/[id]/route";
import { checkExportGate, mergeFindingsIntoValidation, printDraftMark, UNAPPROVED_PRINT_MARK } from "@/lib/document-lifecycle";
import {
  freshExamIssues,
  isRevalidatableExam,
  outstandingAfterEdit,
  UNVERIFIABLE_ISSUE,
  unacknowledgedIssues,
} from "@/services/exam-revalidation";

const LEVEL = "السنة الرابعة متوسط";
const SUBJECT = "التاريخ والجغرافيا";
const MEDIA_ISSUE = "الوضعية 7: إشارة إلى وسيلة إعلام غير واردة في الحزمة — لا تُعتمد قبل المراجعة.";

type Q = { points: number; subject: string; part: number };

function paper(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    ...goldenExam(),
    examMeta: { country: "الجزائر", cycle: "التعليم المتوسط", level: LEVEL, subject: SUBJECT, unit: "مقطع", sequence: "س", domain: "", title: "ت", durationMin: 90 },
    paperSettings: { examTitle: "ت", level: LEVEL, subject: SUBJECT },
    provenance: { generator: "semester_exam", matchingStatus: "confirmed", sourceTitle: "x", confidence: 1, sourceFile: "", sourceLocation: "", generatedAt: "2026-11-28T00:00:00Z", model: "t" },
    validation: { state: "validated", checkedAt: "2026-11-28T00:00:00Z", score: 100, issues: [], suggestions: ["الوثيقة مطابقة للمواصفات البيداغوجية"], checkedBy: "generator-pipeline" },
    approval: { status: "draft" },
    ...over,
  };
}

/** ورقة بتوزيع 12/8 (يكسر قاعدة BEM 13+7 مع بقاء المجموع 20) */
function paper128(): Record<string, unknown> {
  const p = paper();
  const qs = p.questions as Q[];
  qs[2]!.points = 1; // تاريخ بسيط 4+3+1 → تاريخ 12
  qs[5]!.points = 2; // جغرافيا بسيط 3+2 → جغرافيا 8
  return p;
}

function seed(content: unknown) {
  repoMock.state.resources.push({
    id: "res-1", userId: "teacher-1", type: "assessment", kind: "exam",
    title: "ت", content, isFavorite: false, tags: [], version: 1,
    lessonId: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
  });
}
const saved = () => repoMock.state.resources[0]!.content as Record<string, unknown>;
const ctx = { params: Promise.resolve({ type: "assessment", id: "res-1" }) } as never;

function patch(body: Record<string, unknown>) {
  return resourcePatch(
    new Request("https://app/api/resources/assessment/res-1", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    ctx,
  );
}
function exportDocx(query = "") {
  return docxExport(new Request(`https://app/api/export/docx/assessment/res-1${query}`, { headers: { cookie: "session=x" } }), ctx);
}

describe("الحالة الذهبية — لا إنذار زائف", () => {
  it("ورقة 4AM سليمة (13+7) بلا أي قضية حتمية", () => {
    expect(isRevalidatableExam(paper())).toBe(true);
    expect(freshExamIssues(paper()).issues).toEqual([]);
  });

  it("توزيع 12/8 يُلتقط بالقواعد الحتمية", () => {
    const issues = freshExamIssues(paper128()).issues;
    expect(issues).toContain("مجموع التاريخ 12ن ≠ 13ن الرسمية");
    expect(issues).toContain("مجموع الجغرافيا 8ن ≠ 7ن الرسمية");
  });

  it("الأنواع الأخرى لا تدخل إعادة التحقق (لا تغيّر في سلوكها)", () => {
    expect(isRevalidatableExam({ ...paper(), provenance: { generator: "formative" } })).toBe(false);
    expect(isRevalidatableExam({ ...paper(), kind: "formative" })).toBe(false);
  });
});

describe("P0-4 / D-1: التصدير النهائي يتطلب الاعتماد", () => {
  beforeEach(() => repoMock.reset());

  it("ورقة validated غير معتمدة → 403 APPROVAL_REQUIRED_FOR_FINAL_EXPORT", async () => {
    seed(paper());
    const res = await exportDocx();
    expect(res.status).toBe(403);
    expect(((await res.json()) as { code: string }).code).toBe("APPROVAL_REQUIRED_FOR_FINAL_EXPORT");
  });

  it("المسودة الموسومة تبقى متاحة (?draft=1)", async () => {
    seed(paper());
    expect((await exportDocx("?draft=1")).status).toBe(200);
  });

  it("بعد اعتماد الأستاذ → 200", async () => {
    seed(paper({ approval: { status: "approved", approvedAt: "2026-11-29T00:00:00Z" } }));
    expect((await exportDocx()).status).toBe(200);
  });

  it("الأوراق القديمة بلا نسب (غير مولَّدة آليًا) لا تتأثر", () => {
    const legacy = { kind: "exam", questions: [], validation: { state: "validated", checkedAt: "x" } };
    expect(checkExportGate(legacy).allowed).toBe(true);
  });
});

describe("P0-1: الاعتماد يعيد التحقق ولا يمرّ بلا إقرار صريح", () => {
  beforeEach(() => repoMock.reset());

  it("ورقة مخزَّنة «validated» لكن علاماتها مكسورة → 409 مع القضايا الطازجة", async () => {
    seed(paper128()); // حالة قديمة: validated/100 رغم 12/8
    const res = await patch({ approve: true });
    expect(res.status).toBe(409);
    const body = (await res.json()) as { code: string; issues: string[] };
    expect(body.code).toBe("NEEDS_REVIEW_ACK");
    expect(body.issues).toContain("مجموع التاريخ 12ن ≠ 13ن الرسمية");
    expect((saved().approval as { status: string }).status).toBe("draft");
  });

  it("الإقرار العام acknowledgeGrounding لا يكفي لورقة التحصيلي", async () => {
    seed(paper128());
    const res = await patch({ approve: true, acknowledgeGrounding: true });
    expect(res.status).toBe(409);
  });

  it("إقرار جزئي (قضية واحدة من عدة) → 409", async () => {
    seed(paper128());
    const res = await patch({ approve: true, acknowledgedIssues: ["مجموع التاريخ 12ن ≠ 13ن الرسمية"] });
    expect(res.status).toBe(409);
  });

  it("إقرار بكل قضية بنصّها → 200 ويُسجَّل الإقرار وتبقى القضايا ظاهرة", async () => {
    seed(paper128());
    const first = await patch({ approve: true });
    const { issues } = (await first.json()) as { issues: string[] };
    const res = await patch({ approve: true, acknowledgedIssues: issues });
    expect(res.status).toBe(200);
    const c = saved();
    expect((c.approval as { status: string; acknowledgedIssues?: string[] }).status).toBe("approved");
    expect((c.approval as { acknowledgedIssues?: string[] }).acknowledgedIssues).toEqual(issues);
    expect((c.validation as { state: string }).state).toBe("needs_review");
    expect(c.validationIssues).toEqual(issues);
  });

  it("ورقة سليمة → تُعتمد بلا إقرار وتُحدَّث حالة التحقق (لا تبقى draft/قديمة)", async () => {
    seed(paper({ validation: { state: "draft", checkedAt: "2026-11-28T00:00:00Z", score: 61, issues: [], suggestions: [], checkedBy: "teacher-edit" } }));
    const res = await patch({ approve: true });
    expect(res.status).toBe(200);
    const v = saved().validation as { state: string; score: number; checkedBy: string };
    expect(v.state).toBe("validated");
    expect(v.score).toBe(100);
    expect(v.checkedBy).toBe("approval-revalidation");
    expect((await exportDocx()).status).toBe(200);
  });

  it("المجسّ T7: تعديل الأستاذ يكسر 13/7 ثم يعتمد → لا يُعتمد بلا إقرار", async () => {
    seed(paper());
    const content = paper();
    const qs = content.questions as Q[];
    qs[0]!.points = 4.5; // تاريخ 13.5
    qs[4]!.points = 2.5; // جغرافيا 6.5
    expect((await patch({ content })).status).toBe(200);
    const res = await patch({ approve: true });
    expect(res.status).toBe(409);
    const { issues } = (await res.json()) as { issues: string[] };
    expect(issues.some((i) => i.includes("13.5") && i.includes("13ن"))).toBe(true);
  });
});

describe("P0-3: التعديل لا يمحو القضايا", () => {
  beforeEach(() => repoMock.reset());

  it("المجسّ T6: تعديل شكلي على ورقة فيها قضية تأصيل → تبقى علامة المراجعة والقضية", async () => {
    seed(paper({
      needsReview: true,
      validationIssues: [MEDIA_ISSUE],
      validation: { state: "needs_review", checkedAt: "x", score: 100, issues: [MEDIA_ISSUE], suggestions: [], checkedBy: "generator-pipeline+exam-grounding" },
    }));
    expect((await patch({ content: { ...paper(), title: "عنوان معدّل" } })).status).toBe(200);
    const c = saved();
    expect(c.needsReview).toBe(true);
    expect(c.validationIssues).toContain(MEDIA_ISSUE);
    expect((c.validation as { issues: string[] }).issues).toContain(MEDIA_ISSUE);
    const res = await patch({ approve: true });
    expect(res.status).toBe(409);
  });

  it("إصلاح العلامات بالتعديل يزيل قضية العلامات فورًا (لا قضية قديمة عالقة)", async () => {
    const broken = paper128();
    seed({
      ...broken,
      needsReview: true,
      validationIssues: freshExamIssues(broken).issues,
      validation: { state: "needs_review", checkedAt: "x", score: 43, issues: freshExamIssues(broken).issues, suggestions: [], checkedBy: "generator-pipeline" },
    });
    expect((await patch({ content: paper() })).status).toBe(200);
    const c = saved();
    expect(c.needsReview).toBeUndefined();
    expect(c.validationIssues).toBeUndefined();
    expect((c.validation as { issues: string[]; state: string }).issues).toEqual([]);
    expect((c.validation as { state: string }).state).toBe("draft");
    expect((await patch({ approve: true })).status).toBe(200);
  });

  it("تعديل يكسر العلامات يضيف قضية جديدة ويحمل قضية التأصيل السابقة معًا", () => {
    const prev = paper({ validationIssues: [MEDIA_ISSUE], validation: { state: "needs_review", issues: [MEDIA_ISSUE] } });
    const next = paper128();
    const out = outstandingAfterEdit(prev, next);
    expect(out.issues).toContain(MEDIA_ISSUE);
    expect(out.issues).toContain("مجموع التاريخ 12ن ≠ 13ن الرسمية");
  });
});

describe("P0-2: دمج نتائج التأصيل بدل استبدالها", () => {
  it("تبقى قضايا العلامات والدرجة ويُضاف إليها قضية التأصيل (المجسّان H1 وL2)", () => {
    const content: Record<string, unknown> = {
      validation: {
        state: "needs_review", checkedAt: "x", score: 43,
        issues: ["مجموع التاريخ 12ن ≠ 13ن الرسمية", "الوضعية 1 — بلوم: تعارض واضح"],
        suggestions: [], checkedBy: "generator-pipeline",
      },
      needsReview: true,
      validationIssues: ["مجموع التاريخ 12ن ≠ 13ن الرسمية", "الوضعية 1 — بلوم: تعارض واضح"],
    };
    mergeFindingsIntoValidation(content, [MEDIA_ISSUE], { suggestion: "ثبّت أصل السند.", source: "exam-grounding" });
    const v = content.validation as { state: string; score: number; issues: string[]; checkedBy: string; suggestions: string[] };
    expect(v.score).toBe(43);
    expect(v.issues).toEqual(["مجموع التاريخ 12ن ≠ 13ن الرسمية", "الوضعية 1 — بلوم: تعارض واضح", MEDIA_ISSUE]);
    expect(content.validationIssues).toEqual(v.issues);
    expect(v.checkedBy).toBe("generator-pipeline+exam-grounding");
    expect(v.suggestions).toEqual(["ثبّت أصل السند."]);
  });

  it("ورقة «مطابقة للمواصفات» تفقد هذا الحكم عند ظهور قضية، وتصير needs_review", () => {
    const content: Record<string, unknown> = {
      validation: { state: "validated", checkedAt: "x", score: 100, issues: [], suggestions: ["الوثيقة مطابقة للمواصفات البيداغوجية"], checkedBy: "generator-pipeline" },
    };
    mergeFindingsIntoValidation(content, [MEDIA_ISSUE], { source: "exam-grounding" });
    const v = content.validation as { state: string; suggestions: string[] };
    expect(v.state).toBe("needs_review");
    expect(v.suggestions).not.toContain("الوثيقة مطابقة للمواصفات البيداغوجية");
    expect(content.needsReview).toBe(true);
  });

  it("بلا سجل سابق: يعمل كما كان (قضايا التأصيل وحدها)", () => {
    const content: Record<string, unknown> = {};
    mergeFindingsIntoValidation(content, [MEDIA_ISSUE], { source: "exam-grounding" });
    expect((content.validation as { issues: string[]; checkedBy: string }).issues).toEqual([MEDIA_ISSUE]);
    expect((content.validation as { checkedBy: string }).checkedBy).toBe("generator-pipeline+exam-grounding");
  });

  it("لا تكرار للقضية نفسها", () => {
    const content: Record<string, unknown> = { validationIssues: [MEDIA_ISSUE] };
    mergeFindingsIntoValidation(content, [MEDIA_ISSUE], { source: "exam-grounding" });
    expect(content.validationIssues).toEqual([MEDIA_ISSUE]);
  });
});

describe("محتوى مشوّه: لا انهيار ولا مرور صامت", () => {
  beforeEach(() => repoMock.reset());

  const malformed = () =>
    paper({ questions: [null, { points: "x", sources: "nope" }, 5, { sources: [null, 3, {}] }] });

  it("إعادة التحقق تُرجع قضية «تعذّر التحقق» بدل أن ترمي", () => {
    expect(() => freshExamIssues(malformed())).not.toThrow();
    expect(freshExamIssues(malformed()).issues).toContain(UNVERIFIABLE_ISSUE);
  });

  it("الاعتماد على محتوى مشوّه → 409 بقضية التعذّر (لا 500 ولا اعتماد صامت)", async () => {
    seed(malformed());
    const res = await patch({ approve: true });
    expect(res.status).toBe(409);
    expect(((await res.json()) as { issues: string[] }).issues).toContain(UNVERIFIABLE_ISSUE);
  });

  it("التعديل على محتوى مشوّه يُرفض 400 بلا كتابة ولا نسخة (W11/C1: تحقق بنيوي قبل الحفظ)", async () => {
    seed(paper());
    const before = JSON.parse(JSON.stringify(saved())) as unknown;
    expect((await patch({ content: malformed() })).status).toBe(400);
    expect(saved()).toEqual(before);
  });
});

describe("وسم الطباعة لغير المعتمدة (صفحة /print) — D-1", () => {
  it("ورقة تحصيلي مولَّدة غير معتمدة (validated أو needs_review) → وسم", () => {
    expect(printDraftMark(paper())).toBe(UNAPPROVED_PRINT_MARK);
    expect(printDraftMark(paper128())).toBe(UNAPPROVED_PRINT_MARK);
  });

  it("المعتمدة → بلا وسم", () => {
    expect(printDraftMark(paper({ approval: { status: "approved", approvedAt: "2026-11-29T00:00:00Z" } }))).toBeNull();
  });

  it("اعتماد أُبطل بتعديل لاحق (approval=draft) → يعود الوسم", () => {
    expect(printDraftMark(paper({ approval: { status: "draft", approvedAt: "2026-11-29T00:00:00Z" } }))).toBe(UNAPPROVED_PRINT_MARK);
  });

  it("الأوراق القديمة بلا نسب والأنواع الأخرى لا تتأثر", () => {
    expect(printDraftMark({ kind: "exam", questions: [] })).toBeNull();
    expect(printDraftMark({ ...paper(), kind: "formative" })).toBeNull();
    expect(printDraftMark(null)).toBeNull();
  });
});

describe("الإقرار بنصّ القضية", () => {
  it("يُوحَّد الفراغ ولا يُقبل نص مختلف", () => {
    expect(unacknowledgedIssues(["أ  ب"], ["أ ب"])).toEqual([]);
    expect(unacknowledgedIssues(["أ ب"], ["جـ"])).toEqual(["أ ب"]);
    expect(unacknowledgedIssues(["أ ب"], undefined)).toEqual(["أ ب"]);
  });
});
