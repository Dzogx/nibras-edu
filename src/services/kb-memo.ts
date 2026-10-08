/**
 * PR-3b — توصيل قاعدة المعرفة بالمذكرة المطبوعة (dailyMemo).
 *
 * ════════════════════════════════════════════════════════════════
 * لماذا هذه الوحدة؟
 *   الوضعيات الرسمية (كل الـ144) تمرّ في buildLocalGroundedPlan — مسار حتمي
 *   يقرأ بنك المذكرات القديم ولا يقرأ حقول قاعدة المعرفة. النتيجة كانت أن
 *   الإثراء يصل إلى موارد الذكاء الاصطناعي ولا يصل إلى المذكرة.
 *
 * المبادئ:
 *   1) لا تلمس بنية dailyMemo — نفس الحقول الستة، نفس الترتيب. إسناد قيم فقط.
 *   2) KB أولًا، والبنك القديم fallback عند غياب الحقل (لا فراغات مُهدرة).
 *   3) لا مطابقة غامضة إطلاقًا: لا includes() للانتماء، ولا قرينة بين
 *      تعليمة ومضمون إلا عند تطابق العدد يقينًا.
 *   4) sourceTitle يجب ألا يناقض مادة المفتاح الرباعي.
 *   5) مفاهيم KB نظيفة (لا تقطيع عنوان، لا بقايا OCR).
 * ════════════════════════════════════════════════════════════════
 */
import type { LessonPlanContent } from "@/schemas/lesson";
import type {
  SituationExtended,
  Supports,
  BloomTaggedElement,
  InstructionItem,
} from "@/schemas/curriculum";

/* ── سياق ضيق بدل استيراد KitFacts (يمنع الدورات بين الوحدات) ───────── */
export interface KbMemoContext {
  /** تعريفات البنك القديم — تُطابق حرفيًا فقط */
  definitions: { term: string; text: string }[];
  /** كتل المذكرة من البنك القديم (للاستعمال كـ fallback أو كمضمون محاذاة) */
  bankBlocks: { instruction: string; source?: string; content?: string }[];
  /** مركّب الكفاءة (يُبقى كما هو — لا مصدر له في KB) */
  cluster: string;
  /** مادة الدرس كما في المفتاح الرباعي («التاريخ» / «الجغرافيا» / «التربية المدنية») */
  subject: string;
  /** تسمية المصدر القادمة من البنك القديم (قد تكون خاطئة المادة) */
  bankSourceLabel: string;
}

export interface KbMemoReport {
  /** أسماء الخانات التي مُلئت من قاعدة المعرفة */
  applied: string[];
  /** هل استُعمل fallback للبنك القديم في أي خانة؟ */
  fellBack: string[];
  /** عنوان المصدر النهائي المعتمد في provenance */
  sourceTitle: string;
  /** عنوان المصدر من المفتاح الرباعي وحده (فارغ إن لم تكن الوضعية مُثراة) */
  sourceTitleFromKb: string;
  /** تسمية البنك القديم بعد حارس المادة (فارغة إن رُفضت) */
  safeBankLabel: string;
  /** هل تناقضت تسمية البنك مع مادة المفتاح الرباعي؟ (خلط المواد) */
  labelContradictsSubject: boolean;
  bloomNote: string;
}

/* needles بلا «ال» لتغطية أشكال البنك المختلطة:
   القيم الفعلية في بنك المذكرات: "جغرافيا" (61)، "التربية المدنية" (50)، "تاريخ" (41) */
/**
 * سقف المصطلحات/الموارد المعرفية المعروضة في المذكرة.
 * كان 6 — والبيانات الحقيقية تحمل حتى 12 مفهومًا (4AM|sub-geo|1|2)،
 * فكان السقف يحجب معلومة منهجية مهمة. رُفع إلى 8 بقرار الأستاذ:
 * توازن بين الإفادة وتصميم P9 (الشبكة عمودان: 4 صفوف بدل 3، وDOCX
 * جدول: 8 صفوف بدل 6 — لا تغيير في التصميم ولا في ترتيب الخانات).
 */
export const MAX_KEY_CONCEPTS = 8;

const SUBJECT_NEEDLES: { key: "history" | "geography" | "civics"; needles: string[] }[] = [
  { key: "history", needles: ["تاريخ"] },
  { key: "geography", needles: ["جغرافيا"] },
  { key: "civics", needles: ["مدنية"] },
];

function subjectKeyOfText(text: string): "history" | "geography" | "civics" | null {
  const t = text ?? "";
  for (const s of SUBJECT_NEEDLES) if (s.needles.some((n) => t.includes(n))) return s.key;
  return null;
}

/**
 * حارس المادة: إن ذكرت التسمية مادةً تناقض مادة المفتاح الرباعي
 * (كأن تعود «مذكرة رقم 14 (جغرافيا)» لدرس تاريخ) → تُرفض التسمية.
 * هذا إصلاح خلط المواد المكتشف في الإنتاج، ويعمل حتى بلا إثراء KB.
 * ⚠️ المقارنة بالمادة لا بشكل كتابتها (تاريخ/التاريخ، جغرافيا/الجغرافيا).
 * ⚠️ إن لم تذكر التسمية مادةً، أو كانت المادة غير معروفة → لا حكم (لا رفض جزافيًا).
 */
export function subjectSafeSourceTitle(label: string, subject: string): string {
  const clean = (label ?? "").trim();
  if (!clean) return "";
  const wanted = subjectKeyOfText(subject);
  if (!wanted) return clean;
  const found = subjectKeyOfText(clean);
  if (!found) return clean;
  return found === wanted ? clean : "";
}

/**
 * عنوان المصدر من المفتاح الرباعي وحده — بلا أي مطابقة.
 * sourceRef الرسمي أولًا ثم verifiedFrom. يُستعمل فقط للوضعيات المُثراة.
 */
export function kbSourceTitle(kb: SituationExtended | null): string {
  const ref = (kb?.sourceRef ?? "").trim();
  if (ref) return ref;
  return (kb?.verifiedFrom ?? "").trim();
}

/**
 * حسم عنوان المصدر:
 *   مُثراة  → sourceRef/verifiedFrom من المفتاح الرباعي (دقيق بحكم البناء)
 *   غير مُثراة → تسمية البنك القديم بعد حارس المادة
 *   تناقضت التسمية مع المادة ولا مصدر KB → عنوان فارغ (لا ندّعي مصدرًا لا نملكه)
 */
export function resolveSourceTitle(
  kb: SituationExtended | null,
  ctx: KbMemoContext,
): Pick<
  KbMemoReport,
  "sourceTitle" | "sourceTitleFromKb" | "safeBankLabel" | "labelContradictsSubject"
> {
  const enriched = isEnriched(kb);
  const fromKb = enriched ? kbSourceTitle(kb) : "";
  const bankRaw = (ctx.bankSourceLabel ?? "").trim();
  const safeBankLabel = subjectSafeSourceTitle(bankRaw, ctx.subject);
  const labelContradictsSubject = bankRaw.length > 0 && !safeBankLabel;
  return {
    sourceTitle: fromKb || safeBankLabel,
    sourceTitleFromKb: fromKb,
    safeBankLabel,
    labelContradictsSubject,
  };
}

/** الوضعية المشكلة الأم + الجزئية في خانة entrySituation نفسها (بلا حقل جديد) */
export function composeEntrySituation(
  ps: SituationExtended["problemSituation"],
): string {
  const g = (ps?.global ?? "").trim();
  const p = (ps?.partial ?? "").trim();
  if (!g && !p) return "";
  return [g && `الوضعية المشكلة الأم: ${g}`, p && `الوضعية الجزئية: ${p}`]
    .filter(Boolean)
    .join("\n\n");
}

/**
 * السندات في سطر مضغوط: فريدة، بحدّ أقصى 4، مرتبة (خرائط ← جداول ← نصوص ← صور ← أخرى).
 * لا اختصار للأسماء ولا حذف للأرقام — ما في المرجع كما هو.
 */
export function compactSupports(supports: Supports | undefined, max = 4): string {
  if (!supports) return "";
  const ordered: string[] = [
    ...(supports.maps ?? []),
    ...(supports.tables ?? []),
    ...(supports.texts ?? []),
    ...(supports.images ?? []),
    ...(supports.other ?? []),
  ];
  const unique = [...new Set(ordered.map((s) => s.trim()).filter(Boolean))];
  return unique.slice(0, max).join(" · ");
}

/** تعليمة مُطبَّعة: الصيغتان (نص / كائن) إلى شكل واحد */
export interface NormalizedInstruction {
  text: string;
  supports: string;
  knowledge: string;
}

/**
 * تطبيع تعليمة واحدة — يقبل النص البسيط (PR-2) والكائن (PR-4).
 * لا يُضيف شيئًا من عنده: ما غاب يبقى فارغًا ليظهر «—» في الجدول.
 */
export function normalizeInstruction(
  item: InstructionItem | string | null | undefined,
): NormalizedInstruction | null {
  if (item == null) return null;
  if (typeof item === "string") {
    const text = item.trim();
    return text ? { text, supports: "", knowledge: "" } : null;
  }
  const text = (item.text ?? "").trim();
  if (!text) return null;
  return {
    text,
    supports: (item.supports ?? "").trim(),
    knowledge: (item.knowledge ?? "").trim(),
  };
}

/** التعليمات الرسمية first…fifth بالترتيب (لا ترتيب مبتكر) */
export function kbInstructionList(
  instructions: SituationExtended["instructions"],
): NormalizedInstruction[] {
  if (!instructions) return [];
  return [
    instructions.first,
    instructions.second,
    instructions.third,
    instructions.fourth,
    instructions.fifth,
  ]
    .map((x) => normalizeInstruction(x))
    .filter((x): x is NormalizedInstruction => x !== null);
}

/**
 * صفوف تعليمات المذكرة من KB.
 * الأولوية: سند/مضمون التعليمة نفسها (صيغة PR-4) ← السندات العامة للوضعية ←
 * كتل البنك القديم. والمضمون المعرفي **لا يُختلق**: إن لم تذكره التعليمة
 * ولم يتطابق عدد كتل البنك يقينًا، يبقى فارغًا («—» في الجدول).
 */
export function kbInstructionRows(
  kb: SituationExtended,
  ctx: KbMemoContext,
): { text: string; sources: string; knowledge: string; concepts: string[]; indicators: string }[] {
  const list = kbInstructionList(kb.instructions);
  if (list.length === 0) return [];
  const globalSupports = compactSupports(kb.supports);
  const aligned = ctx.bankBlocks.length === list.length;
  const concepts = (kb.concepts ?? []).slice(0, 3);
  return list.map((ins, i) => ({
    text: ins.text,
    sources:
      ins.supports ||
      globalSupports ||
      ctx.bankBlocks[i]?.source ||
      "سندات المرجع الرسمي",
    knowledge: ins.knowledge || (aligned ? (ctx.bankBlocks[i]?.content ?? "").trim() : ""),
    concepts,
    indicators: ctx.cluster || "",
  }));
}

/**
 * PR-8: تعريف المصطلح يُشتق **فقط** من حقل learningElements الرسمي بمطابقة
 * بادئة حرفية («المصطلح:» / «تعريف المصطلح…» / «مفهوم المصطلح:»)، وإلا تُرك
 * فارغًا — بلا بنك OCR قديم وبلا اختلاق. التعريف الفارغ يطبع المصطلح وحده (P9).
 */
export function officialDefinitionFromLearningElements(
  term: string,
  elements: string[] | undefined,
): string {
  const t = term.trim();
  if (!t) return "";
  const list = (elements ?? []).map((e) => String(e).trim());
  const hit = list.find(
    (e) =>
      e.startsWith(`${t}:`) ||
      e.startsWith(`${t} :`) ||
      e.startsWith(`تعريف ${t}`) ||
      e.startsWith(`مفهوم ${t}`),
  );
  return hit ?? "";
}

/** مصطلحات نظيفة من KB — تعريفاتها من الرسمي فقط (PR-8) */
export function kbKeyTerms(
  kb: SituationExtended,
  _ctx: KbMemoContext,
  max = MAX_KEY_CONCEPTS,
): { term: string; definition: string }[] {
  const concepts = (kb.concepts ?? []).map((c) => c.trim()).filter(Boolean);
  if (concepts.length === 0) return [];
  return concepts.slice(0, max).map((term) => ({
    term,
    definition: officialDefinitionFromLearningElements(term, kb.learningElements),
  }));
}

/** مفاهيم KB إن وُجدت وإلا مفاهيم البنك (للاستعمال في homework وكفاءات) */
export function kbConceptsOr(
  kb: SituationExtended | null,
  fallback: string[],
): string[] {
  const clean = (kb?.concepts ?? []).map((c) => c.trim()).filter(Boolean);
  return clean.length > 0 ? clean : fallback;
}

/** توزيع Bloom المرجعي — سطر معلوماتي حتمي (لا إسقاط على أهداف بلا مطابقة) */
export function bloomDistributionNote(tags: BloomTaggedElement[] | undefined): string {
  if (!tags || tags.length === 0) return "";
  const LABELS: Record<string, string> = {
    remember: "تذكر",
    understand: "فهم",
    apply: "تطبيق",
    analyze: "تحليل",
    evaluate: "تقييم",
    create: "ابتكار",
  };
  const counts = new Map<string, number>();
  for (const t of tags) counts.set(t.bloom, (counts.get(t.bloom) ?? 0) + 1);
  const parts = [...counts.entries()].map(
    ([k, n]) => `${n} ${LABELS[k] ?? k}`,
  );
  return `توزيع Bloom المرجعي للمقطع: ${parts.join(" · ")} (من المرجع الرسمي)`;
}

/** هل الوضعية مُثراة فعلًا (أي حقل من الثمانية)؟ */
export function isEnriched(kb: SituationExtended | null): boolean {
  if (!kb) return false;
  return Boolean(
    kb.problemSituation ||
      kb.supports ||
      kb.instructions ||
      kb.product ||
      kb.partialIntegration ||
      (kb.concepts && kb.concepts.length > 0) ||
      (kb.values && kb.values.length > 0) ||
      (kb.bloomTags && kb.bloomTags.length > 0),
  );
}

/**
 * التطبيق على المذكرة — يُسنِد قيمًا في الحقول القائمة فقط.
 * ⚠️ لا يُنشئ حقلًا جديدًا في dailyMemo ولا يغيّر ترتيب الحقول (P9 محفوظة).
 */
export function applyKnowledgeBaseToMemo(
  plan: LessonPlanContent,
  kb: SituationExtended | null,
  ctx: KbMemoContext,
): KbMemoReport {
  const report: KbMemoReport = {
    applied: [],
    fellBack: [],
    ...resolveSourceTitle(kb, ctx),
    bloomNote: bloomDistributionNote(kb?.bloomTags),
  };
  if (!isEnriched(kb) || !kb) return report;

  if (!plan.dailyMemo) {
    plan.dailyMemo = {
      competencyComponent: "",
      product: "",
      entrySituation: "",
      partialSituations: [],
      instructions: [],
      integrationSituation: "",
    };
  }
  const dm = plan.dailyMemo;

  /* 1 — وضعية الانطلاق: الأم + الجزئية */
  const entry = composeEntrySituation(kb.problemSituation);
  if (entry) {
    dm.entrySituation = entry; /* نص رسمي مُنسَّق — لا يُقص */
    report.applied.push("entrySituation");
  } else report.fellBack.push("entrySituation");

  /* 2 — المنتوج المتوقع */
  const product = (kb.product ?? "").trim();
  if (product) {
    dm.product = product;
    report.applied.push("product");
  } else report.fellBack.push("product");

  /* 3 — تعليمات بناء التعلمات (+ الوضعيات الجزئية إن كانت فارغة) */
  const rows = kbInstructionRows(kb, ctx);
  if (rows.length > 0) {
    dm.instructions = rows;
    report.applied.push("instructions");
    /* PR-8: إن أوردت قاعدة المعرفة وضعية جزئية حقيقية فهي مطبوعة داخل خانة
       entrySituation نفسها؛ عندها يُكتم تسريب partialSituations (نصوص OCR أو
       نسخ التعليمات) الذي كان يطبع في DOCX كتلة «الوضعيات المشكلة الجزئية». */
    const kbHasPartial = Boolean((kb.problemSituation?.partial ?? "").trim());
    if (kbHasPartial) {
      if ((dm.partialSituations ?? []).length > 0) {
        dm.partialSituations = [];
        report.applied.push("partialSituations:cleared");
      }
    } else if ((dm.partialSituations ?? []).length === 0) {
      dm.partialSituations = rows.map((r) => r.text);
      report.applied.push("partialSituations");
    }
  } else report.fellBack.push("instructions");

  /* 4 — وضعية الإدماج الجزئي */
  const partial = (kb.partialIntegration ?? "").trim();
  if (partial) {
    dm.integrationSituation = partial;
    report.applied.push("integrationSituation");
  } else report.fellBack.push("integrationSituation");

  /* 5 — المصطلحات النظيفة */
  const terms = kbKeyTerms(kb, ctx);
  if (terms.length > 0) {
    plan.keyTerms = terms;
    report.applied.push("keyTerms");
  } else report.fellBack.push("keyTerms");

  /* 6 — الموارد المعرفية للكفاءة (من المفاهيم نفسها) */
  if ((kb.concepts ?? []).length > 0 && plan.competency) {
    plan.competency.knowledgeResources = (kb.concepts ?? []).slice(0, MAX_KEY_CONCEPTS);
    report.applied.push("competency.knowledgeResources");
  }

  return report;
}

/** اقتباس جملة رسمية من مضامين المذكرة تحتوي المصطلح — تعريف موثّق بالمصدر لا اختلاق */
export function officialSentenceForTerm(term: string, learningElements: unknown): string {
  if (!learningElements || typeof learningElements !== "object") return "";
  const texts: string[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === "string") texts.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v as Record<string, unknown>).forEach(walk);
  };
  walk(learningElements);
  for (const t of texts) {
    for (const sentence of t.split(/(?<=[.!?؟])\s+/)) {
      if (sentence.includes(term) && sentence.length >= 20 && sentence.length <= 220) {
        return sentence.replace(/\s+/g, " ").trim();
      }
    }
    /* جملة أطول من الحد: اقتصاص رسمي مضبوط حول المصطلح عند حدود الفواصل */
    const i = t.indexOf(term);
    if (i >= 0) {
      let from = Math.max(0, i - 70);
      let to = Math.min(t.length, i + term.length + 150);
      const cb = t.lastIndexOf("،", i);
      if (cb > from) from = cb + 1;
      const ce = t.indexOf("،", i + term.length);
      if (ce > 0 && ce < to) to = ce;
      const frag = t.slice(from, to).replace(/\s+/g, " ").trim();
      /* PR-8: لا اقتباس يبدأ بقائمة المفاهيم ولا قوائم مشرطة */
      if (/^المفاهيم|المفاهيم الأساسية/.test(frag) || (frag.match(/[-–—]/g) ?? []).length >= 3) continue;
      if (frag.length >= 20) return frag;
    }
  }
  return "";
}
