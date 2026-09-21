import type { LessonPlanContent } from "@/schemas/lesson";
import type { StudioScene, StudioScenario } from "@/schemas/studio";
import { studioScenarioSchema } from "@/schemas/studio";

/* ============================================================
 * باني سيناريو الاستوديو — حتمي بالكامل (صفر AI)
 * من مذكرة الدرس إلى لوحة تصوير: مشاهد + سرد + برومبتات.
 * ============================================================ */

/** النمط البصري حسب المادة */
export function visualStyleForSubject(subject: string): StudioScenario["visualStyle"] {
  if (/مدني/.test(subject)) return "civic";
  if (/جغراف/.test(subject)) return "geographic";
  if (/تاريخ/.test(subject)) return "historical";
  return "generic";
}

/** قوالب البرومبت الإنجليزي — لكل نمط بصري وهيكل مشهد
 * القاعدة الذهبية: «no text overlays» لأن العربية تتشوه في نماذج الفيديو */
const PROMPT_TEMPLATES: Record<StudioScenario["visualStyle"], Record<"situation" | "phase" | "concept", (topic: string) => string>> = {
  historical: {
    situation: (t) =>
      `Cinematic historical documentary opening scene: ${t}. Dramatic golden-hour lighting over North African landscape, slow camera push-in, dust particles in the air, evocative and mysterious mood, photorealistic, 4K, shallow depth of field. No text, no captions, no watermarks.`,
    phase: (t) =>
      `Historical documentary reenactment scene depicting ${t}: Algerian middle school classroom context transformed into cinematic imagery, authentic period details, warm ochre and teal color grade, smooth dolly camera movement, photorealistic, 4K. No text overlays, no captions.`,
    concept: (t) =>
      `Symbolic cinematic visualization of ${t} in Algerian history: meaningful objects and landscapes telling the story, museum-quality lighting, slow orbit camera, documentary style, photorealistic, 4K. No text, no captions.`,
  },
  geographic: {
    situation: (t) =>
      `Breathtaking aerial drone shot revealing ${t}: sweeping landscape from above, morning light and long shadows, geography documentary style in the vein of BBC Earth, smooth aerial motion, 4K, photorealistic. No text overlays, no maps with labels.`,
    phase: (t) =>
      `Geography documentary scene about ${t}: dynamic aerial and ground-level combination, human scale visible, natural colors, smooth camera glide, educational yet cinematic, 4K, photorealistic. No text, no captions.`,
    concept: (t) =>
      `Slow cinematic aerial visualization of ${t}: terrain, climate and human activity visible from above, golden light, documentary realism, 4K. No labels, no text overlays.`,
  },
  civic: {
    situation: (t) =>
      `Cinematic scene about ${t} in everyday Algerian life: real streets, schoolyard, people interacting with warmth and dignity, natural daylight, handheld documentary feel, 4K, photorealistic. No text, no captions.`,
    phase: (t) =>
      `Warm documentary scene illustrating ${t}: community and citizenship in Algeria, authentic daily-life details, soft natural light, gentle camera movement, 4K, photorealistic. No text overlays.`,
    concept: (t) =>
      `Symbolic cinematic scene representing ${t}: hands, community gestures and civic life in Algeria, warm tones, shallow depth of field, 4K, photorealistic. No text, no captions.`,
  },
  generic: {
    situation: (t) =>
      `Cinematic opening scene about ${t}: evocative imagery, dramatic lighting, slow camera movement, documentary style, 4K, photorealistic. No text, no captions.`,
    phase: (t) =>
      `Documentary scene illustrating ${t}: authentic details, natural light, smooth camera motion, 4K, photorealistic. No text overlays, no captions.`,
    concept: (t) =>
      `Symbolic cinematic visualization of ${t}: meaningful imagery, museum lighting, slow orbit, 4K, photorealistic. No text, no captions.`,
  },
};

function promptFor(
  style: StudioScenario["visualStyle"],
  structure: "situation" | "phase" | "concept",
  topicAr: string,
): string {
  /* الموضوع بالعربية داخل قالب إنجليزي: النموذج يلتقط الجو العام،
   * والأستاذ يستطيع تعديل التفاصيل بعد اللصق */
  const topic = topicAr.replace(/\s+/g, " ").trim().slice(0, 120);
  return PROMPT_TEMPLATES[style][structure](topic);
}

/** سرد هادئ من نص المرحلة — جملة أو جملتان */
function narrationFrom(text: string, max = 320): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  /* قص عند آخر نقطة قبل الحد */
  const cut = clean.slice(0, max);
  const lastDot = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("،"));
  return lastDot > max * 0.5 ? cut.slice(0, lastDot + 1) : cut + "…";
}

export function buildStudioScenario(
  lessonId: string,
  plan: LessonPlanContent,
): StudioScenario {
  const meta = (plan.meta ?? { title: "", subject: "", level: "", unit: "", sequence: "" }) as {
    title: string; subject: string; level: string; unit: string; sequence: string;
  };
  const lessonTitle = meta.sequence || meta.title || "درس";
  const style = visualStyleForSubject(meta.subject ?? "");
  const scenes: StudioScene[] = [];
  let n = 0;
  const push = (s: Omit<StudioScene, "id">) =>
    scenes.push({ ...s, id: `sc-${String(++n).padStart(2, "0")}` } as StudioScene);

  /* 1) بطاقة الافتتاح — تولد آليًا بلا مقطع */
  push({
    kind: "title",
    title: lessonTitle,
    narration: `${meta.subject || "الاجتماعيات"} — ${meta.level || ""}. درسنا اليوم: ${lessonTitle}.`.replace(/\s+/g, " ").trim(),
    durationHint: 6,
  });

  /* 2) الوضعية المشكلة → مشهد سينمائي افتتاحي */
  const dm = plan.dailyMemo;
  if (dm?.entrySituation) {
    push({
      kind: "clip",
      title: "الوضعية المشكلة",
      narration: narrationFrom(dm.entrySituation),
      promptAr: `مشهد افتتاحي يجسّد الوضعية: ${lessonTitle}`,
      promptEn: promptFor(style, "situation", lessonTitle),
      durationHint: 10,
    });
  }

  /* 3) المراحل — أهم 3 مراحل كحد أقصى للفيديو (تربويًا وصبر المشاهد) */
  const phases = (plan.phases ?? []).slice(0, 3);
  for (const phase of phases) {
    const topic = phase.activity || phase.title || lessonTitle;
    const narrationParts = [
      phase.title ? `${phase.title}.` : "",
      phase.learnerRole ? narrationFrom(phase.learnerRole, 140) : "",
      phase.expectedOutput ? `المنتوج المتوقع: ${narrationFrom(phase.expectedOutput, 120)}` : "",
    ].filter(Boolean);
    push({
      kind: "clip",
      title: phase.title || "مرحلة التعلم",
      narration: narrationParts.join(" ").slice(0, 600),
      promptAr: `مشهد يجسّد: ${narrationFrom(topic, 80)}`,
      promptEn: promptFor(style, "phase", topic),
      durationHint: 8,
    });
  }

  /* 4) المصطلحات/المفاهيم → مشهد تجسيدي واحد (أهم مصطلحين) */
  const terms = (plan.keyTerms ?? []).slice(0, 2);
  if (terms.length > 0) {
    push({
      kind: "clip",
      title: "مفاهيم أساسية",
      narration: terms.map((t) => `${t.term}${t.definition ? `: ${narrationFrom(t.definition, 100)}` : ""}`).join(" ").slice(0, 600),
      promptAr: `مشهد رمزي يجسّد: ${terms.map((t) => t.term).join(" و")}`,
      promptEn: promptFor(style, "concept", terms.map((t) => t.term).join(" and ")),
      durationHint: 8,
    });
  }

  /* 5) الخلاصة — بطاقة تلقائية */
  if (plan.summary) {
    push({
      kind: "title",
      title: "خلاصة الدرس",
      narration: narrationFrom(plan.summary, 400),
      durationHint: 10,
    });
  }

  /* 6) بطاقة الختام */
  push({
    kind: "ending",
    title: "إلى اللقاء",
    narration: "شكرًا لمتابعتكم. أستاذكم: نبراس — رفيق أستاذ الاجتماعيات.",
    durationHint: 4,
  });

  return studioScenarioSchema.parse({
    lessonId,
    lessonTitle,
    subject: meta.subject ?? "",
    level: meta.level ?? "",
    visualStyle: style,
    scenes,
  });
}
