import { PEDAGOGUE_SYSTEM, lessonContextText, noMixRuleText, type PromptSpec } from "./base";
import { STRATEGIES_BANK } from "@/data/strategies-bank";
import type { LessonMeta } from "@/schemas/lesson";

const VERSION = "objectives-v2";

export function buildObjectivesPrompt(meta: LessonMeta): PromptSpec {
  return {
    system: PEDAGOGUE_SYSTEM,
    version: VERSION,
    user: `درس:
${lessonContextText(meta)}
${noMixRuleText(meta)}

المطلوب: توليد أهداف تعليمية للدرس مرتبطة بمستويات بلوم.
أعد JSON وفق البنية:
{
  "cognitive": [{ "text": "هدف معرفي بصيغة المتعلم", "bloom": "remember|understand|apply|analyze|synthesize|evaluate" }],
  "skill": [{ "text": "هدف مهاري/منهجي", "bloom": "..." }],
  "affective": [{ "text": "هدف وجداني/قيمي", "bloom": "..." }]
}
اجعل كل مجموعة من 2 إلى 4 أهداف محددة وقابلة للقياس ومرتبطة بموضوع الدرس مباشرة.`,
  };
}

const FITS_AR: Record<string, string> = {
  cognitive: "معرفية",
  methodological: "منهجية",
  affective: "قيمية سلوكية",
  integration: "إدماج كلي",
};

export function buildStrategyPrompt(meta: LessonMeta): PromptSpec {
  const kindText = meta.situationType === "integration" ? "وضعية إدماج كلي" : "وضعية تعليمية تعلمية";
  /* جدول البنك الموحّد — 47 استراتيجية بدل قائمة قديمة مكتوبة يدويًا */
  const strategyTable = STRATEGIES_BANK.map(
    (s) =>
      `| ${s.id} | ${s.name} | ${s.family} — تناسب الوضعيات: ${s.fits.map((f) => FITS_AR[f] ?? f).join("، ")} |`,
  ).join("\n");
  return {
    system: PEDAGOGUE_SYSTEM,
    version: "strategy-v3",
    user: `وضعية تعليمية:
${lessonContextText(meta)}
نوع الوضعية داخل المقطع: ${kindText}

اختر أفضل استراتيجية تعلم نشط لهذه الوضعية من بنك الاستراتيجيات (المعرّف ثم اسمها ثم عائلتها وما تناسبه):

| المعرّف | الاستراتيجية | العائلة والملاءمة |
|---|---|---|
${strategyTable}

معايير الاختيار:
1. ملاءمة المادة (تاريخ: وثائق ونقد — جغرافيا: خرائط ومبيانات — مدنية: حالات وقيم وممارسة)
2. ملاءمة نوع الوضعية (معرفية: بناء مفاهيم — منهجية: أدوات المادة — قيمية: مواقف وسلوك — إدماج: توظيف شامل)
3. ملاءمة عمر متعلمي المستوى (الصغار: قصة وتمثيل ولعب — الكبار: حجاج ومشاريع واستقصاء)
4. ظروف القسم الجزائري (زمن الحصة، كثافة القسم، توفر الوسائل)

أعد JSON حصرًا: { "strategy": "<معرّف من الجدول أعلاه>", "rationale": "تعليل تربوي موجز (سطران): لماذا هذه الاستراتيجية لهذه الوضعية بالذات" }`,
  };
}

export function buildSuggestPrompt(input: {
  level: string;
  subject: string;
  title: string;
}): PromptSpec {
  return {
    system: PEDAGOGUE_SYSTEM,
    version: "suggest-v1",
    user: `مدخلات جزئية لدرس:
- المستوى: ${input.level}
- المادة: ${input.subject}
- عنوان الدرس: ${input.title}

اقترح بقية عناصر التخطيط. أعد JSON:
{
  "unit": "اسم وحدة مناسبة",
  "domain": "مجال مناسب",
  "durationMin": 60,
  "learnerCount": 32,
  "objectives": { "cognitive": [{"text": "...", "bloom": "understand"}], "skill": [{"text": "...", "bloom": "apply"}], "affective": [{"text": "...", "bloom": "evaluate"}] },
  "competency": { "target": "...", "finals": ["..."], "components": ["..."], "knowledgeResources": ["..."], "methodologicalResources": ["..."] },
  "strategy": "inquiry_based",
  "rationale": "..."
}`,
  };
}
