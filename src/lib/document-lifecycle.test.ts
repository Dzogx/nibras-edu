import { describe, expect, it } from "vitest";
import {
  deriveValidationState,
  deriveDocumentStatus,
  checkExportGate,
  wasMachineValidated,
  isTeacherApproved,
  validationRecordSchema,
  MAX_VISIBLE_ISSUES,
  DRAFT_BANNER_TEXT,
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
