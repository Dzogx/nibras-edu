import type { LessonPackageInput } from "@/schemas/lesson";

/**
 * حزمة حالات اختبار جودة التوليد — تنويع مقصود:
 * مواد مختلفة، أطوار مختلفة، أنماط إدخال مختلفة (يدوي/تلقائي، كامل/جزئي)
 */
export interface EvalCase {
  id: string;
  title: string;
  description: string;
  input: LessonPackageInput;
}

const base = (over: Partial<LessonPackageInput["meta"]>): LessonPackageInput["meta"] => ({
  country: "الجزائر",
  cycle: "",
  level: "",
  subject: "",
  unit: "",
  sequence: "",
  domain: "",
  title: "",
  durationMin: 55,
  learnerCount: 32,
  ...over,
});

export const evalCases: EvalCase[] = [
  {
    id: "math-primary",
    title: "رياضيات ابتدائي — توليد تلقائي كامل",
    description: "حالة قياسية: كل المدخلات أدنى حد، توليد تلقائي لكل شيء",
    input: {
      engine: "ai",
      /* مسار التقييم يقيس الحزمة الكاملة — فالتوليد الكسول يُعطَّل صراحة */
      lazy: false,
      meta: base({
        cycle: "التعليم الابتدائي",
        level: "السنة الرابعة ابتدائي",
        subject: "الرياضيات",
        unit: "الأعداد والعمليات",
        title: "جمع الأعداد الصحيحة",
        durationMin: 45,
        learnerCount: 28,
      }),
      objectivesMode: "auto",
      objectives: { cognitive: [], skill: [], affective: [] },
      competency: {
        target: "",
        finals: [],
        components: [],
        knowledgeResources: [],
        methodologicalResources: [],
      },
      strategyMode: "auto",
      resources: {
        lessonPlan: true,
        activeCard: true,
        mindMap: true,
        activities: true,
        formative: true,
        exam: true,
        rubric: true,
        summaryKeyTerms: true,
      },
    },
  },
  {
    id: "arabic-middle-manual-objectives",
    title: "لغة عربية متوسط — أهداف مدخلة يدويًا",
    description: "أهداف يدوية محددة يجب أن تُحترم في المذكرة والأنشطة",
    input: {
      engine: "ai",
      /* مسار التقييم يقيس الحزمة الكاملة — فالتوليد الكسول يُعطَّل صراحة */
      lazy: false,
      meta: base({
        cycle: "التعليم المتوسط",
        level: "السنة الثانية متوسط",
        subject: "اللغة العربية",
        unit: "التراكيب النحوية",
        sequence: "المقطع الثاني",
        domain: "اللغة",
        title: "الحال",
        durationMin: 55,
      }),
      objectivesMode: "manual",
      objectives: {
        cognitive: [
          { text: "يعرّف الحال ويحدد نوعه (مفردة/جملة) في نصوص متنوعة", bloom: "remember" },
          { text: "يميز بين الحال والصفة في سياقات ملتبسة", bloom: "analyze" },
        ],
        skill: [
          { text: "يستخرج الحال من جمل ويعربها إعرابًا سليمًا", bloom: "apply" },
        ],
        affective: [
          { text: "يقدر جمالية توظيف الحال في الوصف الأدبي", bloom: "evaluate" },
        ],
      },
      competency: {
        target: "توظيف التراكيب النحوية توظيفًا سليمًا في فهم النصوص وإنتاجها",
        finals: ["يتواصل المتعلم بلغة عربية سليمة في وضعيات دالة"],
        components: ["معرفة أنواع الحال", "إعراب الحال", "التوظيف الكتابي"],
        knowledgeResources: ["تعريف الحال وصاحبه", "أنواع الحال", "علامات إعرابه"],
        methodologicalResources: ["تحليل أمثلة منصوصة", "القياس على نماذج"],
      },
      strategyMode: "auto",
      resources: {
        lessonPlan: true,
        activeCard: true,
        mindMap: true,
        activities: true,
        formative: true,
        exam: true,
        rubric: true,
        summaryKeyTerms: true,
      },
    },
  },
  {
    id: "history-secondary-case-study",
    title: "تاريخ وجغرافيا ثانوي — استراتيجية مفروضة",
    description: "استراتيجية يدوية (دراسة حالة) + وحدة قصيرة 60 د",
    input: {
      engine: "ai",
      /* مسار التقييم يقيس الحزمة الكاملة — فالتوليد الكسول يُعطَّل صراحة */
      lazy: false,
      meta: base({
        cycle: "التعليم الثانوي",
        level: "السنة الأولى ثانوي",
        subject: "التاريخ والجغرافيا",
        unit: "العالم بعد الحرب العالمية الثانية",
        title: "الحرب الباردة: من التقسيم إلى التوازن",
        durationMin: 60,
        learnerCount: 40,
      }),
      objectivesMode: "auto",
      objectives: { cognitive: [], skill: [], affective: [] },
      competency: {
        target: "",
        finals: [],
        components: [],
        knowledgeResources: [],
        methodologicalResources: [],
      },
      strategyMode: "manual",
      strategy: "case_study",
      resources: {
        lessonPlan: true,
        activeCard: true,
        mindMap: true,
        activities: true,
        formative: true,
        exam: true,
        rubric: true,
        summaryKeyTerms: true,
      },
    },
  },
  {
    id: "philosophy-secondary-partial",
    title: "فلسفة ثانوي — حزمة جزئية",
    description: "مذكرة + خريطة ذهنية فقط (بدون تقويمات وشبكات) — يختبر المسارات المتخطاة",
    input: {
      engine: "ai",
      /* مسار التقييم يقيس الحزمة الكاملة — فالتوليد الكسول يُعطَّل صراحة */
      lazy: false,
      meta: base({
        cycle: "التعليم الثانوي",
        level: "السنة الثالثة ثانوي",
        subject: "الفلسفة",
        unit: "المشكلات الفلسفية",
        sequence: "المقطع الأول",
        domain: "الفلسفة",
        title: "المشكلة والإشكالية: متى يتحول السؤال إلى إشكال؟",
        durationMin: 60,
      }),
      objectivesMode: "auto",
      objectives: { cognitive: [], skill: [], affective: [] },
      competency: {
        target: "",
        finals: [],
        components: [],
        knowledgeResources: [],
        methodologicalResources: [],
      },
      strategyMode: "auto",
      resources: {
        lessonPlan: true,
        activeCard: false,
        mindMap: true,
        activities: true,
        formative: false,
        exam: false,
        rubric: false,
        summaryKeyTerms: true,
      },
    },
  },
  {
    id: "science-middle",
    title: "علوم الطبيعة متوسط — استقصاء",
    description: "مادة علمية استقصائية بمدة 55 د و35 متعلمًا",
    input: {
      engine: "ai",
      /* مسار التقييم يقيس الحزمة الكاملة — فالتوليد الكسول يُعطَّل صراحة */
      lazy: false,
      meta: base({
        cycle: "التعليم المتوسط",
        level: "السنة الثالثة متوسط",
        subject: "علوم الطبيعة والحياة",
        unit: "علاقة الكائن الحوي بمحيطه",
        title: "التوازنات الطبيعية وتدخلات الإنسان",
        durationMin: 55,
        learnerCount: 35,
      }),
      objectivesMode: "auto",
      objectives: { cognitive: [], skill: [], affective: [] },
      competency: {
        target: "",
        finals: [],
        components: [],
        knowledgeResources: [],
        methodologicalResources: [],
      },
      strategyMode: "auto",
      resources: {
        lessonPlan: true,
        activeCard: true,
        mindMap: true,
        activities: true,
        formative: true,
        exam: true,
        rubric: true,
        summaryKeyTerms: true,
      },
    },
  },
  {
    id: "islamic-primary-quick",
    title: "تربية إسلامية ابتدائي — توليد سريع (حقول دنيا)",
    description: "بدون مقطع/مجال، مدة قصيرة 45 د — يختبر الحد الأدنى من المدخلات",
    input: {
      engine: "ai",
      /* مسار التقييم يقيس الحزمة الكاملة — فالتوليد الكسول يُعطَّل صراحة */
      lazy: false,
      meta: base({
        cycle: "التعليم الابتدائي",
        level: "السنة الخامسة ابتدائي",
        subject: "التربية الإسلامية",
        unit: "العبادات",
        title: "أحكام الصلاة",
        durationMin: 45,
      }),
      objectivesMode: "auto",
      objectives: { cognitive: [], skill: [], affective: [] },
      competency: {
        target: "",
        finals: [],
        components: [],
        knowledgeResources: [],
        methodologicalResources: [],
      },
      strategyMode: "auto",
      resources: {
        lessonPlan: true,
        activeCard: true,
        mindMap: true,
        activities: true,
        formative: true,
        exam: true,
        rubric: true,
        summaryKeyTerms: true,
      },
    },
  },
];

export function getEvalCase(id: string): EvalCase | undefined {
  return evalCases.find((c) => c.id === id);
}
