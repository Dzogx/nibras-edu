import { describe, expect, it } from "vitest";
import {
  deriveValidationState,
  deriveDocumentStatus,
  checkExportGate,
  exportMarkingFor,
  needsDraftExportParam,
  wasMachineValidated,
  isTeacherApproved,
  requiresTeacherApprovalForFinal,
  printDraftMark,
  UNAPPROVED_PRINT_MARK,
  validationRecordSchema,
  MAX_VISIBLE_ISSUES,
  DRAFT_BANNER_TEXT,
  derivePaperSource,
  hasDemoGenerationMark,
} from "./document-lifecycle";

/* ============================================================
 * اختبارات دورة حياة الوثيقة (P2.1-B/C/D)
 * Generated → Validated / Needs Review → Teacher Approved → Exported
 * ============================================================ */

const validated = {
  validation: { state: "validated", checkedAt: "2026-01-01T00:00:00Z", issues: [], score: 100, checkedBy: "generator-pipeline" },
  provenance: { sourceTitle: "مذكرة رقم 48", matchingStatus: "confirmed", confidence: 0.95 },
};

const needsReview = {
  validation: {
    state: "needs_review",
    checkedAt: "2026-01-01T00:00:00Z",
    issues: ["مجموع النقاط 18 ≠ 20 المطلوبة", "سؤال بلا جواب", "الوضعية 2 — بلوم: تعارض واضح", "مشكلة رابعة", "مشكلة خامسة"],
    score: 55,
  },
  provenance: { sourceTitle: "", matchingStatus: "unmatched", confidence: 0.2 },
};

const legacyNeedsReview = {
  /* وثائق P0/P1: الإشارات القديمة بلا كائن validation مهيكل */
  needsReview: true,
  validationIssues: ["مجموع النقاط خاطئ"],
};

describe("اشتقاق الحالة — transition rules", () => {
  it("كائن validation مهيكل يُقرأ مباشرة", () => {
    expect(deriveValidationState(validated)).toBe("validated");
    expect(deriveValidationState(needsReview)).toBe("needs_review");
  });

  it("توافق خلفي: وثائق P0/P1 بإشارة needsReview تُقرأ needs_review", () => {
    expect(deriveValidationState(legacyNeedsReview)).toBe("needs_review");
  });

  it("بلا أي تحقق → مسودة (draft)", () => {
    expect(deriveValidationState({ title: "وثيقة" })).toBe("draft");
    expect(deriveValidationState(null)).toBe("draft");
  });

  it("wasMachineValidated / isTeacherApproved", () => {
    expect(wasMachineValidated(validated)).toBe(true);
    expect(wasMachineValidated({})).toBe(false);
    expect(isTeacherApproved({ approval: { status: "approved" } })).toBe(true);
    expect(isTeacherApproved(validated)).toBe(false);
  });

  it("مخطط سجل التحقق يرفض حالات مجهولة", () => {
    expect(validationRecordSchema.safeParse({ state: "magic", checkedAt: "x" }).success).toBe(false);
    expect(validationRecordSchema.safeParse({ state: "validated", checkedAt: "x" }).success).toBe(true);
  });
});

describe("عرض الحالة للواجهة — الأيقونات الثلاث المطلوبة", () => {
  it("⚠ يحتاج مراجعة — مع أهم القضايا فقط (بحد أقصى) وعدّاد البقية", () => {
    const view = deriveDocumentStatus(needsReview);
    expect(view.status).toBe("needs_review");
    expect(view.label).toContain("⚠");
    expect(view.label).toContain("مراجعة");
    expect(view.issues.length).toBe(MAX_VISIBLE_ISSUES);
    expect(view.moreIssues).toBe(2);
  });

  it("✓ متحقق آليًا — بانتظار اعتماد الأستاذ (لا تساوي الموافقة)", () => {
    const view = deriveDocumentStatus(validated);
    expect(view.status).toBe("validated");
    expect(view.label).toContain("متحقق آليًا");
    expect(view.hint).toContain("ليس موافقة");
  });

  it("✓ معتمد من الأستاذ — الموافقة النهائية", () => {
    const view = deriveDocumentStatus({ ...validated, approval: { status: "approved", approvedAt: "2026-02-01T00:00:00Z" } });
    expect(view.status).toBe("approved");
    expect(view.label).toContain("معتمد من الأستاذ");
  });

  it("✎ بانتظار اعتماد الأستاذ — مسودة بلا تحقق آلي", () => {
    const view = deriveDocumentStatus({ title: "وثيقة" });
    expect(view.status).toBe("awaiting");
    expect(view.label).toContain("بانتظار اعتماد");
  });

  it("اعتماد الأستاذ بعد المراجعة يتقدم في العرض — والقضايا تبقى مرئية للشفافية", () => {
    const view = deriveDocumentStatus({ ...needsReview, approval: { status: "approved" } });
    expect(view.status).toBe("approved");
    expect(view.label).toContain("معتمد من الأستاذ");
    /* الشفافية: قضايا التحقق لا تُخفى بعد الاعتماد */
    expect(view.issues.length).toBeGreaterThan(0);
  });
});

describe("عرض المصدر (Provenance) — بلا ادعاء استناد زائف", () => {
  it("confirmed → مستندة إلى المصدر", () => {
    const view = deriveDocumentStatus(validated);
    expect(view.provenance?.tone).toBe("confirmed");
    expect(view.provenance?.label).toContain("مستندة إلى");
    expect(view.provenance?.label).toContain("مذكرة رقم 48");
  });

  it("probable_needs_review → مرجع محتمل يُرجى التحقق منه", () => {
    const view = deriveDocumentStatus({
      provenance: { sourceTitle: "مذكرة مشابهة", matchingStatus: "probable_needs_review", confidence: 0.6 },
    });
    expect(view.provenance?.tone).toBe("probable");
    expect(view.provenance?.label).toContain("يُرجى التحقق");
  });

  it("unmatched → لا تُعرض كمستندة إلى مرجع رسمي إطلاقًا", () => {
    const view = deriveDocumentStatus({
      provenance: { matchingStatus: "unmatched", confidence: 0.2 },
    });
    expect(view.provenance?.tone).toBe("unmatched");
    expect(view.provenance?.label).toContain("غير مستندة");
    /* لا تحمل شارة الاستناد الرسمي الإيجابية */
    expect(view.provenance?.label).not.toContain("📚 مستندة إلى:");
  });
});

describe("بوابة التصدير — Needs Review لا يُصدَّر نهائية", () => {
  it("Needs Review → التصدير النهائي ممنوع (403 + سبب + قضايا)", () => {
    const gate = checkExportGate(needsReview);
    expect(gate.allowed).toBe(false);
    expect(gate.mode).toBe("none");
    expect(gate.httpStatus).toBe(403);
    expect(gate.code).toBe("NEEDS_REVIEW_EXPORT_BLOCKED");
    expect(gate.reason).toContain("تحتاج مراجعة");
    expect(gate.issues.length).toBeGreaterThan(0);
  });

  it("Needs Review + ?draft=1 → تصدير مسودة موسومة مسموح", () => {
    const gate = checkExportGate(needsReview, { draftRequested: true });
    expect(gate.allowed).toBe(true);
    expect(gate.mode).toBe("draft");
    expect(DRAFT_BANNER_TEXT).toContain("مسودة");
    expect(DRAFT_BANNER_TEXT).toContain("ليست وثيقة نهائية");
  });

  it("Validated → تصدير نهائي مسموح", () => {
    const gate = checkExportGate(validated);
    expect(gate.allowed).toBe(true);
    expect(gate.mode).toBe("final");
  });

  it("Teacher Approved → تصدير نهائي مسموح", () => {
    const gate = checkExportGate({ ...needsReview, approval: { status: "approved" } });
    /* اعتماد الأستاذ كلمته النهائية — لكن القضايا ما زالت تُعرض */
    expect(gate.allowed).toBe(true);
    expect(gate.mode).toBe("final");
  });

  it("توافق خلفي: وثائق P0/P1 القديمة (needsReview true) محجوبة أيضًا", () => {
    const gate = checkExportGate(legacyNeedsReview);
    expect(gate.allowed).toBe(false);
    expect(gate.httpStatus).toBe(403);
  });

  it("وثيقة بلا تحقق آلي (غير مولدة آليًا) → تمر", () => {
    const gate = checkExportGate({ title: "دفتر تنقيط" });
    expect(gate.allowed).toBe(true);
    expect(gate.mode).toBe("final");
  });
});

describe("needsReview persistence — الإشارة لا تضيع", () => {
  it("سجل التحقق يُخزَّن بحالته وقضاياه معًا", () => {
    const parsed = validationRecordSchema.parse(needsReview.validation);
    expect(parsed.state).toBe("needs_review");
    expect(parsed.issues.length).toBe(5);
    expect(parsed.checkedAt).toBeTruthy();
  });

  it("الحالة تبقى بعد أي اشتقاق متكرر (idempotent)", () => {
    expect(deriveValidationState(needsReview)).toBe("needs_review");
    expect(deriveValidationState({ ...needsReview })).toBe("needs_review");
    const edited = { ...needsReview, validation: { ...needsReview.validation!, state: "draft" as const } };
    expect(deriveValidationState(edited)).toBe("draft");
  });
});

describe("وسم الإخراج الموحد — exportMarkingFor (كل المنافذ)", () => {
  const editedAfterValidation = {
    ...validated,
    validation: { ...validated.validation, state: "draft" as const, issues: [] },
  };
  const approvedWithIssues = {
    ...needsReview,
    approval: { status: "approved", approvedAt: "2026-01-02T00:00:00Z" },
  };

  it("Needs Review + طلب مسودة → وسم مسودة واجب مع القضايا", () => {
    const m = exportMarkingFor(needsReview, true);
    expect(m.mode).toBe("draft");
    expect(m.showDraftBanner).toBe(true);
    expect(m.issues[0]).toContain("مجموع النقاط");
  });

  it("Needs Review بلا طلب مسودة → ممنوع (لا وسم مبرر)", () => {
    const m = exportMarkingFor(needsReview, false);
    expect(m.mode).toBe("none");
    expect(m.showDraftBanner).toBe(false);
    expect(m.code).toBe("NEEDS_REVIEW_EXPORT_BLOCKED");
  });

  it("معدّلة بعد التحقق + مسودة → وسم واجب؛ وبلا طلب → ممنوعة", () => {
    const draft = exportMarkingFor(editedAfterValidation, true);
    expect(draft.mode).toBe("draft");
    expect(draft.showDraftBanner).toBe(true);
    const blocked = exportMarkingFor(editedAfterValidation, false);
    expect(blocked.mode).toBe("none");
    expect(blocked.code).toBe("EDITED_NOT_REVALIDATED");
  });

  it("معتمدة من الأستاذ → نهائية بلا وسم حتى مع قضايا سابقة", () => {
    const m = exportMarkingFor(approvedWithIssues, true);
    expect(m.mode).toBe("final");
    expect(m.showDraftBanner).toBe(false);
  });

  it("متحققة آلياً → نهائية بلا وسم", () => {
    const m = exportMarkingFor(validated, true);
    expect(m.mode).toBe("final");
    expect(m.showDraftBanner).toBe(false);
  });

  it("تراثية بلا سجل تحقق → نهائية بلا وسم (لا كسر للسلوك الحالي)", () => {
    const m = exportMarkingFor({ title: "دفتر تنقيط" }, true);
    expect(m.mode).toBe("final");
    expect(m.showDraftBanner).toBe(false);
  });

  it("توافق خلفي P0/P1 (needsReview قديم) + مسودة → وسم واجب", () => {
    const m = exportMarkingFor(legacyNeedsReview, true);
    expect(m.mode).toBe("draft");
    expect(m.showDraftBanner).toBe(true);
  });
});

describe("معامل رابط المسودة للواجهة — needsDraftExportParam", () => {
  const edited = {
    validation: { state: "draft", checkedAt: "2026-01-01T00:00:00Z", issues: [], score: 90 },
  };
  const generatedExamUnapproved = {
    kind: "exam",
    provenance: { generator: "exam" },
    validation: { state: "validated", checkedAt: "2026-01-01T00:00:00Z", issues: [], score: 95 },
  };

  it("تحتاج مراجعة → المعامل لازم (وإلا خطأ بوابة خام)", () => {
    expect(needsDraftExportParam(needsReview)).toBe(true);
    expect(needsDraftExportParam(legacyNeedsReview)).toBe(true);
  });

  it("معدّلة بعد التحقق → المعامل لازم", () => {
    expect(needsDraftExportParam(edited)).toBe(true);
  });

  it("ورقة تحصيلية مولّدة بانتظار الاعتماد → المعامل لازم", () => {
    expect(needsDraftExportParam(generatedExamUnapproved)).toBe(true);
  });

  it("معتمدة من الأستاذ (حتى مع قضايا) → لا معامل إطلاقاً", () => {
    expect(needsDraftExportParam({ ...needsReview, approval: { status: "approved" } })).toBe(false);
    expect(needsDraftExportParam({ ...generatedExamUnapproved, approval: { status: "approved" } })).toBe(false);
  });

  it("متحقق آلياً غير تحصيلي / تراثية بلا سجل → لا معامل", () => {
    expect(needsDraftExportParam(validated)).toBe(false);
    expect(needsDraftExportParam({ title: "دفتر تنقيط" })).toBe(false);
    expect(needsDraftExportParam({ validation: { state: "generated", checkedAt: "2026-01-01T00:00:00Z" } })).toBe(false);
  });
});

/* ============================================================
 * W3 — الورقة الحتمية (detector) لا تتجاوز بوابة الاعتماد:
 * نظيفةً كانت أم قديمة بلا provenance، النهائي محجوب حتى الاعتماد،
 * والمسودة موسومة، والطباعة تحمل عنوان عدم الاعتماد.
 * ============================================================ */
describe("W3 — بوابة اعتماد ورقة detector", () => {
  const detectorStampedClean = {
    kind: "exam",
    paperSource: "detector",
    provenance: { generator: "detector", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" },
    approval: { status: "draft" },
  };
  const detectorOldClean = {
    kind: "exam",
    paperSource: "detector",
    approval: { status: "draft" },
  };
  const detectorNeedsReview = {
    kind: "exam",
    paperSource: "detector",
    provenance: { generator: "detector", model: "semester-paper-engine", generatedAt: "2026-01-01T00:00:00Z" },
    validation: {
      state: "needs_review",
      checkedAt: "2026-01-01T00:00:00Z",
      issues: ["الوضعية 1: سند بلا أصل موثق"],
      score: 60,
    },
    approval: { status: "draft" },
  };
  const approved = { status: "approved", approvedAt: "2026-01-02T00:00:00Z" };

  it("detector نظيفة غير معتمدة (مختومة) → النهائي ممنوع APPROVAL_REQUIRED", () => {
    const gate = checkExportGate(detectorStampedClean);
    expect(gate.allowed).toBe(false);
    expect(gate.code).toBe("APPROVAL_REQUIRED_FOR_FINAL_EXPORT");
    expect(gate.httpStatus).toBe(403);
  });

  it("detector نظيفة غير معتمدة → المسودة مسموحة موسومة ومعامل الرابط لازم", () => {
    const gate = checkExportGate(detectorStampedClean, { draftRequested: true });
    expect(gate.allowed).toBe(true);
    expect(gate.mode).toBe("draft");
    expect(exportMarkingFor(detectorStampedClean, true).showDraftBanner).toBe(true);
    expect(needsDraftExportParam(detectorStampedClean)).toBe(true);
  });

  it("detector نظيفة معتمدة → نهائي مسموح بلا وسم وبلا معامل", () => {
    const content = { ...detectorStampedClean, approval: approved };
    const gate = checkExportGate(content);
    expect(gate.allowed).toBe(true);
    expect(gate.mode).toBe("final");
    expect(needsDraftExportParam(content)).toBe(false);
  });

  it("detector قديمة بلا provenance (paperSource فقط) → النهائي ممنوع حتى الاعتماد", () => {
    const gate = checkExportGate(detectorOldClean);
    expect(gate.allowed).toBe(false);
    expect(gate.code).toBe("APPROVAL_REQUIRED_FOR_FINAL_EXPORT");
    expect(requiresTeacherApprovalForFinal(detectorOldClean)).toBe(true);
    expect(needsDraftExportParam(detectorOldClean)).toBe(true);
  });

  it("detector قديمة معتمدة → نهائي مسموح", () => {
    const gate = checkExportGate({ ...detectorOldClean, approval: approved });
    expect(gate.allowed).toBe(true);
    expect(gate.mode).toBe("final");
  });

  it("detector ذات قضايا مراجعة → النهائي ممنوع NEEDS_REVIEW والمسودة موسومة فقط", () => {
    const gate = checkExportGate(detectorNeedsReview);
    expect(gate.allowed).toBe(false);
    expect(gate.code).toBe("NEEDS_REVIEW_EXPORT_BLOCKED");
    const draft = checkExportGate(detectorNeedsReview, { draftRequested: true });
    expect(draft.allowed).toBe(true);
    expect(draft.mode).toBe("draft");
  });

  it("printDraftMark: detector غير معتمدة موسومة (جديدة وقديمة) والمعتمدة بلا وسم", () => {
    expect(printDraftMark(detectorStampedClean)).toBe(UNAPPROVED_PRINT_MARK);
    expect(printDraftMark(detectorOldClean)).toBe(UNAPPROVED_PRINT_MARK);
    expect(printDraftMark({ ...detectorStampedClean, approval: approved })).toBeNull();
  });

  it("حفظ سلوك pipeline: semester_exam غير معتمدة محجوبة نهائيًا ومعتمدة مسموحة", () => {
    const pipelineClean = {
      kind: "exam",
      provenance: { generator: "semester_exam", matchingStatus: "confirmed", sourceTitle: "x", confidence: 1 },
      validation: { state: "validated", checkedAt: "2026-01-01T00:00:00Z", issues: [], score: 100, checkedBy: "generator-pipeline" },
      approval: { status: "draft" },
    };
    expect(checkExportGate(pipelineClean).code).toBe("APPROVAL_REQUIRED_FOR_FINAL_EXPORT");
    const ok = checkExportGate({ ...pipelineClean, approval: approved });
    expect(ok.allowed).toBe(true);
    expect(ok.mode).toBe("final");
  });

  it("حد التراث: اختبار بلا أي علامة نسب يبقى بلا شرط اعتماد (لا تغيير على القديم الموثق)", () => {
    expect(requiresTeacherApprovalForFinal({ kind: "exam", approval: { status: "draft" } })).toBe(false);
  });
});

/* ============================================================
 * W2 — إفصاح مصدر الورقة: اشتقاق موحّد (خادم/واجهة) بين
 * detector / ai / demo، مع توافق الورق القديم:
 * - demo قديمة: meta_info.provider="demo" أو ملاحظة الوضع التجريبي
 *   بلا paperSource إطلاقًا — يجب أن تُقرأ demo لا ai.
 * - demo جديدة: paperSource="demo" صريح حتى لو حُذفت meta_info.
 * - ai قديمة: provenance.generator من pipeline بلا علامة demo.
 * - بلا أي علامة: null (يدوي/مجهول) — لا اختلاق مصدر.
 * ============================================================ */
describe("W2 — derivePaperSource / hasDemoGenerationMark", () => {
  const demoMeta = {
    provider: "demo",
    model: "template-engine-v1",
    note: "هذا المحتوى مولَّد في الوضع التجريبي (محرك القوالب المحلي بدون مزود ذكاء اصطناعي) — راجعه وعدّله قبل الاستعمال الصفي.",
  };

  it("ورقة demo قديمة (meta_info فقط، بلا paperSource) → demo", () => {
    const c = { kind: "exam", meta_info: demoMeta, provenance: { generator: "semester_exam", model: "template-engine-v1" } };
    expect(derivePaperSource(c)).toBe("demo");
    expect(hasDemoGenerationMark(c)).toBe(true);
  });

  it("ورقة demo بالختم الجديد paperSource=demo حتى بلا meta_info → demo", () => {
    const c = { kind: "exam", paperSource: "demo", meta_info: {} };
    expect(derivePaperSource(c)).toBe("demo");
    expect(hasDemoGenerationMark(c)).toBe(true);
  });

  it("ملاحظة الوضع التجريبي وحدها علامة demo (حتى لو غاب provider)", () => {
    const c = { kind: "exam", meta_info: { note: demoMeta.note } };
    expect(hasDemoGenerationMark(c)).toBe(true);
    expect(derivePaperSource(c)).toBe("demo");
  });

  it("ورقة ai صريحة بلا علامة demo → ai بلا وسم demo كاذب", () => {
    const c = { kind: "exam", paperSource: "ai", meta_info: { provider: "groq", model: "x" } };
    expect(derivePaperSource(c)).toBe("ai");
    expect(hasDemoGenerationMark(c)).toBe(false);
  });

  it("ورقة ai قديمة بـprovenance من pipeline وmeta_info فارغة → ai", () => {
    const c = { kind: "exam", meta_info: {}, provenance: { generator: "semester_exam", model: "gpt-x" } };
    expect(derivePaperSource(c)).toBe("ai");
    expect(hasDemoGenerationMark(c)).toBe(false);
  });

  it("detector مختومة أو قديمة تتقدم على أي قيمة ai مزوّرة في الكائن", () => {
    expect(derivePaperSource({ kind: "exam", paperSource: "detector", provenance: { generator: "detector" } })).toBe("detector");
    expect(derivePaperSource({ kind: "exam", paperSource: "ai", provenance: { generator: "detector" } })).toBe("detector");
    expect(derivePaperSource({ kind: "exam", paperSource: "detector" })).toBe("detector");
    expect(hasDemoGenerationMark({ kind: "exam", paperSource: "detector" })).toBe(false);
  });

  it("علامة demo تتقدم على paperSource=ai المزروع في كائن قديم (لا إخفاء للتجريبي)", () => {
    const c = { kind: "exam", paperSource: "ai", meta_info: demoMeta };
    expect(derivePaperSource(c)).toBe("demo");
  });

  it("تقويم تكويني: علامة demo عامة تُقرأ، لكن مصدر الورقة null (ليس ورقة امتحان)", () => {
    const c = { kind: "formative", meta_info: demoMeta };
    expect(hasDemoGenerationMark(c)).toBe(true);
    expect(derivePaperSource(c)).toBeNull();
  });

  it("بلا أي علامة نسب أو كائن فارغ → null / false (لا اختلاق لمصدر)", () => {
    expect(derivePaperSource({ kind: "exam", title: "يدوي" })).toBeNull();
    expect(derivePaperSource(null)).toBeNull();
    expect(derivePaperSource(undefined)).toBeNull();
    expect(hasDemoGenerationMark(null)).toBe(false);
    expect(hasDemoGenerationMark({ meta_info: { provider: "groq" } })).toBe(false);
  });
});
