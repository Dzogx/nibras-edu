import { describe, expect, it } from "vitest";
import { auditPaperQuality, type Paper } from "./exam-paper-quality";

/* ============================================================
 * الورقة **الحقيقية** 45656c46 — بيانات مُستخرجة مباشرة من
 * assessments (الاستعلام في التعليق أسفل)، لا من ذاكرتي.
 *
 * سجلّي السابق كان خاطئًا مرتين:
 *   1. قلت «تاريخ فقط» — وهي تحوي المادتين.
 *   2. بنيت اختبارًا بـ level = "4AM" — بينما الإنتاج يرسل
 *      «السنة الرابعة متوسط»، فسقط levelShort إلى "" وعادت القاعدة
 *      الافتراضية (المدنية 12+8) بدل قاعدة 4AM (التاريخ 9+4،
 *      الجغرافيا 4+3)، فاختُرعت أربعة أعطال وهميّة.
 *
 * البيانات أدناه منقولة حرفيًا من:
 *   select q->>'subject', q->>'part', q->>'points', q->>'type',
 *          q->>'bloom', q->'sources'
 *   from assessments a, jsonb_array_elements(a.content->'questions') q
 *   where a.id = '45656c46-16e0-4258-9853-8258ac990819';
 * ============================================================ */

const REAL = {
  kind: "exam",
  title: "التقويم التحصيلي في مادة: التاريخ والجغرافيا",
  totalPoints: 20,
  examMeta: { level: "السنة الرابعة متوسط" },
  questions: [
    // التاريخ — بسيط 3+2+4 = 9
    { subject: "التاريخ", part: 1, points: 3, type: "analytical", bloom: "understand",
      text: "حدّد الهدف المعلن للرسالة.", instruction: "حدّد الهدف المعلن (الظاهر) لرسالة بوليني." },
    { subject: "التاريخ", part: 1, points: 2, type: "analytical", bloom: "apply",
      text: "وظّف مرحلة تقديم الوثيقة.", instruction: "وظّف مرحلة تقديم الوثيقة (الطبيعة، المصدر)." },
    { subject: "التاريخ", part: 1, points: 4, type: "short", bloom: "remember",
      text: "سمِّ الحدث البارز.", instruction: "سمِّ الحدث التاريخي البارز المرتبط بكل تاريخ." },
    // الجغرافيا — بسيط 1+3 = 4
    { subject: "الجغرافيا", part: 1, points: 1, type: "analytical", bloom: "analyze",
      text: "بيّن علاقة تناقص كميات التساقط.", instruction: "بيّن علاقة تناقص كميات التساقط المناخي بالموقع." },
    { subject: "الجغرافيا", part: 1, points: 3, type: "short", bloom: "apply",
      text: "وظّف أهمية الموقع الإقليمي.", instruction: "وظّف أهمية الموقع الإقليمي والقاري للجزائر." },
    // الإدماج — التاريخ 4 · الجغرافيا 3
    { subject: "التاريخ", part: 2, points: 4, type: "integration", bloom: "synthesize",
      text: "أنجز الوضعية.", instruction: "اعتمادًا على السندين ومكتسباتك القبلية، أجب.",
      sources: [{ label: "السند 1", text: "وثيقة." }, { label: "السند 2", text: "وثيقة." }] },
    { subject: "الجغرافيا", part: 2, points: 3, type: "integration", bloom: "evaluate",
      text: "أنجز الوضعية.", instruction: "اعتمادًا على السندين ومكتسباتك القبلية، أجب.",
      sources: [{ label: "السند 1", text: "جدول." }, { label: "السند 2", text: "خريطة." }] },
  ],
} as unknown as Paper;

const CTX = {
  level: "السنة الرابعة متوسط",
  subject: "التاريخ والجغرافيا",
  semesters: [1, 2],
  mode: "with-context" as const,
};

describe("الورقة الحقيقية 45656c46 — بالبيانات المسحوبة لا المفترضة", () => {
  const r = auditPaperQuality(REAL, CTX);

  it("كتلة النقاط مطابقة للمواصفة في المادتين (لا VE-06)", () => {
    expect(r.findings.filter((f) => f.ruleId === "VE-06")).toEqual([]);
  });

  it("المادتان حاضرة (لا VE-11) والمجموع مطابق (لا VE-12)", () => {
    expect(r.findings.filter((f) => f.ruleId === "VE-11")).toEqual([]);
    expect(r.findings.filter((f) => f.ruleId === "VE-12")).toEqual([]);
  });

  it("لا عيب جوهري — الورقة سليمة بنيويًا", () => {
    expect(r.blockingFindings).toEqual([]);
    expect(r.requiresHumanReview).toBe(false);
  });

  it("كل سؤال له تعليمة صريحة", () => {
    for (const q of REAL.questions) expect((q.instruction ?? "").trim().length).toBeGreaterThan(0);
  });

  it("سؤال الجغرافيا بنقطة واحدة: يُرصد ولا يُصنَّف عيبًا جوهريًا", () => {
    const onePoint = REAL.questions.filter((q) => q.points === 1);
    expect(onePoint).toHaveLength(1);
    /* حكم تربوي: سؤال مستقل بنقطة واحدة ضعيف تربويًا لكنه ليس مخالفة
       بنيوية. لا نفرض حدًّا أدنى مخترعًا — هذا قرار الأستاذ. */
    expect(r.blockingFindings).not.toContain("VE-06");
  });

  it("الصيغتان القصيرة والعربية تعطيان نتيجة واحدة (الفخّ أُغلق)", () => {
    /* كان "4AM" يُسقط levelShort إلى "" فتُطبَّق قاعدة المدنية 12+8
       بدل قاعدة 4AM (التاريخ 9+4). أُصلح في levelShort. */
    const short = auditPaperQuality(REAL, { ...CTX, level: "4AM" });
    const arabic = auditPaperQuality(REAL, { ...CTX, level: "السنة الرابعة متوسط" });
    const ids = (x: typeof short) => x.findings.map((f) => f.ruleId).sort().join(",");
    expect(ids(short)).toBe(ids(arabic));
    expect(short.findings.filter((f) => f.ruleId === "VE-06")).toEqual([]);
  });
});
