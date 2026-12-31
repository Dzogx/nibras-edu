import { describe, expect, it, vi, beforeEach } from "vitest";
import { PATCH } from "./route";
import { buildDeterministicPaper } from "@/services/semester-paper-engine";
import { SITUATIONS } from "@/data/situations";
import type { TaughtSituation } from "@/prompts/semester-exam";
import { checkExportGate, printDraftMark, deriveDocumentStatus } from "@/lib/document-lifecycle";

/* ============================================================
 * W3 — اعتماد ورقة detector يمر بإعادة التحقق الصارمة الخادمية
 * (approval-revalidation) لا بالاعتماد العام الصامت — للنسخة
 * المختومة provenance وللقديمة الحاملة paperSource فقط.
 * ============================================================ */

type RawSituation = { title: string; integration?: boolean };

function officialSituations(levelShort: string, subjectId: string, semester: 1 | 2 | 3, subject: string): TaughtSituation[] {
  const tree = (SITUATIONS as unknown as Record<string, Record<string, Record<string, RawSituation[]>>>)[levelShort]?.[subjectId] ?? {};
  const segment = Object.keys(tree)[semester - 1] ?? "";
  return (tree[segment] ?? [])
    .filter((s) => !s.integration)
    .map((s) => ({ title: s.title, segment, subject, competency: "" }));
}

function detectorContent(stamped: boolean): Record<string, unknown> {
  const { paper } = buildDeterministicPaper({
    level: "السنة الرابعة متوسط",
    subject: "التاريخ",
    semester: 2,
    examKind: "semester",
    situations: officialSituations("4AM", "sub-hist", 2, "التاريخ"),
  });
  expect(paper).not.toBeNull();
  const p = paper!.paper;
  return {
    kind: "exam",
    title: p.title,
    instructions: "",
    questions: p.questions,
    totalPoints: p.totalPoints,
    durationMin: p.durationMin,
    examMeta: p.examMeta,
    situationsUsed: p.situationsUsed,
    notes: p.notes,
    approval: { status: "draft" },
    paperSource: "detector",
    ...(stamped
      ? { provenance: { generator: "detector", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" } }
      : {}),
  };
}

const state = vi.hoisted(() => ({
  resource: null as Record<string, unknown> | null,
  versions: [] as unknown[],
}));

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    getResource: async () => state.resource,
    addVersion: async (_u: string, _t: string, _id: string, content: unknown) => {
      state.versions.push(content);
    },
    updateResource: async (_u: string, _t: string, _id: string, patch: Record<string, unknown>) => {
      state.resource = { ...(state.resource as Record<string, unknown>), ...patch };
      return state.resource;
    },
  }),
}));

vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", fullName: "الأستاذ التجريبي" }),
}));

function patchRequest(body: unknown) {
  return { json: async () => body, headers: new Headers() } as unknown as Request;
}

const ctx = { params: Promise.resolve({ type: "assessment", id: "exam-1" }) };

async function approveOnce(body: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await PATCH(patchRequest(body), ctx);
  const text = await res.text();
  return { status: res.status, body: text ? (JSON.parse(text) as Record<string, unknown>) : {} };
}

beforeEach(() => {
  state.resource = null;
  state.versions = [];
});

describe("W3 — اعتماد detector عبر PATCH يعيد التحقق الصارم", () => {
  it("ورقة قديمة بلا provenance: اعتماد نظيف أو 409 إقرار ثم اعتماد — بإعادة تحقق خادمية دائمًا", async () => {
    state.resource = {
      id: "exam-1", userId: "u1", type: "assessment", kind: "exam",
      title: "اختبار", content: detectorContent(false), version: 1,
    };
    const first = await approveOnce({ approve: true });
    if (first.status === 409) {
      expect(first.body.code).toBe("NEEDS_REVIEW_ACK");
      const issues = first.body.issues as string[];
      expect(Array.isArray(issues)).toBe(true);
      const second = await approveOnce({ approve: true, acknowledgedIssues: issues });
      expect(second.status).toBe(200);
    } else {
      expect(first.status).toBe(200);
    }
    const content = (state.resource as { content: Record<string, { status: string }> }).content;
    expect(content.approval!.status).toBe("approved");
    const validation = content.validation as { checkedBy?: string } | undefined;
    expect(validation?.checkedBy).toBe("approval-revalidation");
  });

  it("ورقة مختومة provenance=detector: المسار الصارم نفسه", async () => {
    state.resource = {
      id: "exam-1", userId: "u1", type: "assessment", kind: "exam",
      title: "اختبار", content: detectorContent(true), version: 1,
    };
    const first = await approveOnce({ approve: true });
    if (first.status === 409) {
      expect(first.body.code).toBe("NEEDS_REVIEW_ACK");
      const issues = first.body.issues as string[];
      const second = await approveOnce({ approve: true, acknowledgedIssues: issues });
      expect(second.status).toBe(200);
    } else {
      expect(first.status).toBe(200);
    }
    const content = (state.resource as { content: Record<string, { status: string }> }).content;
    expect(content.approval!.status).toBe("approved");
    const validation = content.validation as { checkedBy?: string } | undefined;
    expect(validation?.checkedBy).toBe("approval-revalidation");
  });

  it("حفظ محرر لحالة قديمة بلا paperSource في الحمولة لا يُسقط وسم detector قبل الاعتماد", async () => {
    const original = detectorContent(false);
    state.resource = {
      id: "exam-1", userId: "u1", type: "assessment", kind: "exam",
      title: "اختبار", content: original, version: 1,
    };
    const { paperSource: _drop, ...editorLike } = original;
    const saved = await approveOnce({ content: editorLike });
    expect(saved.status).toBe(200);
    const afterSave = (state.resource as { content: Record<string, unknown> }).content;
    expect(afterSave.paperSource).toBe("detector");

    const first = await approveOnce({ approve: true });
    if (first.status === 409) {
      expect(first.body.code).toBe("NEEDS_REVIEW_ACK");
      const issues = first.body.issues as string[];
      const second = await approveOnce({ approve: true, acknowledgedIssues: issues });
      expect(second.status).toBe(200);
    } else {
      expect(first.status).toBe(200);
    }
    const content = (state.resource as { content: Record<string, unknown> }).content;
    expect((content.approval as { status: string }).status).toBe("approved");
    expect((content.validation as { checkedBy?: string }).checkedBy).toBe("approval-revalidation");
  });
});

/* ============================================================
 * B1 (NIBRAS-P1-W3-B1-FIX-01) — تزوير حقول الاعتماد عبر PATCH عادي
 * حقول النظام (approval / provenance / paperSource / kind) سلطتها
 * للخادم: تعديل المحتوى العادي لا يعتمد ولا يمحو/يبدّل علامات detector
 * ولا يغيّر التصنيف. الاعتماد النهائي عبر مسار approve الصريح فقط،
 * بعد إعادة التحقق الخادمية وإقرار القضايا حيث يلزم.
 * ============================================================ */

function storedContent(): Record<string, unknown> {
  return (state.resource as { content: Record<string, unknown> }).content;
}

function seedAssessment(content: Record<string, unknown>, kind = "exam") {
  state.resource = {
    id: "exam-1", userId: "u1", type: "assessment", kind,
    title: "اختبار", content, version: 1,
  };
}

async function approveStrict(): Promise<number> {
  const first = await approveOnce({ approve: true });
  if (first.status === 409) {
    expect(first.body.code).toBe("NEEDS_REVIEW_ACK");
    const issues = first.body.issues as string[];
    expect(Array.isArray(issues) && issues.length > 0).toBe(true);
    const second = await approveOnce({ approve: true, acknowledgedIssues: issues });
    expect(second.status).toBe(200);
    return second.status;
  }
  expect(first.status).toBe(200);
  return first.status;
}

describe("B1 — PATCH عادي لا يزوّر الاعتماد ولا علامات detector", () => {
  it("A: نسخة detector مختومة مسودة + approval={status:approved} في PATCH محتوى عادي → تبقى مسودة والتصدير النهائي ممنوع", async () => {
    const original = detectorContent(true);
    seedAssessment(original);
    const forged = {
      ...original,
      title: "معدّلة",
      approval: { status: "approved", approvedAt: "2026-01-01T00:00:00Z" },
    };
    const res = await approveOnce({ content: forged });
    expect(res.status).toBe(200);
    const after = storedContent();
    expect((after.approval as { status: string }).status).not.toBe("approved");
    expect(checkExportGate(after).allowed).toBe(false);
    expect(checkExportGate(after).mode).not.toBe("final");
    expect(printDraftMark(after)).not.toBeNull();
  });

  it("A: نسخة detector قديمة (paperSource فقط) + approval مزوّر → تبقى مسودة", async () => {
    const original = detectorContent(false);
    seedAssessment(original);
    const forged = {
      ...original,
      approval: { status: "approved", approvedAt: "2026-01-01T00:00:00Z" },
    };
    const res = await approveOnce({ content: forged });
    expect(res.status).toBe(200);
    expect((storedContent().approval as { status: string }).status).not.toBe("approved");
    expect(checkExportGate(storedContent()).allowed).toBe(false);
  });

  it("B: استبدال provenance.generator بـ exam و paperSource بـ ai → تُستعاد علامتا detector المخزّنتان", async () => {
    const original = detectorContent(true);
    seedAssessment(original);
    const forged = {
      ...original,
      title: "معدّلة",
      paperSource: "ai",
      provenance: { generator: "exam", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" },
    };
    const res = await approveOnce({ content: forged });
    expect(res.status).toBe(200);
    const after = storedContent();
    expect(after.paperSource).toBe("detector");
    expect((after.provenance as { generator: string }).generator).toBe("detector");
    expect(after.kind).toBe("exam");
  });

  it("B: ورقة قديمة — paperSource مستبدَل بـ ai وprovenance مزوّر بـ exam → يبقى paperSource=detector ولا يُقبل provenance العميل، والاعتماد الصارم لا يُتجاوَز", async () => {
    const original = detectorContent(false);
    seedAssessment(original);
    const forged = {
      ...original,
      paperSource: "ai",
      provenance: { generator: "exam", model: "x" },
    };
    const res = await approveOnce({ content: forged });
    expect(res.status).toBe(200);
    const after = storedContent();
    expect(after.paperSource).toBe("detector");
    expect((after.provenance as { generator?: string } | undefined)?.generator).not.toBe("exam");
    await approveStrict();
    const final = storedContent();
    expect((final.approval as { status: string }).status).toBe("approved");
    expect((final.validation as { checkedBy?: string }).checkedBy).toBe("approval-revalidation");
    expect(final.paperSource).toBe("detector");
  });

  it("B: حذف العلامتين من الحمولة لا يُسقطهما (استعادة من النسخة المخزّنة)", async () => {
    const original = detectorContent(true);
    seedAssessment(original);
    const { provenance: _p, paperSource: _s, ...stripped } = original;
    const res = await approveOnce({ content: { ...stripped, title: "معدّلة" } });
    expect(res.status).toBe(200);
    const after = storedContent();
    expect(after.paperSource).toBe("detector");
    expect((after.provenance as { generator: string }).generator).toBe("detector");
  });

  it("C: تغيير kind داخل المحتوى من exam إلى formative → التصنيف الخادمي exam يبقى وبوابة الاعتماد لا تسقط", async () => {
    const original = detectorContent(true);
    seedAssessment(original);
    const res = await approveOnce({ content: { ...original, kind: "formative", title: "معدّلة" } });
    expect(res.status).toBe(200);
    const after = storedContent();
    expect(after.kind).toBe("exam");
    expect(printDraftMark(after)).not.toBeNull();
    expect(checkExportGate(after).mode).not.toBe("final");
  });

  it("C: تغيير العمود الخارجي kind وحده إلى formative يُرفض ولا يتغير؛ kind الموافق يُقبل", async () => {
    seedAssessment(detectorContent(true));
    const rejected = await approveOnce({ kind: "formative" });
    expect(rejected.status).toBeGreaterThanOrEqual(400);
    expect((state.resource as { kind: string }).kind).toBe("exam");
    expect(storedContent().kind).toBe("exam");

    const accepted = await approveOnce({ kind: "exam" });
    expect(accepted.status).toBe(200);
    expect((state.resource as { kind: string }).kind).toBe("exam");
  });

  it("C: kind خارجي مخالف مع محتوى في الطلب نفسه يُرفض قبل أي تخزين", async () => {
    const original = detectorContent(true);
    seedAssessment(original);
    const res = await approveOnce({ kind: "formative", content: { ...original, title: "لا تُحفظ" } });
    expect(res.status).toBeGreaterThanOrEqual(400);
    expect(storedContent().title).toBe(original.title);
  });

  it("D: قضية مخزّنة — الاعتماد الصريح بلا إقرار يُرفض 409 ويبقى مسودة، ومع الإقرار بنصّها يُعتمد بإعادة تحقق خادمية", async () => {
    const original = detectorContent(true);
    const issue = "قضية اختبار مخزّنة تستلزم إقرار الأستاذ";
    seedAssessment({
      ...original,
      validation: { state: "needs_review", checkedAt: "2026-01-01T00:00:00Z", score: 50, issues: [issue], checkedBy: "generator-pipeline" },
      needsReview: true,
      validationIssues: [issue],
    });
    const first = await approveOnce({ approve: true });
    expect(first.status).toBe(409);
    expect(first.body.code).toBe("NEEDS_REVIEW_ACK");
    expect((storedContent().approval as { status: string }).status).not.toBe("approved");

    const acked = first.body.issues as string[];
    const second = await approveOnce({ approve: true, acknowledgedIssues: acked });
    expect(second.status).toBe(200);
    const after = storedContent();
    expect((after.approval as { status: string }).status).toBe("approved");
    expect((after.validation as { checkedBy?: string }).checkedBy).toBe("approval-revalidation");
  });

  it("D: بعد محاولة تزوير (اعتماد + علامات) يبقى الاعتماد الشرعي وحده — عبر approve الصريح وإعادة التحقق", async () => {
    const original = detectorContent(true);
    seedAssessment(original);
    const forgedSave = await approveOnce({
      content: {
        ...original,
        title: "معدّلة",
        kind: "formative",
        paperSource: "ai",
        provenance: { generator: "exam" },
        approval: { status: "approved", approvedAt: "2026-01-01T00:00:00Z" },
      },
    });
    expect(forgedSave.status).toBe(200);
    expect((storedContent().approval as { status: string }).status).not.toBe("approved");

    await approveStrict();
    const after = storedContent();
    expect((after.approval as { status: string }).status).toBe("approved");
    expect((after.validation as { checkedBy?: string }).checkedBy).toBe("approval-revalidation");
    expect(after.kind).toBe("exam");
    expect(after.paperSource).toBe("detector");
    expect((after.provenance as { generator: string }).generator).toBe("detector");
    expect(after.title).toBe("معدّلة");
  });

  it("E: ورقة pipeline (semester_exam) — تزوير approval في تعديل عادي يُنزَل مسودة، والاعتماد الصريح الصارم يبقى يعمل", async () => {
    const base = detectorContent(true);
    const pipeline = {
      ...base,
      provenance: { generator: "semester_exam", model: "t", generatedAt: "2026-01-01T00:00:00Z" },
    };
    seedAssessment(pipeline);
    const saved = await approveOnce({
      content: { ...pipeline, title: "معدّلة و pipeline", approval: { status: "approved", approvedAt: "2026-01-01T00:00:00Z" } },
    });
    expect(saved.status).toBe(200);
    let after = storedContent();
    expect((after.approval as { status: string }).status).not.toBe("approved");
    expect((after.provenance as { generator: string }).generator).toBe("semester_exam");

    await approveStrict();
    after = storedContent();
    expect((after.approval as { status: string }).status).toBe("approved");
    expect((after.validation as { checkedBy?: string }).checkedBy).toBe("approval-revalidation");
  });

  it("E: تقويم تكويني غير detector — التعديل العادي يعمل، approval المزوّر يُنزَل، والاعتماد الصريح العام يبقى يعمل", async () => {
    const formative = {
      kind: "formative",
      title: "تقويم تكويني",
      instructions: "",
      questions: [{ type: "short", text: "اذكر عاصمة الجزائر", points: 5 }],
      totalPoints: 5,
      durationMin: 20,
      approval: { status: "draft" },
    };
    seedAssessment(formative, "formative");

    const forgedSave = await approveOnce({
      content: { ...formative, title: "عنوان معدّل", approval: { status: "approved" } },
    });
    expect(forgedSave.status).toBe(200);
    expect(storedContent().title).toBe("عنوان معدّل");
    expect((storedContent().approval as { status: string }).status).not.toBe("approved");
    expect(storedContent().kind).toBe("formative");

    const approved = await approveOnce({ approve: true });
    expect(approved.status).toBe(200);
    expect((storedContent().approval as { status: string }).status).toBe("approved");
  });

  it("E: مورد من نوع آخر (lesson_plan) — تعديل المحتوى العادي يبقى يعمل", async () => {
    state.resource = {
      id: "exam-1", userId: "u1", type: "lesson_plan", kind: null,
      title: "مذكرة", content: { title: "مذكرة الدرس", approval: { status: "draft" } }, version: 1,
    };
    const lessonCtx = { params: Promise.resolve({ type: "lesson_plan", id: "exam-1" }) };
    const res = await PATCH(
      patchRequest({ content: { title: "مذكرة معدّلة", approval: { status: "approved" } } }),
      lessonCtx,
    );
    expect(res.status).toBe(200);
    expect(storedContent().title).toBe("مذكرة معدّلة");
    expect((storedContent().approval as { status: string }).status).not.toBe("approved");
  });
});

/* ============================================================
 * W2 — العميل لا يزوّر ولا يمحو إشارة مصدر الورقة عبر PATCH:
 * demo المخزّنة (صريحة أو قديمة بـmeta_info) لا تنقلب ai،
 * وورقة ai لا تُلبَس علامة demo زورًا.
 * ============================================================ */

const DEMO_NOTE_W2 =
  "هذا المحتوى مولَّد في الوضع التجريبي (محرك القوالب المحلي بدون مزود ذكاء اصطناعي) — راجعه وعدّله قبل الاستعمال الصفي.";

function demoExamContent(legacy: boolean): Record<string, unknown> {
  const base = detectorContent(false) as Record<string, unknown>;
  const { paperSource: _drop, ...rest } = base;
  return {
    ...rest,
    ...(legacy ? {} : { paperSource: "demo" }),
    provenance: { generator: "semester_exam", model: "template-engine-v1", generatedAt: "2026-01-01T00:00:00Z" },
    meta_info: { provider: "demo", model: "template-engine-v1", note: DEMO_NOTE_W2 },
  };
}

describe("W2 — PATCH لا يغيّر إشارة مصدر الورقة", () => {
  it("ورقة demo صريحة + paperSource=ai وmeta_info مزوّرة → تُستعاد علامتا demo المخزّنتان", async () => {
    seedAssessment(demoExamContent(false));
    const stored = storedContent();
    const res = await approveOnce({
      content: {
        ...stored,
        title: "معدّلة",
        paperSource: "ai",
        meta_info: { provider: "ai", model: "x", note: "محتوى حقيقي موثق" },
        provenance: { generator: "exam", model: "x" },
      },
    });
    expect(res.status).toBe(200);
    const after = storedContent();
    expect(after.paperSource).toBe("demo");
    const meta = after.meta_info as { provider?: string; note?: string };
    expect(meta.provider).toBe("demo");
    expect(meta.note).toContain("الوضع التجريبي");
    expect((after.provenance as { generator: string }).generator).toBe("semester_exam");
  });

  it("ورقة demo قديمة بلا paperSource + حذف meta_info وزرع ai → تُختم demo اشتقاقًا وتُستعاد الملاحظة", async () => {
    seedAssessment(demoExamContent(true));
    const stored = storedContent();
    expect(stored.paperSource).toBeUndefined();
    const res = await approveOnce({
      content: { ...stored, title: "معدّلة", paperSource: "ai", meta_info: {} },
    });
    expect(res.status).toBe(200);
    const after = storedContent();
    expect(after.paperSource).toBe("demo");
    const meta = after.meta_info as { provider?: string; note?: string };
    expect(meta.provider).toBe("demo");
    expect(meta.note).toContain("الوضع التجريبي");
  });

  it("ورقة ai + زرع علامة demo كاذبة عبر PATCH → لا تُقبل: تبقى ai بلا ملاحظة تجريبية", async () => {
    const base = detectorContent(false) as Record<string, unknown>;
    const { paperSource: _drop, ...rest } = base;
    seedAssessment({
      ...rest,
      paperSource: "ai",
      provenance: { generator: "semester_exam", model: "mock-model-1", generatedAt: "2026-01-01T00:00:00Z" },
      meta_info: { provider: "mock-provider", model: "mock-model-1" },
    });
    const stored = storedContent();
    const res = await approveOnce({
      content: {
        ...stored,
        title: "معدّلة",
        paperSource: "demo",
        meta_info: { provider: "demo", model: "template-engine-v1", note: DEMO_NOTE_W2 },
      },
    });
    expect(res.status).toBe(200);
    const after = storedContent();
    expect(after.paperSource).toBe("ai");
    const meta = after.meta_info as { provider?: string; note?: string };
    expect(meta.provider).not.toBe("demo");
    expect(meta.note ?? "").not.toContain("الوضع التجريبي");
  });
});

/* ============================================================
 * W11 — سلامة PATCH والاعتماد: التحقق البنيوي قبل الكتابة،
 * تصنيف الاعتماد من النسخة المخزنة لا من حقول العميل، وملكية
 * الخادم لحالة التحقق. عند الرفض: لا كتابة ولا نسخة ولا اعتماد.
 * ============================================================ */

function cloneContent(c: Record<string, unknown>): Record<string, unknown> {
  return JSON.parse(JSON.stringify(c)) as Record<string, unknown>;
}

function formativeW11(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    kind: "formative",
    title: "تقويم تكويني",
    instructions: "",
    questions: [{ type: "short", text: "اذكر عاصمة الجزائر", points: 5 }],
    totalPoints: 5,
    durationMin: 20,
    approval: { status: "draft" },
    ...extra,
  };
}

describe("W11 — تجاوز الاعتماد والتحقق البنيوي (C1/C2/C5)", () => {
  it("أسئلة فارغة في الحمولة نفسها مع approve:true → 400 بلا كتابة ولا نسخة ولا اعتماد", async () => {
    seedAssessment(detectorContent(true));
    const before = cloneContent(storedContent());
    const res = await approveOnce({
      content: { ...storedContent(), questions: [] },
      approve: true,
      acknowledgeGrounding: true,
    });
    expect(res.status).toBe(400);
    expect(state.versions).toHaveLength(0);
    expect(storedContent()).toEqual(before);
    expect((storedContent().approval as { status: string }).status).not.toBe("approved");
  });

  it("اعتماد فقط على مخزون أُفرغت أسئلته (lineage صارم مخزّن) → 400 بلا كتابة ولا نسخة", async () => {
    const c = detectorContent(true) as Record<string, unknown>;
    seedAssessment({ ...c, questions: [] });
    const before = cloneContent(storedContent());
    const res = await approveOnce({ approve: true, acknowledgeGrounding: true });
    expect(res.status).toBe(400);
    expect(state.versions).toHaveLength(0);
    expect(storedContent()).toEqual(before);
    expect((storedContent().approval as { status: string }).status).not.toBe("approved");
  });

  it("نوع الأسئلة مفسد (نص بدل مصفوفة) مع approve:true → 400 بلا كتابة ولا نسخة", async () => {
    seedAssessment(detectorContent(true));
    const before = cloneContent(storedContent());
    const res = await approveOnce({
      content: { ...storedContent(), questions: "nope" },
      approve: true,
      acknowledgeGrounding: true,
    });
    expect(res.status).toBe(400);
    expect(state.versions).toHaveLength(0);
    expect(storedContent()).toEqual(before);
  });

  it("محتوى غير كائني (null/نص/عدد/مصفوفة) → 400 بلا كتابة ولا نسخة", async () => {
    for (const bad of [null, "نص حر", 42, [1, 2, 3]]) {
      state.versions = [];
      seedAssessment(formativeW11(), "formative");
      const before = cloneContent(storedContent());
      const res = await approveOnce({ content: bad });
      expect(res.status).toBe(400);
      expect(state.versions).toHaveLength(0);
      expect(storedContent()).toEqual(before);
    }
  });

  it("بنية assessment غير مطابقة للمخطط (سؤال بلا نص) → 400 بلا كتابة ولا نسخة", async () => {
    seedAssessment(formativeW11(), "formative");
    const before = cloneContent(storedContent());
    const res = await approveOnce({
      content: { kind: "formative", questions: [{ type: "short" }] },
    });
    expect(res.status).toBe(400);
    expect(state.versions).toHaveLength(0);
    expect(storedContent()).toEqual(before);
  });

  it("زرع kind=formative وpaperSource=ai على ورقة قديمة بلا kind داخلي لا يُسقط المسار الصارم", async () => {
    const { kind: _dropKind, ...kindless } = detectorContent(true) as Record<string, unknown>;
    seedAssessment(kindless, "exam");
    const manipulated = { ...kindless, kind: "formative", paperSource: "ai" };
    const first = await approveOnce({ content: manipulated, approve: true });
    if (first.status === 409) {
      expect(first.body.code).toBe("NEEDS_REVIEW_ACK");
      const issues = first.body.issues as string[];
      const second = await approveOnce({ approve: true, acknowledgedIssues: issues });
      expect(second.status).toBe(200);
    } else {
      expect(first.status).toBe(200);
    }
    const after = storedContent();
    expect(after.kind).toBe("exam");
    expect(after.paperSource).toBe("detector");
    expect((after.provenance as { generator: string }).generator).toBe("detector");
    expect((after.approval as { status: string }).status).toBe("approved");
    expect((after.validation as { checkedBy?: string }).checkedBy).toBe("approval-revalidation");
  });
});

describe("W11 — ملكية الخادم لحالة التحقق (C3) والتصنيف/المصدر (C4/C6)", () => {
  it("validationIssues مخزنة بلا validation.state + زرع validated فارغ من العميل → لا شارة زائفة والقضية باقية", async () => {
    seedAssessment(
      formativeW11({ validationIssues: ["قضية حقيقية مخزنة"] }),
      "formative",
    );
    const res = await approveOnce({
      content: {
        ...storedContent(),
        validation: { state: "validated", score: 100, issues: [] },
      },
    });
    expect(res.status).toBe(200);
    const after = storedContent();
    expect((after.validation as { state?: string } | undefined)?.state).not.toBe("validated");
    const view = deriveDocumentStatus(after);
    expect(view.status).toBe("needs_review");
    expect(view.issues).toContain("قضية حقيقية مخزنة");
  });

  it("validation مخزنة بلا state (قضايا داخلها) + زرع validated/bloomAudit → تُستعاد حالة المخزون مسودة والقضية باقية", async () => {
    seedAssessment(
      formativeW11({ validation: { issues: ["قضية مخزنة داخل التحقق"], score: 40 } }),
      "formative",
    );
    const res = await approveOnce({
      content: {
        ...storedContent(),
        validation: { state: "validated", score: 100, issues: [], bloomAudit: [{ verdict: "match" }] },
      },
    });
    expect(res.status).toBe(200);
    const after = storedContent();
    const validation = after.validation as { state?: string; issues?: string[]; bloomAudit?: unknown };
    expect(validation.state).toBe("draft");
    expect(validation.issues).toContain("قضية مخزنة داخل التحقق");
    expect(validation.bloomAudit).toBeUndefined();
    expect(deriveDocumentStatus(after).issues).toContain("قضية مخزنة داخل التحقق");
  });

  it("meta_info.provider/model/note لا تُزوَّر على ورقة ai (حقول المخزون سلطوية)", async () => {
    seedAssessment(
      formativeW11({
        paperSource: "ai",
        meta_info: { provider: "ai-provider", model: "model-1", note: "ملاحظة المخزّن" },
      }),
      "formative",
    );
    const res = await approveOnce({
      content: {
        ...storedContent(),
        title: "معدّلة",
        meta_info: { provider: "openai", model: "evil-model", note: "evil" },
      },
    });
    expect(res.status).toBe(200);
    const meta = storedContent().meta_info as { provider?: string; model?: string; note?: string };
    expect(meta.provider).toBe("ai-provider");
    expect(meta.model).toBe("model-1");
    expect(meta.note).toBe("ملاحظة المخزّن");
  });
});

/* ============================================================
 * W11-FINAL-CORRECTION-02/A — التصنيف السلطوي والنسب الموثوق:
 * غياب kind من الموضعين أو تعارضه لا يُسقط الورقة الصارمة النسب
 * إلى المسار العام أبدًا.
 * ============================================================ */

function kindlessDetector(): Record<string, unknown> {
  const { kind: _dropKind, ...rest } = detectorContent(true) as Record<string, unknown>;
  return rest;
}

function seedKindlessBoth(content: Record<string, unknown>) {
  state.resource = {
    id: "exam-1", userId: "u1", type: "assessment", kind: null,
    title: "اختبار", content, version: 1,
  };
}

async function approveStrictFlow(firstBody: Record<string, unknown>): Promise<void> {
  const first = await approveOnce(firstBody);
  if (first.status === 409) {
    expect(first.body.code).toBe("NEEDS_REVIEW_ACK");
    const issues = first.body.issues as string[];
    const second = await approveOnce({ approve: true, acknowledgedIssues: issues });
    expect(second.status).toBe(200);
  } else {
    expect(first.status).toBe(200);
  }
}

describe("W11-FINAL/A — نسب صارم بلا kind وتعارض تصنيفي", () => {
  it("غياب kind من الموضعين + نسب detector + أسئلة فارغة + اعتماد → 400 بلا كتابة ولا نسخة ولا اعتماد", async () => {
    seedKindlessBoth({ ...kindlessDetector(), questions: [] });
    const before = cloneContent(storedContent());
    const res = await approveOnce({ approve: true, acknowledgeGrounding: true });
    expect(res.status).toBe(400);
    expect(state.versions).toHaveLength(0);
    expect(storedContent()).toEqual(before);
    expect((storedContent().approval as { status: string }).status).not.toBe("approved");
  });

  it("غياب kind من الموضعين + نسب detector + أسئلة سليمة → اعتماد بالمسار الصارم حصرًا ويُثبَّت kind=exam عند الكتابة", async () => {
    seedKindlessBoth(kindlessDetector());
    await approveStrictFlow({ approve: true });
    const after = storedContent();
    expect(after.kind).toBe("exam");
    expect((after.approval as { status: string }).status).toBe("approved");
    expect((after.validation as { checkedBy?: string }).checkedBy).toBe("approval-revalidation");
  });

  it("تعارض: content.kind=formative وعمود exam مع نسب detector → لا هبوط للمسار العام والفعال exam", async () => {
    seedAssessment({ ...detectorContent(true), kind: "formative" }, "exam");
    await approveStrictFlow({ content: { ...storedContent(), kind: "formative" }, approve: true });
    const after = storedContent();
    expect(after.kind).toBe("exam");
    expect((after.approval as { status: string }).status).toBe("approved");
    expect((after.validation as { checkedBy?: string }).checkedBy).toBe("approval-revalidation");
  });

  it("حمولة تحاول زرع formative/ai/provenance=exam على ورقة بلا kind مع نسب detector → لا تتجاوز القيم السلطوية والمسار الصارم", async () => {
    seedKindlessBoth(kindlessDetector());
    const manipulated = {
      ...kindlessDetector(),
      kind: "formative",
      paperSource: "ai",
      provenance: { generator: "exam", model: "evil" },
    };
    await approveStrictFlow({ content: manipulated, approve: true });
    const after = storedContent();
    expect(after.kind).toBe("exam");
    expect(after.paperSource).toBe("detector");
    expect((after.provenance as { generator: string }).generator).toBe("detector");
    expect((after.validation as { checkedBy?: string }).checkedBy).toBe("approval-revalidation");
  });
});
