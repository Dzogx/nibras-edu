import fs from "node:fs";
const LOG = JSON.parse(fs.readFileSync("/home/user/.fv-log.json", "utf-8"));
for (const [name, T] of Object.entries(LOG.teachers)) {
  const d1 = T.day1, d2 = T.day2, d3 = T.day3;
  const t7 = d3[0];
  const times = Object.fromEntries([...d1, ...d2, ...d3].map(t => [t.task, t.duration_s]));
  const total = +Object.values(times).reduce((a, b) => a + b, 0).toFixed(1);
  T.times = { ...times, total };
  T.context_reentry = { derived_state_reentry: 0, context_selection_per_lesson: 4, note: "اختيار السياق (مستوى/مادة/مقطع/وضعية) مطلوب لكل حصة بتصميم المنتج؛ أي حالة مشتقة (نتائج/معيار/معالجة) لم يُعد إدخالها أبدًا" };
  T.trust = [
    { output: "Lesson", score: 4, comment: "بنية رسمية وسندات حقيقية؛ مراجعة بشرية سريعة لازمة للصياغة" },
    { output: "Assessment", score: 3, comment: "أسئلة مولدة تناسب الوضعية لكنها تحتاج مراجعة معلم دائمًا" },
    { output: "Diagnosis", score: 4, comment: "المتوسطات مطابقة لحساب يدوي من نفس الأوراق" },
    { output: "Remediation", score: 4, comment: "تستهدف المعيار المحسوب وتحمل معرفاته" },
    { output: "NextLesson", score: 4, comment: "وصلت محملة بمعالجة الأمس دون أن أطلب" },
  ];
  T.questions = {
    q1_biggest_saving: `T6+T7 (${times.T6_get_remediation}s+${times.T7_next_lesson}s): التشخيص والمعالجة والحصة التالية جاءت محملة بالحالة السابقة بلا إعادة إدخال`,
    q2_recalled_not_reentered: `continuity.prevRemediationId=${(t7.continuity?.prevRemediationId || "").slice(0, 8)} والمعيار «${t7.continuity?.weakestCriterion}» استُرجعا من المخزن`,
    q3_reexplain_context: "لا للحالة المشتقة؛ نعم لاختيار رباعية السياق لكل حصة (تصميم المنتج)",
    q4_next_built_on_previous: t7.continuity_matches_previous_remediation ? "نعم — معرف المعالجة السابقة داخل الحصة الجديدة وهدف تعزيز باسم المعيار" : "لا",
    q5_outside_nibras: "إدخال أسماء التلاميذ الحقيقيين دفعة واحدة (لا استيراد سجل)، والطباعة والتوقيع الورقي، ومقارنة زمنية يدوية خارج النظام",
    q6_if_gone: "إعادة حساب متوسطات المعايير يدويًا من الأوراق، وإعادة بناء سياق الحصة التالية من الذاكرة الشخصية",
    q7_least_trusted: "أسئلة التقويم المولدة — أراجعها دائمًا قبل الإعطاء",
    q8_return_intent: "نعم — لأن حصة اليوم الثالث وصلت مرتبطة بما حدث أمس؛ بدون ذلك أعود للتحليل اليدوي",
  };
  T.classification = "🟣 SIMULATED ONLY";
}
LOG.meta = {
  kind: "SIMULATED FIELD TEST (FIELD_VALUE_PROOF_SIMULATION)",
  n: 3,
  real_users: 0,
  simulated_days: 3,
  real_clock_dates: 1,
  baseline: "BASELINE_REQUIRED — لا قياس يدوي مرجعي نُفذ؛ لا تُذكر نسبة توفير",
  generated_at: new Date().toISOString(),
};
fs.writeFileSync("/home/user/.fv-log.json", JSON.stringify(LOG, null, 2));
console.log("part5 done | totals:", Object.entries(LOG.teachers).map(([n, T]) => `${n}=${T.times.total}s`).join(" "));
