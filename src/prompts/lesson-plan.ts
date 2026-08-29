import { PEDAGOGUE_SYSTEM, lessonContextText, socialStudiesGuidance, type PromptSpec } from "./base";
import { buildPedagogicalPrompt } from "@/data/pedagogy";
import type { Competency, LessonMeta, ObjectivesSet } from "@/schemas/lesson";

const VERSION = "lesson-plan-v1";

export function buildLessonPlanPrompt(input: {
  meta: LessonMeta;
  objectives: ObjectivesSet;
  competency: Competency;
  strategy: string;
}): PromptSpec {
  const { meta, objectives, competency, strategy } = input;
  const objText = [
    ...objectives.cognitive.map((o) => `- (معرفي/${o.bloom}) ${o.text}`),
    ...objectives.skill.map((o) => `- (مهاري/${o.bloom}) ${o.text}`),
    ...objectives.affective.map((o) => `- (وجداني/${o.bloom}) ${o.text}`),
  ].join("\n");

  const social = socialStudiesGuidance(meta.subject);

  // السياق البيداغوجي الكامل — العقل التربوي
  const pedagogical = buildPedagogicalPrompt({
    subject: meta.subject,
    level: meta.level,
    segment: meta.unit,
    situation: meta.sequence || meta.title,
    situationType: meta.situationType === "integration" ? "integration" : "learning",
    comprehensiveCompetency: "", // يُملأ من المعالج
    finalCompetency: meta.domain || "",
  });

  return {
    system: PEDAGOGUE_SYSTEM,
    version: VERSION,
    user: `${pedagogical}

أنشئ مذكرة درس كاملة.

سياق الدرس:
${lessonContextText(meta)}${social}

الكفاءة المستهدفة: ${competency.target || "استنتجها من الدرس"}

الأهداف:
${objText || "استنتجها من الدرس"}

استراتيجية التدريس المعتمدة: ${strategy}

أعد JSON وفق البنية (أسماء الحقول حرفيًا):
{
  "meta": { "country": "...", "cycle": "...", "level": "...", "subject": "...", "unit": "...", "sequence": "...", "domain": "...", "title": "...", "durationMin": ${meta.durationMin}, "learnerCount": ${meta.learnerCount ?? 30} },
  "objectives": { "cognitive": [{"text":"...","bloom":"remember"}], "skill": [{"text":"...","bloom":"apply"}], "affective": [{"text":"...","bloom":"evaluate"}] },
  "competency": { "target":"...", "finals":["..."], "components":["..."], "knowledgeResources":["..."], "methodologicalResources":["..."] },
  "prerequisites": ["المكتسبات القبلية..."],
  "materials": ["الوسائل..."],
  "teachingMethods": ["..."],
  "phases": [
    { "title": "وضعية الانطلاق", "durationMin": 10, "teacherRole": "...", "learnerRole": "...", "activity": "...", "tools": ["..."], "assessment": "..." },
    { "title": "بناء التعلمات", "durationMin": 25, "teacherRole": "...", "learnerRole": "...", "activity": "...", "tools": ["..."], "assessment": "..." }
  ],
  "assessment": "خطة التقويم العام...",
  "summary": "ملخص الدرس في فقرة",
  "keyTerms": [{ "term": "...", "definition": "..." }]
}

ملاحظات:
- اجعل مجموع "durationMin" في phases يساوي ${meta.durationMin} بالضبط.
- كل مرحلة تحمل الحقول (title, durationMin, teacherRole, learnerRole, activity, tools, assessment) كاملة دون استثناء.
- رتّب المراحل تربويًا (وضعية الانطلاق، بناء التعلمات، الاستثمار، التقويم، الخلاصة...) بما يناسب النظام التعليمي المذكور.
- اجعل أنشطة كل مرحلة مرتبطة صراحة بأهداف الدرس واستراتيجية ${strategy}.
- keyTerms: من 4 إلى 8 مصطلحات.`,
  };
}
