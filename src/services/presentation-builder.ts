import type { LessonPlanContent } from "@/schemas/lesson";
import type { Slide, PresentationContent } from "@/schemas/presentation";
import { presentationContentSchema } from "@/schemas/presentation";

/* ============================================================
 * مولّد العرض التقديمي — من مذكرة الدرس القائمة
 *
 * حتمي بالكامل (صفر AI): يحوّل بنية المذكرة إلى شرائح
 * مرتبة تربويًا. كل شريحة = فكرة واحدة واضحة.
 * ============================================================ */

export function buildPresentationFromPlan(plan: LessonPlanContent): PresentationContent {
  const slides: Slide[] = [];
  let idx = 0;
  const next = (partial: Omit<Slide, "index">): Slide => ({ ...partial, index: ++idx });

  const meta = plan.meta ?? { title: "", subject: "", level: "", unit: "", sequence: "" } as never;
  const lessonTitle = meta.sequence || meta.title || "درس";

  /* 1. شريحة العنوان */
  slides.push(
    next({
      type: "title",
      title: lessonTitle,
      body: `${meta.subject} · ${meta.level}`,
      footer: `${meta.unit} · ${meta.durationMin ?? 55} دقيقة`,
      bullets: [],
    }),
  );

  /* 2. الكفاءة المستهدفة */
  if (plan.competency?.target) {
    slides.push(
      next({
        type: "competency",
        title: "الكفاءة المستهدفة",
        body: plan.competency.target,
        bullets: (plan.competency.components ?? []).slice(0, 3),
        footer: "",
      }),
    );
  }

  /* 3. الأهداف التعليمية */
  const objectives = [
    ...(plan.objectives?.cognitive ?? []).map((o) => `معرفي: ${o.text}`),
    ...(plan.objectives?.skill ?? []).map((o) => `مهاري: ${o.text}`),
    ...(plan.objectives?.affective ?? []).map((o) => `وجداني: ${o.text}`),
  ];
  if (objectives.length > 0) {
    slides.push(
      next({
        type: "objectives",
        title: "الأهداف التعليمية",
        body: "",
        bullets: objectives.slice(0, 6),
        footer: "",
      }),
    );
  }

  /* 4. الوضعية المشكلة الانطلاقية */
  const dm = plan.dailyMemo;
  if (dm?.entrySituation) {
    slides.push(
      next({
        type: "situation",
        title: "الوضعية المشكلة الانطلاقية",
        body: dm.entrySituation,
        bullets: dm.product ? [`المنتوج المتوقع: ${dm.product}`] : [],
        footer: "",
      }),
    );
  }

  /* 5. تعليمات بناء التعلمات */
  if (dm?.instructions && dm.instructions.length > 0) {
    slides.push(
      next({
        type: "instructions",
        title: "تعليمات بناء التعلمات",
        body: "",
        bullets: dm.instructions.map((inst) => inst.text),
        footer: "",
      }),
    );
  }

  /* 6. كل مرحلة = شريحة */
  for (const phase of plan.phases ?? []) {
    const bullets: string[] = [];
    if (phase.teacherRole) bullets.push(`🎓 ${phase.teacherRole}`);
    if (phase.learnerRole) bullets.push(`🎒 ${phase.learnerRole}`);
    if (phase.activity) bullets.push(`📋 ${phase.activity}`);
    if ((phase.promptingQuestions ?? []).length > 0) {
      bullets.push(`❓ ${(phase.promptingQuestions ?? []).join(" · ")}`);
    }
    if (phase.expectedOutput) bullets.push(`📦 ${phase.expectedOutput}`);
    slides.push(
      next({
        type: "phase",
        title: phase.title,
        body: "",
        bullets,
        footer: `${phase.durationMin} دقيقة${phase.tools?.length ? ` · ${phase.tools.join("، ")}` : ""}`,
      }),
    );
  }

  /* 7. المصطلحات والمفاهيم */
  if ((plan.keyTerms ?? []).length > 0) {
    slides.push(
      next({
        type: "keyterms",
        title: "المصطلحات والمفاهيم",
        body: "",
        bullets: plan.keyTerms.slice(0, 8).map((t) => `${t.term}${t.definition ? `: ${t.definition}` : ""}`),
        footer: "",
      }),
    );
  }

  /* 8. التقويم */
  if (plan.assessment) {
    slides.push(
      next({
        type: "assessment",
        title: "التقويم",
        body: plan.assessment,
        bullets: [],
        footer: "",
      }),
    );
  }

  /* 9. الواجب المنزلي */
  const homework = (plan as { homework?: string }).homework;
  if (homework) {
    slides.push(
      next({
        type: "homework",
        title: "الواجب المنزلي",
        body: homework,
        bullets: [],
        footer: "",
      }),
    );
  }

  /* 10. الخلاصة */
  if (plan.summary) {
    slides.push(
      next({
        type: "summary",
        title: "خلاصة الدرس",
        body: plan.summary,
        bullets: [],
        footer: "",
      }),
    );
  }

  /* 11. شريحة الختام */
  slides.push(
    next({
      type: "end",
      title: "شكرًا لكم",
      body: "نبراس · رفيق أستاذ الاجتماعيات",
      bullets: [],
      footer: lessonTitle,
    }),
  );

  return presentationContentSchema.parse({
    title: lessonTitle,
    slides,
    meta_info: { note: "مولَّد من مذكرة الدرس", generatedAt: new Date().toISOString() },
  });
}
