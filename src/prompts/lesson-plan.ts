import { PEDAGOGUE_SYSTEM, lessonContextText, socialStudiesGuidance, type PromptSpec } from "./base";
import { buildPedagogicalPrompt } from "@/data/pedagogy";
import { strategyPromptText } from "@/lib/strategies/recommend";
import type { Competency, LessonMeta, ObjectivesSet } from "@/schemas/lesson";

const VERSION = "lesson-plan-v2";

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
    situationKind: meta.situationKind,
    comprehensiveCompetency: "", // يُملأ من المعالج
    finalCompetency: meta.domain || "",
  });

  // ملف استراتيجية التعلم النشط المعتمدة — الأدوار والخطوات
  const strategyText = strategyPromptText(strategy);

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

استراتيجية التعلم النشط المعتمدة: ${strategy}
${strategyText}

أعد JSON بهذه الحقول حرفيًا (الأعداد أعدادًا صحيحة، وbloom من: remember/understand/apply/analyze/synthesize/evaluate):
- meta: نسخ من سياق الدرس أعلاه (country, cycle, level, subject, unit, sequence, domain, title, durationMin=${meta.durationMin}, learnerCount=${meta.learnerCount ?? 30})
- objectives: { cognitive: [{text, bloom}], skill: [...], affective: [...] }
- competency: { target, finals[], components[], knowledgeResources[], methodologicalResources[] }
- prerequisites[], materials[]
- teachingMethods: أدرج فيها "${strategy}"
- strategyProfile: { name, rationale, grouping, teacherRole[], learnerRole[], implementationSteps: [{title, description}], techniques[] } — من ملف الاستراتيجية أعلاه مكيفًا لهذه الوضعية
- phases[]: كل مرحلة { title, durationMin, teacherRole, learnerRole, activity, tools[], assessment }
- assessment (خطة التقويم)، summary (فقرة)، keyTerms: [{term, definition}]

ملاحظات:
- اجعل مجموع "durationMin" في phases يساوي ${meta.durationMin} بالضبط.
- كل مرحلة تحمل الحقول (title, durationMin, teacherRole, learnerRole, activity, tools, assessment) كاملة دون استثناء.
- رتّب المراحل تربويًا (وضعية الانطلاق، بناء التعلمات، الاستثمار، التقويم، الخلاصة...) بما يناسب النظام التعليمي المذكور.
- اجعل أنشطة كل مرحلة مرتبطة صراحة بأهداف الدرس وتُنفَّذ بـ«${strategy}»، واجعل حقلي teacherRole وlearnerRole في كل مرحلة يجسّدان دوري الأستاذ والمتعلم في هذه الاستراتيجية تحديدًا (لا أدوار عامة).
- strategyProfile إلزامي: انقل أدوار الملف أعلاه وكيّفها لهذه الوضعية بالذات، وخطوات implementationSteps تتبع خطوات الاستراتيجية بأزمنة موزعة على مدة الحصة.
- keyTerms: من 4 إلى 8 مصطلحات.`,
  };
}
