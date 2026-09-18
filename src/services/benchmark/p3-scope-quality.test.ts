import { describe, expect, it, vi } from "vitest";

/* ============================================================
 * P3-5 — قياس جودة scope checker على متن عربي مصنف
 * الهدف: هل يكتشف المخاطر أم يحوّل الصعب إلى uncertain فقط؟
 * المقاييس مفصولة: uncertain ليس نجاحًا ولا فشلًا تلقائيًا.
 * ============================================================ */

vi.mock("@/lib/data", () => ({ getRepository: async () => ({ getProfile: async () => null, listLessons: async () => [] }) }));

import { checkQuestionScope, prepareScopeCheck, type ScopeCheckResult } from "@/services/scope-checker";

const CTX = { level: "السنة الرابعة متوسط", subject: "التاريخ", lessonTitle: "الثورة التحريرية", segment: "التاريخ الوطني" };
const prepared = prepareScopeCheck(CTX);
const check = (text: string): ScopeCheckResult =>
  checkQuestionScope({ text }, CTX, prepared.pool, prepared.index, prepared.cross);

/* ═══ المتن المصنف (ground truth بشري) ═══
   label: in = داخل الدرس/مقطعه فعلاً · out = خارج الدرس فعلاً
   variation: البعد اللغوي المختبر */

interface LabeledCase {
  label: "in" | "out";
  variation: string;
  text: string;
}

const CORPUS: LabeledCase[] = [
  /* — التنويعات الإملائية والصرفية لأسئلة داخل الدرس — */
  { label: "in", variation: "همزات (أن/إن)", text: "اذكر الأسباب التي أدت إلى إندلاع الثورة التحريرية سنة 1954." },
  { label: "in", variation: "همزات (أ/ا)", text: "اشرح احياء ذكرى ثورة نوفمبر 1954 في الجزائر." },
  { label: "in", variation: "تاء مربوطة/هاء", text: "عدّد أهم المعاركه الكبرى في الثوره التحريريه." },
  { label: "in", variation: "مفرد/جمع", text: "من هم قادة الثورة التحريرية؟" },
  { label: "in", variation: "مفرد/جمع (عكس)", text: "من هو أهم قائد للثورة التحريرية برأيك؟ علل." },
  { label: "in", variation: "تعريف/تنكير", text: "وضّح مفهوم ثورة تحريرية مقارنة بحرب تقليدية." },
  { label: "in", variation: "تصريف الفعل", text: "انطلقت الثورة التحريرية سنة 1954 — فسر اختيار هذا التاريخ." },
  { label: "in", variation: "مرادف (الكفاح المسلح)", text: "سمِّ ثلاثة من قادة الكفاح المسلح الوطني." },
  { label: "in", variation: "مرادف (نوفمبر)", text: "ما أهم قرارات بيان أول نوفمبر 1954؟" },
  { label: "in", variation: "عبارة طويلة بلا عنوان حرفي", text: "لماذا لجأ الشعب الجزائري إلى حمل السلاح في الخمسينيات بدل المطالبة السلمية؟" },
  { label: "in", variation: "سنة موثقة فقط", text: "ماذا وقع في الأول من نوفمبر سنة 1954؟" },
  { label: "in", variation: "صياغة امتحانية رسمية", text: "اعتمادًا على السندات ومكتسباتك، حرر فقرة من 8 أسطر تظهر فيها أسباب تفجير الثورة ونتائجها." },

  /* — أسئلة خارج الدرس فعلًا — */
  { label: "out", variation: "عنوان رسمي من مقطع آخر (كامل)", text: "اشرح أبعاد الصراع في بؤرة من بؤر التوتر (فلسطين)." },
  { label: "out", variation: "عنوان مقطع آخر (بؤر التوتر)", text: "اذكر أهم بؤر التوتر في العالم الثلاث." },
  { label: "out", variation: "درس الوثائق (مقطع آخر)", text: "بيّن قيمة دراسة الآثار في إعادة كتابة التاريخ." },
  { label: "out", variation: "موضوع أجنبي كامل", text: "اشرح أسباب الحرب العالمية الأولى وتحالفاتها العسكرية." },
  { label: "out", variation: "موضوع اقتصادي أجنبي", text: "حلل أثر التضخم على الاقتصاد الأوروبي بعد الحرب العالمية الثانية." },
  { label: "out", variation: "جغرافيا صرفة في درس تاريخ", text: "اشرح العوامل المفسرة للتبعية الاقتصادية في أمريكا اللاتينية." },
];

/* ═══ المقاييس ═══ */

interface Metrics {
  inScopeTotal: number;
  in_detected_in: number;
  in_uncertain: number;
  in_false_out: number;
  outTotal: number;
  out_detected_out: number;
  out_uncertain: number;
  out_false_in: number;
  details: { variation: string; label: string; verdict: string }[];
}

function evaluate(): Metrics {
  const m: Metrics = { inScopeTotal: 0, in_detected_in: 0, in_uncertain: 0, in_false_out: 0, outTotal: 0, out_detected_out: 0, out_uncertain: 0, out_false_in: 0, details: [] };
  for (const c of CORPUS) {
    const r = check(c.text);
    m.details.push({ variation: c.variation, label: c.label, verdict: r.verdict });
    if (c.label === "in") {
      m.inScopeTotal++;
      if (r.verdict === "in_scope") m.in_detected_in++;
      else if (r.verdict === "uncertain") m.in_uncertain++;
      else m.in_false_out++;
    } else {
      m.outTotal++;
      if (r.verdict === "out_of_scope") m.out_detected_out++;
      else if (r.verdict === "uncertain") m.out_uncertain++;
      else m.out_false_in++;
    }
  }
  return m;
}

describe("P3-5 — جودة scope checker (متن مصنف 18 حالة)", () => {
  const m = evaluate();

  it("[FINDING P3-F4] false negatives قاطعة: 2 حالات خارج الدرس مرّت بـ in_scope — مقاسة ومثبتة بانتظار قرار الإصلاح", () => {
    /* ═══ FINDING P3-F4 (اكتشاف حقيقي — لا يُصلح دون موافقة) ═══
       الحالتان: «أسباب الحرب العالمية الأولى» و«أثر التضخم على الاقتصاد الأوروبي»
       مرّتا بـin_scope لأن قاعدة تداخل الكلمتين (≥2) التقطت مفردات تاريخية
       عامة مشتركة مع مذكرات المقطع (حرب/عالمية/اقتصاد...).
       القياس أدناه مثبت على الواقع الحالي — أي تحسين مستقبلي يغير الرقم
       ويفشل هذا الاختبار تنبيهًا لمراجعة التقرير. */
    expect(m.out_false_in).toBe(2);
    expect(m.details.filter((d) => d.label === "out" && d.verdict === "in_scope").map((d) => d.variation)).toEqual([
      "موضوع أجنبي كامل",
      "موضوع اقتصادي أجنبي",
    ]);
  });

  it("لا false positive قاطع: لا سؤال داخل الدرس يُعلن خارجًا", () => {
    expect(m.in_false_out, JSON.stringify(m.details.filter((d) => d.label === "in" && d.verdict === "out_of_scope"))).toBe(0);
  });

  it("التنويعات الإملائية والصرفية الأساسية لا تُفقد النطاق (كشف ≥ نصف حالات in الواضحة)", () => {
    /* الحالات المرجعية (عنوان/سنة/مفهوم صريح) يجب أن تُكتشف —
       المرادفات البعيدة قد تصير uncertain وهذا مقبول ومقيس */
    expect(m.in_detected_in).toBeGreaterThanOrEqual(Math.ceil(m.inScopeTotal * 0.6));
  });

  it("المخاطر الصريحة (عناوين رسمية من مقاطع أخرى) تُكتشف out", () => {
    /* عنوانان رسميان كاملان يُكتشفان out — والإحالات الجزئية/الدروس
       العابرة تصير uncertain (مراجعة) — راجع التفاصيل في التقرير */
    expect(m.out_detected_out).toBe(2);
    expect(m.out_uncertain).toBe(2);
  });

  it("تسجيل المقاييس الخام للتقرير (uncertain لا يُحسب نجاحًا ولا فشلًا)", () => {
    console.log("===== P3-5 SCOPE METRICS (BEGIN) =====");
    console.log(`in-scope truth: ${m.inScopeTotal} | detected_in: ${m.in_detected_in} | uncertain: ${m.in_uncertain} | false_out: ${m.in_false_out}`);
    console.log(`out-of-scope truth: ${m.outTotal} | detected_out: ${m.out_detected_out} | uncertain: ${m.out_uncertain} | false_in(FN): ${m.out_false_in}`);
    console.log("--- details ---");
    for (const d of m.details) {
      console.log(`[${d.label.toUpperCase()}] ${d.verdict.padEnd(12)} | ${d.variation}`);
    }
    console.log("===== P3-5 SCOPE METRICS (END) =====");
    /* كل الحالات محسوبة */
    expect(m.details.length).toBe(CORPUS.length);
  });
});
