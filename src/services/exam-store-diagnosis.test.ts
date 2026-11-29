import { describe, expect, it } from "vitest";
import { diagnoseStoredPaper, diagnoseAll, summarizeDiagnosis, diagnosisLines, type StoredPaper } from "./exam-store-diagnosis";

/* ============================================================
 * تشخيص الأوراق المخزَّنة (tgm156)
 *
 * الأرقام المرجعية من الإنتاج الفعلي (Supabase، 61 ورقة اختبار،
 * 2026-09-21 → 2026-11-29):
 *   بلا جدول تصنيف 58 · بلا دور قيمي في الجزء الأول 58 ·
 *   بلا شبكة تصحيح رقمية 53 · مجموع النقاط ≠ المعلن 0 ·
 *   مخزَّنة «متحقَّقة» والتدقيق يحجبها (VE-13) = 29 من 29.
 * الاختبارات هنا تُثبت أن الأداة تُنتج هذه الأحكام من الصفّ المخزَّن
 * نفسه — لا من مخرَج لحظي.
 * ============================================================ */

const bare = (over: Partial<StoredPaper> = {}): StoredPaper => ({
  id: "p1",
  title: "التقويم التحصيلي في مادة: التاريخ والجغرافيا",
  totalPoints: 20,
  durationMin: 90,
  storedState: "validated",
  questions: [
    { subject: "التاريخ", part: 1, type: "short", bloom: "remember", points: 9, instruction: "اذكر ثلاثة أحداث.", answer: "نوفمبر 1954." },
    { subject: "التاريخ", part: 2, type: "integration", bloom: "synthesize", points: 4, instruction: "حرّر فقرة من 8 أسطر.", answer: "منتوج." },
    { subject: "الجغرافيا", part: 1, type: "short", bloom: "remember", points: 4, instruction: "عرّف الموقع الفلكي.", answer: "بين دائرتي عرض." },
    { subject: "الجغرافيا", part: 2, type: "integration", bloom: "synthesize", points: 3, instruction: "حرّر فقرة من 6 أسطر.", answer: "منتوج." },
  ],
  ...over,
});

const rich = (over: Partial<StoredPaper> = {}): StoredPaper => ({
  id: "p2",
  title: "التقويم التحصيلي في مادة: التاريخ والجغرافيا",
  totalPoints: 20,
  storedState: "validated",
  questions: [
    { subject: "التاريخ", part: 1, type: "short", bloom: "remember", points: 4, instruction: "حدّد التواريخ.", answer: "1830 — «صحة المضمون: 4 ن»" },
    { subject: "التاريخ", part: 1, type: "matching", bloom: "understand", points: 4, instruction: "صنّف في الجدول.", answer: "تصنيف.", pairs: [
      { left: "أ", right: "فئة 1" }, { left: "ب", right: "فئة 2" }, { left: "ج", right: "فئة 1" },
    ] },
    { subject: "التاريخ", part: 1, type: "analytical", bloom: "evaluate", points: 1, instruction: "خذ موقفًا معلَّلًا.", answer: "موقف + مورد." },
    { subject: "التاريخ", part: 2, type: "integration", bloom: "synthesize", points: 4, instruction: "حرّر فقرة.", answer: "«الملاءمة: 2 ن + الاستعمال: 2 ن»" },
    { subject: "الجغرافيا", part: 1, type: "matching", bloom: "understand", points: 2, instruction: "صنّف الأقاليم.", answer: "جدول.", pairs: [
      { left: "التل", right: "تضاريس" }, { left: "الصحراء", right: "تضاريس" }, { left: "20%", right: "مساحة" },
    ] },
    { subject: "الجغرافيا", part: 1, type: "short", bloom: "understand", points: 2, instruction: "لخّص اتجاه السكان من الجدول.", answer: "«اتجاه: 2 ن»" },
    { subject: "الجغرافيا", part: 2, type: "integration", bloom: "synthesize", points: 3, instruction: "حرّر فقرة.", answer: "«الملاءمة: 2 ن + الانسجام: 1 ن»" },
  ],
  ...over,
});

describe("تشخيص ورقة مخزَّنة", () => {
  it("الورقة الخالية من البنية: تُرصد (لا جدول، لا قيمي، لا شبكة)", () => {
    const row = diagnoseStoredPaper(bare());
    expect(row.tables).toBe(0);
    expect(row.valuesInPart1).toBe(0);
    expect(row.hasNumericGrid).toBe(false);
    expect(row.verdict).toBe("blocked");
    expect(row.blocking).toContain("VE-13");
  });

  it("مخزَّنة «متحقَّقة آليًا» والتدقيق يحجبها ⇒ تناقض معلن، لا صمت", () => {
    const row = diagnoseStoredPaper(bare({ storedState: "validated" }));
    expect(row.storedState).toBe("validated");
    expect(row.agreesWithStored).toBe(false);
    const s = summarizeDiagnosis([row]);
    expect(s.validatedButBlocked).toBe(1);
  });

  it("الورقة الكاملة البنية: سليمة، وشبكتها الرقمية مقروءة", () => {
    const row = diagnoseStoredPaper(rich());
    expect(row.tables).toBe(2);
    expect(row.valuesInPart1).toBe(1);
    expect(row.hasNumericGrid).toBe(true);
    expect(row.verdict).toBe("clean");
    expect(row.blocking).toEqual([]);
    expect(row.agreesWithStored).toBe(true);
  });

  it("مجموع النقاط يُحسب من الأسئلة لا من الترويسة", () => {
    const row = diagnoseStoredPaper(
      bare({
        totalPoints: 20,
        questions: [
          { subject: "التاريخ", part: 1, type: "short", bloom: "remember", points: 5, instruction: "اذكر.", answer: "…" },
        ],
      }),
    );
    expect(row.pointsSum).toBe(5);
    expect(row.pointsMatch).toBe(false);
  });

  it("شبكة رقمية موجودة لكن مجموعها ≠ علامة السؤال ⇒ محجوبة (VE-05)", () => {
    const row = diagnoseStoredPaper(
      rich({
        questions: rich().questions.map((q, i) => (i === 3 ? { ...q, answer: "«الملاءمة: 2 ن»" } : q)),
      }),
    );
    expect(row.hasNumericGrid).toBe(true);
    expect(row.verdict).toBe("blocked");
    expect(row.blocking).toContain("VE-05");
  });

  it("جداول بأزواج ناقصة لا تُحتسب جدول تصنيف", () => {
    const row = diagnoseStoredPaper(
      bare({
        questions: [
          { subject: "التاريخ", part: 1, type: "matching", bloom: "understand", points: 4, instruction: "صنّف.", answer: "…", pairs: [{ left: "أ", right: "1" }, { left: "", right: "" }] },
        ],
      }),
    );
    expect(row.tables).toBe(0);
  });
});

describe("تجميع التشخيص", () => {
  it("الأعداد والنِسب كما تُعرض", () => {
    const s = summarizeDiagnosis([diagnoseStoredPaper(bare()), diagnoseStoredPaper(rich())]);
    expect(s.papers).toBe(2);
    expect(s.withoutTable).toBe(1);
    expect(s.withoutValuesInPart1).toBe(1);
    expect(s.withoutNumericGrid).toBe(1);
    expect(s.pointsMismatch).toBe(0);
    const lines = diagnosisLines(s);
    expect(lines[0]).toContain("2");
    expect(lines.join(" ")).toContain("50%");
  });

  it("عنوان بلا مستوى ⇒ يُعلن الافتراض ولا يُخفيه (VE-13 على غير ورقتها)", () => {
    const row = diagnoseStoredPaper(bare({ title: "التقويم التحصيلي" }));
    expect(row.levelFromTitle).toBe(false);
    const s = summarizeDiagnosis([row]);
    expect(s.assumedLevel).toBe(1);
    expect(diagnosisLines(s).join(" ")).toContain("افتراض");
  });

  it("عنوان بمستوى صريح ⇒ لا افتراض", () => {
    const row = diagnoseStoredPaper(bare({ title: "التقويم التحصيلي — السنة الثانية متوسط" }));
    expect(row.levelFromTitle).toBe(true);
  });

  it("diagnoseAll يمرّ على كل ورقة ويُبقي الترتيب", () => {
    const rows = diagnoseAll([bare({ id: "a" }), rich(), bare({ id: "c" })]);
    expect(rows.map((r) => r.id)).toEqual(["a", "p2", "c"]);
  });
});
