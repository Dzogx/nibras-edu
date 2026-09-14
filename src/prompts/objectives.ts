import { PEDAGOGUE_SYSTEM, lessonContextText, noMixRuleText, type PromptSpec } from "./base";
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

export function buildStrategyPrompt(meta: LessonMeta): PromptSpec {
  const kindText = meta.situationType === "integration" ? "وضعية إدماج كلي" : "وضعية تعليمية تعلمية";
  return {
    system: PEDAGOGUE_SYSTEM,
    version: "strategy-v2",
    user: `وضعية تعليمية:
${lessonContextText(meta)}
نوع الوضعية داخل المقطع: ${kindText}

اختر أفضل استراتيجية تعلم نشط لهذه الوضعية من القائمة (المعرّف ثم اسمها):

| المعرّف | الاستراتيجية | متى تناسب؟ |
|---|---|---|
| cooperative_learning | التعلم التعاوني | مهمة جماعية، سندات متكاملة، أقسام مكثفة |
| problem_solving | حل المشكلات | وضعية-مشكلة دالة، الإدماج الكلي، بناء مفهوم من مشكل |
| brainstorming | العصف الذهني | وضعية انطلاق، جمع تصورات قبل التصحيح |
| think_pair_share | فكّر-زاوج-شارك | سؤال محدد واحد، زمن قصير، قسم مكثف |
| jigsaw | جيكسو (مجموعات الخبراء) | محتوى من وثائق/أجزاء متعددة متوازية |
| case_study | دراسة الحالة | وثيقة/حالة واحدة تُحلَّل بعمق (نقد وثيقة، حالة حياتية) |
| role_play | لعب الأدوار | وضعيات قيمية سلوكية، محاكاة مؤسسات |
| project_based | بيداغوجيا المشروع | منتج نهائي يمتد على حصص، إدماج مقطع كامل |
| inquiry_based | التعلم بالاستقصاء | خريطة/مبيان/جدول يُستقصى بالفرضيات والتحقق |
| learning_stations | المحطات التعليمية | أدوات وأنشطة متنوعة تُنظَّم محطات |
| flipped_classroom | الصف المقلوب | تحضير منزلي ثم تطبيق كثيف في القسم |
| storytelling | السرد القصصي | أحداث ومقاومات وحكايات تاريخية (خاصة 1AM/2AM) |
| debate | المناظشة المنظمة | قضايا جدلية وقيم (خاصة 3AM/4AM والتربية المدنية) |

معايير الاختيار:
1. ملاءمة المادة (تاريخ: وثائق ونقد — جغرافيا: خرائط ومبيانات — مدنية: حالات وقيم وممارسة)
2. ملاءمة نوع الوضعية (معرفية: بناء مفاهيم — منهجية: أدوات المادة — قيمية: مواقف وسلوك — إدماج: توظيف شامل)
3. ملاءمة عمر متعلمي المستوى (الصغار: قصة وتمثيل — الكبار: حجاج ومشاريع)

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
