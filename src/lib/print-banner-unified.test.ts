import { describe, expect, it } from "vitest";
import {
  exportMarkingFor,
  printDraftMark,
  UNAPPROVED_PRINT_MARK,
} from "./document-lifecycle";

/* ============================================================
 * اختبارات انحدار RECOVERY-03 — دلالة الشريط الموحّد لصفحة الطباعة
 * (القرار الموثّق في NIBRAS-A1-RECOVERY-02، الحل الثالث):
 * - عنوان P0 الدقيق (printDraftMark) محفوظ متى انطبق على ورقة مولّدة
 *   غير معتمدة — دون إضعاف.
 * - وسم A1 الموحّد (exportMarkingFor بطلب مسودة) حاضر في الحالات
 *   نفسها وأوسع (NR/معدّلة/غير امتحانية) مع قضاياه.
 * - المعتمدة: لا عنوان ولا وسم (لا حجب غير مستحق).
 * ============================================================ */

const genValidated = {
  kind: "exam",
  provenance: { generator: "semester_exam", matchingStatus: "confirmed", sourceTitle: "x", confidence: 1 },
  validation: { state: "validated", checkedAt: "2026-01-01T00:00:00Z", issues: [] as string[], score: 100, checkedBy: "generator-pipeline" },
  approval: { status: "draft" },
};

const genNeedsReview = {
  ...genValidated,
  validation: {
    state: "needs_review",
    checkedAt: "2026-01-01T00:00:00Z",
    issues: ["مجموع النقاط 18 ≠ 20 المطلوبة"],
    score: 55,
  },
};

const genEditedAfterValidation = {
  ...genValidated,
  validation: { state: "draft", checkedAt: "2026-01-01T00:00:00Z", issues: [] as string[], score: 100 },
};

const genApproved = {
  ...genValidated,
  approval: { status: "approved", approvedAt: "2026-01-02T00:00:00Z" },
};

const nonExamNeedsReview = {
  kind: "lesson_plan",
  validation: {
    state: "needs_review",
    checkedAt: "2026-01-01T00:00:00Z",
    issues: ["سؤال بلا جواب"],
    score: 55,
  },
  provenance: { sourceTitle: "", matchingStatus: "unmatched", confidence: 0.2 },
};

describe("الشريط الموحّد — الحالتان معاً بلا فقد ولا تكرار دلالي", () => {
  it("ورقة مولّدة متحققة غير معتمدة: عنوان P0 الدقيق + وسم A1 واجب (قضايا فارغة)", () => {
    expect(printDraftMark(genValidated)).toBe(UNAPPROVED_PRINT_MARK);
    const m = exportMarkingFor(genValidated, true);
    expect(m.mode).toBe("draft");
    expect(m.showDraftBanner).toBe(true);
    expect(m.issues).toEqual([]);
  });

  it("ورقة مولّدة NR غير معتمدة: عنوان P0 + قضايا NR في الوسم الموحّد", () => {
    expect(printDraftMark(genNeedsReview)).toBe(UNAPPROVED_PRINT_MARK);
    const m = exportMarkingFor(genNeedsReview, true);
    expect(m.mode).toBe("draft");
    expect(m.showDraftBanner).toBe(true);
    expect(m.issues[0]).toContain("مجموع النقاط");
  });

  it("ورقة مولّدة عدّلها الأستاذ بعد التحقق: عنوان P0 + بوابة التحرير تحجب النهائي", () => {
    expect(printDraftMark(genEditedAfterValidation)).toBe(UNAPPROVED_PRINT_MARK);
    const draft = exportMarkingFor(genEditedAfterValidation, true);
    expect(draft.mode).toBe("draft");
    expect(draft.showDraftBanner).toBe(true);
    const blocked = exportMarkingFor(genEditedAfterValidation, false);
    expect(blocked.mode).toBe("none");
    expect(blocked.code).toBe("EDITED_NOT_REVALIDATED");
    expect(blocked.issues[0]).toContain("تعديل بعد التحقق");
  });

  it("ورقة مولّدة معتمدة من الأستاذ: لا عنوان P0 ولا وسم A1 (لا حجب غير مستحق)", () => {
    expect(printDraftMark(genApproved)).toBeNull();
    const m = exportMarkingFor(genApproved, true);
    expect(m.mode).toBe("final");
    expect(m.showDraftBanner).toBe(false);
  });

  it("وثيقة غير امتحانية NR: لا عنوان P0، ووسم A1 واجب مع القضايا", () => {
    expect(printDraftMark(nonExamNeedsReview)).toBeNull();
    const m = exportMarkingFor(nonExamNeedsReview, true);
    expect(m.mode).toBe("draft");
    expect(m.showDraftBanner).toBe(true);
    expect(m.issues).toContain("سؤال بلا جواب");
  });

  it("التصدير النهائي لغير المعتمدة المولّدة يبقى محجوباً ببوابة P0", () => {
    const blocked = exportMarkingFor(genValidated, false);
    expect(blocked.mode).toBe("none");
    expect(blocked.code).toBe("APPROVAL_REQUIRED_FOR_FINAL_EXPORT");
    expect(blocked.showDraftBanner).toBe(false);
  });
});
