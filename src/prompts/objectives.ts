import { PEDAGOGUE_SYSTEM, lessonContextText, type PromptSpec } from "./base";
import type { LessonMeta } from "@/schemas/lesson";

const VERSION = "objectives-v1";

export function buildObjectivesPrompt(meta: LessonMeta): PromptSpec {
  return {
    system: PEDAGOGUE_SYSTEM,
    version: VERSION,
    user: `درس:
${lessonContextText(meta)}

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
  return {
    system: PEDAGOGUE_SYSTEM,
    version: "strategy-v1",
    user: `درس:
${lessonContextText(meta)}

اختر أفضل استراتيجية تدريس لهذا الدرس من القائمة:
cooperative_learning, problem_solving, brainstorming, think_pair_share, jigsaw, case_study, role_play, project_based, inquiry_based, learning_stations, flipped_classroom

أعد JSON: { "strategy": "<id من القائمة>", "rationale": "تعليل تربوي موجز لاختيارك" }`,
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
