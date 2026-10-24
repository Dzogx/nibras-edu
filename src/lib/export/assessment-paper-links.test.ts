import { describe, expect, it } from "vitest";
import { assessmentPaperExportUrl } from "./assessment-paper-links";

describe("روابط تصدير ورقة الاختبار", () => {
  it("لا يطلب مسودة ولا مفتاحًا في نسخة التلميذ المعتمدة", () => {
    expect(assessmentPaperExportUrl("pdf", "paper-1", { draft: false, includeAnswerKey: false })).toBe(
      "/api/export/pdf/assessment/paper-1",
    );
  });

  it("يطلب مفتاح الإجابة صراحةً فقط في مسار مخوّل", () => {
    expect(assessmentPaperExportUrl("docx", "paper-1", { draft: false, includeAnswerKey: true })).toBe(
      "/api/export/docx/assessment/paper-1?answerKey=1",
    );
  });

  it("يحافظ على التعديل كمسودة بعد الحفظ ويشفّر معرّف المورد", () => {
    expect(assessmentPaperExportUrl("pdf", "paper/1", { draft: true, includeAnswerKey: true })).toBe(
      "/api/export/pdf/assessment/paper%2F1?draft=1&answerKey=1",
    );
  });

  it("يدعم DOCX وLaTeX بنفس خيارات المسودة والمفتاح", () => {
    for (const format of ["docx", "tex"] as const) {
      expect(assessmentPaperExportUrl(format, "paper-1", { draft: true, includeAnswerKey: false })).toBe(
        `/api/export/${format}/assessment/paper-1?draft=1`,
      );
    }
  });
});
