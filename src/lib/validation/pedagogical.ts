import type { LessonPlanContent } from "@/schemas/lesson";
import type { PedagogicalScore } from "@/schemas/common";

/**
 * طبقة التحقق التربوي — لا نعتمد على الذكاء الاصطناعي وحده.
 * تفحص البنية التربوية للمذكرة وتنتج مؤشر جودة مع نقاط القوة والضعف.
 */
export function validateLessonPlan(plan: LessonPlanContent): PedagogicalScore {
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const suggestions: string[] = [];
  let score = 100;

  /* --- الأهداف --- */
  const objCount =
    plan.objectives.cognitive.length +
    plan.objectives.skill.length +
    plan.objectives.affective.length;

  if (objCount === 0) {
    weaknesses.push("لا توجد أهداف تعليمية.");
    suggestions.push("أضف هدفًا واحدًا على الأقل لكل فئة (معرفية، مهارية، وجدانية).");
    score -= 25;
  } else {
    if (plan.objectives.cognitive.length > 0) strengths.push("توجد أهداف معرفية واضحة.");
    if (plan.objectives.skill.length === 0) {
      weaknesses.push("لا توجد أهداف مهارية/منهجية.");
      suggestions.push("أضف هدفًا مهاريًا (تحليل، تركيب، توظيف...).");
      score -= 8;
    }
    if (plan.objectives.affective.length === 0) {
      weaknesses.push("لا توجد أهداف وجدانية/قيمية.");
      suggestions.push("أضف هدفًا وجدانيًا (تعاون، تقدير، موقف إيجابي...).");
      score -= 5;
    }
    const measurable = [ ...plan.objectives.cognitive, ...plan.objectives.skill, ...plan.objectives.affective ];
    const vague = measurable.filter((o) => o.text.trim().length < 15).length;
    if (vague > 0) {
      weaknesses.push(`${vague} من الأهداف صياغتها قصيرة/غامضة.`);
      suggestions.push("اجعل كل هدف قابلًا للقياس بفعل سلوكي محدد.");
      score -= Math.min(10, vague * 3);
    }
  }

  /* --- المراحل --- */
  if (plan.phases.length === 0) {
    weaknesses.push("لا توجد مراحل في الحصة.");
    suggestions.push("أضف مراحل الحصة (انطلاق، بناء، استثمار، تقويم...).");
    score -= 30;
  } else {
    const empty = plan.phases.filter(
      (p) => !p.activity.trim() && !p.teacherRole.trim() && !p.learnerRole.trim(),
    );
    if (empty.length > 0) {
      weaknesses.push(`${empty.length} مرحلة فارغة من الأنشطة والأدوار.`);
      suggestions.push("املأ دور الأستاذ والمتعلم والنشاط في كل مرحلة.");
      score -= Math.min(20, empty.length * 8);
    }
    const noDuration = plan.phases.filter((p) => p.durationMin <= 0);
    if (noDuration.length > 0) {
      weaknesses.push("مراحل بلا زمن محدد.");
      score -= 8;
    }
    const hasAssessment = plan.phases.some((p) => p.assessment.trim().length > 0) || plan.assessment.trim().length > 0;
    if (!hasAssessment) {
      weaknesses.push("لا يوجد تقويم في أي مرحلة.");
      suggestions.push("اربط كل مرحلة بتقويم مرحلي ولو بسؤال شفهي.");
      score -= 15;
    } else {
      strengths.push("التقويم حاضر في مراحل الحصة.");
    }
  }

  /* --- تناسب الزمن --- */
  const totalDuration = plan.phases.reduce((a, p) => a + p.durationMin, 0);
  const expected = plan.meta.durationMin;
  if (expected > 0 && totalDuration > 0) {
    const diff = Math.abs(totalDuration - expected);
    if (diff === 0) {
      strengths.push("مجموع أزمنة المراحل يطابق مدة الحصة تمامًا.");
    } else if (diff <= Math.max(5, Math.round(expected * 0.1))) {
      strengths.push("مجموع أزمنة المراحل قريب من مدة الحصة.");
    } else {
      weaknesses.push(`مجموع أزمنة المراحل (${totalDuration} د) يختلف عن مدة الحصة (${expected} د).`);
      suggestions.push("أعد توزيع الزمن ليطابق مدة الحصة.");
      score -= Math.min(20, Math.round((diff / expected) * 40));
    }
  }

  /* --- الكفاءة والوسائل --- */
  if (!plan.competency.target.trim()) {
    weaknesses.push("الكفاءة المستهدفة غير محددة.");
    suggestions.push("حدّد الكفاءة المستهدفة من الدرس.");
    score -= 6;
  } else {
    strengths.push("الكفاءة المستهدفة محددة.");
  }
  if (plan.materials.length === 0) {
    weaknesses.push("لا توجد وسائل تعليمية.");
    score -= 5;
  }
  if (plan.prerequisites.length === 0) {
    suggestions.push("أضف المكتسبات القبلية لربط الدرس بما سبقه.");
    score -= 3;
  }

  /* --- ارتباط الأنشطة بالأهداف --- */
  const objectiveKeywords = [
    ...plan.objectives.cognitive,
    ...plan.objectives.skill,
    ...plan.objectives.affective,
  ]
    .map((o) => o.text)
    .flatMap((text) => text.split(/\s+/))
    .filter((w) => w.length >= 4)
    .map((w) => w.replace(/[«»"،.]/g, ""));

  if (objectiveKeywords.length > 0 && plan.phases.length > 0) {
    const activitiesText = plan.phases.map((p) => `${p.activity} ${p.learnerRole}`).join(" ");
    const hits = objectiveKeywords.filter((k) => activitiesText.includes(k)).length;
    const ratio = hits / objectiveKeywords.length;
    if (ratio < 0.15) {
      weaknesses.push("ضعف الظاهر في ارتباط الأنشطة بصياغة الأهداف.");
      suggestions.push("اربط نشاط مرحلة بناء التعلمات بأهداف الدرس نصًّا.");
      score -= 10;
    } else {
      strengths.push("الأنشطة مرتبطة بأهداف الدرس.");
    }
  }

  /* --- المفاهيم والملخص --- */
  if (plan.keyTerms.length === 0) {
    suggestions.push("أضف الكلمات والمفاهيم الأساسية للدرس.");
    score -= 3;
  }
  if (!plan.summary.trim()) {
    suggestions.push("أضف ملخصًا للدرس.");
    score -= 3;
  } else {
    strengths.push("يوجد ملخص واضح للدرس.");
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  return {
    score,
    strengths,
    weaknesses,
    suggestions,
    computedAt: new Date().toISOString(),
  };
}
