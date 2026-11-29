import { describe, expect, it } from "vitest";
import { generateDemoData } from "./demo-engine";
import { auditPaperQuality, type Paper, type PaperContext } from "@/services/exam-paper-quality";
import type { AssessmentContent } from "@/schemas/assessment";

/* ============================================================
 * عيّنة التربية المدنية 4م — إغلاق فراغات الورقة (2026-10-17)
 *
 * ما رُصد في العيّنة الحقيقية قبل الإصلاح:
 *   • الوضعية 1: «عرّف «دور النقابات…» و«دور النقابات…»» — المصطلح نفسه مرتين،
 *     لأن مرشِّح الوضعيات الشقيقة كان يستثني عنوان الوضعية بينما `t` عنوان الورقة.
 *   • الوضعية 4: «يوظّف مضمون «»، مع تعليلين» — علامتا تنصيص متلاصقتان
 *     بمصطلح فارغ، وتكرار المطلب في `text` و`instruction`.
 *   • الوضعية 3: الجدول بثلاث خانات فيها عنصر مكرَّر.
 *   • ورقة بلا `unit`: العبارات تنتهي بـ«مقطع «»».
 *
 * القاعدة الملزمة: الورقة لا تُطبع بفراغ في وسط السؤال، ولا بعنصر مكرَّر
 * داخل جدول تصنيف (وإلا صار «التصنيف» مطابقةً بالترتيب).
 * ============================================================ */

const LEVEL = "السنة الرابعة متوسط";
const SUBJECT = "التربية المدنية";

function civicsPaper(unit: string, sequence: string): AssessmentContent {
  return generateDemoData("assessment", {
    meta: { country: "الجزائر", subject: SUBJECT, level: LEVEL, unit, sequence, title: "" },
    options: {
      kind: "exam",
      questionCount: 6,
      totalPoints: 20,
      difficulty: "medium",
      durationMin: 60,
      bloom: "understand",
      types: [],
    },
  }) as AssessmentContent;
}

const TEXTS = (p: AssessmentContent): [string, string][] =>
  p.questions.flatMap((q, i): [string, string][] => [
    [`س${i + 1}.text`, q.text ?? ""],
    [`س${i + 1}.instruction`, q.instruction ?? ""],
    [`س${i + 1}.answer`, q.answer ?? ""],
  ]);

describe("عيّنة المدنية — لا فراغ ولا تكرار", () => {
  for (const [unit, sequence] of [
    ["الحياة المدنية", "حقوق الإنسان"],
    ["", ""],
    ["مقطع الحياة الديمقراطية ومؤسسات الجمهورية", ""],
  ] as [string, string][]) {
    it(`وحدة «${unit || "بلا وحدة"}»: لا «» فارغة ولا مصطلح مكرَّر`, () => {
      const paper = civicsPaper(unit, sequence);

      for (const [where, text] of TEXTS(paper)) {
        expect(text, `${where}: علامتا تنصيص فارغتان`).not.toMatch(/«\s*»/);
        expect(text, `${where}: مقطع بلا اسم`).not.toMatch(/مقطع\s*«\s*»/);
        expect(text.trim().length, `${where}: نص فارغ`).toBeGreaterThan(0);
      }

      /* جدول التصنيف: ثلاثة عناصر مختلفة — لا مطابقة بالترتيب */
      const table = paper.questions.find((q) => q.type === "matching");
      expect(table, "لا جدول تصنيف").toBeTruthy();
      const lefts = (table!.pairs ?? []).map((p) => p.left!.trim());
      expect(lefts).toHaveLength(3);
      expect(new Set(lefts).size, `عناصر مكرَّرة في الجدول: ${lefts.join(" | ")}`).toBe(3);

      /* المصطلحان في الوضعية 1 مختلفان */
      const first = paper.questions[0]!.text ?? "";
      const quoted = [...first.matchAll(/«([^»]*)»/g)].map((m) => m[1]);
      if (quoted.length === 2) expect(quoted[0]).not.toBe(quoted[1]);

      /* الإدماج: نص توجيهي وتعليمة، لا حقل فارغ */
      const int = paper.questions.find((q) => q.type === "integration")!;
      expect((int.text ?? "").length).toBeGreaterThan(20);
      expect((int.instruction ?? int.text ?? "").length).toBeGreaterThan(10);
    });
  }

  it("الورقة تمرّ التدقيق البنيوي VE-13 بلا عيب حاجز", () => {
    const paper = civicsPaper("الحياة المدنية", "حقوق الإنسان");
    const report = auditPaperQuality(paper as unknown as Paper, {
      level: LEVEL,
      subject: SUBJECT,
      semesters: [1],
      mode: "paper-only",
      expectStructuralRoles: true,
    } satisfies PaperContext);
    expect(report.blockingFindings).toEqual([]);
    expect(report.checks.find((c) => c.ruleId === "VE-13")!.pass).toBe(true);
    expect(paper.questions.reduce((n, q) => n + q.points, 0)).toBe(20);
  });
});
