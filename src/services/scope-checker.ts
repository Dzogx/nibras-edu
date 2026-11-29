import { normalizeAr, contentWords } from "@/lib/arabic";
import { SITUATIONS } from "@/data/situations";
import { CURRICULUM_CONTENT } from "@/data/curriculum-content";
import { buildKitFacts } from "./kit-content";

/* ============================================================
 * مدقق النطاق الحتمي — Deterministic Scope Checker (P2.2.1)
 *
 * يغلق الفجوة الثانية التي كشفها benchmark P2.2:
 * الموجّه يمنع السؤال خارج الدرس، لكن لا طبقة حتمية تكتشفه.
 *
 * ثلاث نتائج فقط — لا يمر شيء بصمت:
 *   in_scope    → إثبات ارتباط موثوق بمحتوى الدرس ومقطعه
 *   out_of_scope→ ذكر صريح لوضعية رسمية من مقطع آخر
 *   uncertain   → تعذر الحسم الحتمي → needsReview (لا pass صامت)
 *
 * مصادر الإثبات المتاحة أصلًا في النظام (بلا LLM وبلا تبعيات):
 * عناوين الوضعيات الرسمية + مفاهيم/مضامين المذكرات الـ152
 * (buildKitFacts) + تطبيع normalizeAr/contentWords.
 *
 * ملاحظة تصميمية: المطابقة ليست نصية حرفية — تطبيع عربي كامل
 * (همزات/تاء مربوطة/تشكيل/ Stopwords/ أدوات تعريف) ومطابقة
 * مفاهيم جزئية (كوكب ⊆ كوكبين)، وعنوان الدرس ومقطعه معتمد
 * دائمًا كمصدر إثبات حتى لو صيغ السؤال بأسلوب مختلف.
 * ============================================================ */

export type ScopeVerdict = "in_scope" | "out_of_scope" | "uncertain";

export interface ScopeCheckResult {
  verdict: ScopeVerdict;
  /** رمز القضية للمعلم — وفق تسمية المشروع الحالية */
  code?: "OUT_OF_SCOPE_CONTENT" | "OUT_OF_SCOPE_UNCERTAIN";
  /** رسالة مفهومة تعرض للأستاذ */
  message: string;
  /** الدليل الذي حُسم به القرار */
  evidence: string;
}

export interface ScopeContext {
  level: string;
  subject: string;
  lessonTitle: string;
  segment?: string;
}

/* ═══════════ بنية الوضعيات الرسمية ═══════════ */

interface SituationIndex {
  /** عناوين وضعيات مقطع الدرس نفسه (بما فيها درسه) */
  sameSegmentTitles: string[];
  /** عناوين وضعيات من مقاطع أخرى (نفس المستوى والمادة) */
  otherSegmentTitles: string[];
}

function levelShort(level: string): string {
  if (/الأولى|الاولى|1/.test(level)) return "1AM";
  if (/الثانية|2/.test(level)) return "2AM";
  if (/الثالثة|3/.test(level)) return "3AM";
  if (/الرابعة|4/.test(level)) return "4AM";
  return "";
}

function subjectId(subject: string): string {
  if (/جغراف/.test(subject)) return "sub-geo";
  if (/مدني/.test(subject)) return "sub-civ";
  return "sub-hist";
}

/** فهرسة الوضعيات: مقطع الدرس مقابل المقاطع الأخرى */
function indexSituations(ctx: ScopeContext): SituationIndex {
  const short = levelShort(ctx.level);
  const subId = subjectId(ctx.subject);
  const bySubject = (SITUATIONS as Record<string, Record<string, Record<string, { title: string }[]>>>)[short]?.[subId];
  if (!bySubject) return { sameSegmentTitles: [], otherSegmentTitles: [] };

  const normalizedLesson = normalizeAr(ctx.lessonTitle ?? "");
  const lessonWords = new Set(contentWords(ctx.lessonTitle ?? ""));

  const sameSegmentTitles: string[] = [];
  const otherSegmentTitles: string[] = [];
  let lessonSegmentFound = false;

  /* حدد مقطع الدرس أولًا: مقطع يحمل وضعية مطابقة للدرس (تامة أو جزئية) */
  for (const [seg, sits] of Object.entries(bySubject)) {
    const hit = sits.some((s) => {
      const t = normalizeAr(s.title);
      return t === normalizedLesson || (t.includes(normalizedLesson) && normalizedLesson.length >= 6) || (normalizedLesson.includes(t) && t.length >= 6);
    });
    if (hit) {
      lessonSegmentFound = true;
      for (const s of sits) sameSegmentTitles.push(s.title);
      void seg;
      break;
    }
  }
  /* لم نجد المقطع عبر العنوان؟ استعمل مقطع الـsegment الوارد في السياق */
  if (!lessonSegmentFound && ctx.segment) {
    const segNorm = normalizeAr(ctx.segment);
    for (const [seg, sits] of Object.entries(bySubject)) {
      if (seg.includes(segNorm) || segNorm.includes(normalizeAr(seg))) {
        for (const s of sits) sameSegmentTitles.push(s.title);
        lessonSegmentFound = true;
        break;
      }
    }
  }
  /* كل المقاطع الأخرى — عناوينها أدلة خروج محتملة */
  for (const sits of Object.values(bySubject)) {
    for (const s of sits) {
      const inSameSegment = sameSegmentTitles.some((t) => normalizeAr(t) === normalizeAr(s.title));
      if (!inSameSegment) otherSegmentTitles.push(s.title);
    }
  }
  void lessonWords;
  return { sameSegmentTitles, otherSegmentTitles };
}

/* ═══════════ بركة الإثبات المعرفية للدرس ومقطعه ═══════════ */

interface EvidencePool {
  /** كلمات محتوى من مفاهيم/مضامين/تعريفات الدرس وإخوته في المقطع */
  words: Set<string>;
  /** مفاهيم جوهرية (للمطابقة الجزئية) */
  concepts: string[];
  /** سنوات موثقة للدرس ومقطعه */
  years: Set<string>;
  /** F4 (P3.1): الكلمات الجوهرية المميزة فقط — مفاهيم/تعريفات/أحداث
     التواريخ وعناوين وضعيات المقطع. التداخل مع النص الكامل للمذكرة
     (خلفيات كالحرب العالمية) ليس دليلًا — الجوهر هو الدليل. */
  coreWords: Set<string>;
}

function buildEvidencePool(ctx: ScopeContext, sameSegmentTitles: string[]): EvidencePool {
  const words = new Set<string>();
  const concepts: string[] = [];
  const years = new Set<string>();
  const coreWords = new Set<string>();

  /* عنوان الدرس نفسه دليل إثبات دائم (وجوهر) */
  for (const w of contentWords(ctx.lessonTitle ?? "")) {
    words.add(w);
    coreWords.add(w);
  }

  /* حقائق الدرس + وضعيات المقطع الشقيقة (الفرض يشمل مقطعه كله).
     F4 (P3.1): «إدماج كلي» ليس درسًا بل وضعية شاملة — إدراجه كtopic
     يجذب المطابقة الضبابية مذكرة خاطئة من مقطع آخر (مثل الحرب
     العالمية) فيلوث البركة — يُستثنى. */
  const topics = [
    ctx.lessonTitle,
    ...sameSegmentTitles.filter(
      (t) => normalizeAr(t) !== normalizeAr(ctx.lessonTitle ?? "") && !/إدماج/.test(t),
    ),
  ];
  for (const topic of topics) {
    try {
      const facts = buildKitFacts(ctx.level, ctx.subject, topic, ctx.segment);
      for (const c of facts.concepts) {
        concepts.push(c);
        for (const w of contentWords(c)) {
          words.add(w);
          coreWords.add(w);
        }
      }
      for (const k of facts.keyPoints) for (const w of contentWords(k)) words.add(w);
      for (const d of facts.dates) {
        years.add(d.year);
        for (const w of contentWords(d.event)) {
          words.add(w);
          coreWords.add(w);
        }
      }
      for (const def of facts.definitions) {
        concepts.push(def.term);
        for (const w of contentWords(def.term)) {
          words.add(w);
          coreWords.add(w);
        }
      }
      for (const inst of facts.instructions) for (const w of contentWords(inst)) words.add(w);
    } catch {
      /* موضوع بلا مذكرة — عنوانه وحده في البركة */
      for (const w of contentWords(topic)) words.add(w);
    }
  }
  /* عناوين وضعيات المقطع أدلة إثبات (وجوهر) أيضًا */
  for (const t of sameSegmentTitles) for (const w of contentWords(t)) {
    words.add(w);
    coreWords.add(w);
  }

  return { words, concepts, years, coreWords };
}

/* ═══════════ القرار ═══════════ */

const wordsOf = (s: string) => new Set(contentWords(s));

/* ═══ F4 (P3.1): الكلمات العامة لا تكفي وحدها لإثبات النطاق ═══
 * كلمة تظهر في ≥ 25% من مذكرات المنهاج (152) تُعد «عامة» — مثل
 * التاريخ/الحرب/العالم — فتداخلها مع سؤال ليس دليلًا على أن السؤال
 * من الدرس. تُحسب مرة واحدة (كسولة) حتميًا من نفس المصدر الرسمي. */
let commonWordsCache: Set<string> | null = null;
function commonCurriculumWords(): Set<string> {
  if (commonWordsCache) return commonWordsCache;
  const total = CURRICULUM_CONTENT.length || 1;
  const df = new Map<string, number>();
  for (const memo of CURRICULUM_CONTENT) {
    const text = `${memo.subject ?? ""} ${memo.competency ?? ""} ${memo.fullText ?? ""}`;
    for (const w of new Set(contentWords(text))) {
      df.set(w, (df.get(w) ?? 0) + 1);
    }
  }
  const threshold = total * 0.25;
  commonWordsCache = new Set([...df.entries()].filter(([, n]) => n >= threshold).map(([w]) => w));
  return commonWordsCache;
}

/**
 * فحص نطاق سؤال/وضعية واحد.
 * حتمي بالكامل: نفس المدخلات → نفس النتيجة دائمًا.
 * سؤال المادة الموازية (ورقة مشتركة) يُفحص ضد نطاقها الموازي.
 */
export function checkQuestionScope(
  question: { text: string; document?: string; subject?: string },
  ctx: ScopeContext,
  pool?: EvidencePool,
  index?: SituationIndex,
  cross?: PreparedScope["cross"],
): ScopeCheckResult {
  /* توجيه حسب المادة المصرّح بها في السؤال (الورقة المشتركة) */
  if (cross && question.subject && subjectId(question.subject) === subjectId(cross.subject)) {
    return checkAgainst(
      question,
      { ...ctx, subject: cross.subject, lessonTitle: cross.index.sameSegmentTitles[0] ?? ctx.lessonTitle },
      cross.pool,
      cross.index,
    );
  }
  return checkAgainst(question, ctx, pool ?? buildEvidencePool(ctx, (index ?? indexSituations(ctx)).sameSegmentTitles), index ?? indexSituations(ctx));
}

/** القرار الفعلي ضد سياق وبركة محددين */
function checkAgainst(
  question: { text: string; document?: string },
  ctx: ScopeContext,
  evidence: EvidencePool,
  idx: SituationIndex,
): ScopeCheckResult {
  const text = `${question.text ?? ""} ${question.document ?? ""}`.trim();
  if (!ctx.lessonTitle || text.length < 8) {
    return {
      verdict: "uncertain",
      code: "OUT_OF_SCOPE_UNCERTAIN",
      message: "نص الوضعية قصير جدًا أو سياق الدرس غير محدد — تعذر فحص النطاق حتميًا",
      evidence: "نص غير كافٍ",
    };
  }

  const qNorm = normalizeAr(text);
  const qWords = wordsOf(text);

  /* ═══ 1) دليل الخروج: عنوان وضعية رسمية كامل من مقطع آخر ═══ */
  const otherTitleHit = idx.otherSegmentTitles.find((t) => {
    const tNorm = normalizeAr(t);
    if (tNorm.length < 6) return false;
    /* مطابقة جزئية هادفة: العنوان داخل السؤال (تطبيعًا) */
    return qNorm.includes(tNorm);
  });

  if (otherTitleHit) {
    /* دليل إثبات مقابل: عنوان الدرس أو وضعية من مقطعه مذكورة أيضًا؟ */
    const inScopeTitleMentioned =
      qNorm.includes(normalizeAr(ctx.lessonTitle)) ||
      idx.sameSegmentTitles.some((t) => t !== ctx.lessonTitle && normalizeAr(t).length >= 6 && qNorm.includes(normalizeAr(t)));
    if (inScopeTitleMentioned) {
      return {
        verdict: "uncertain",
        code: "OUT_OF_SCOPE_UNCERTAIN",
        message: `الوضعية تجمع بين «${ctx.lessonTitle}» وموضوع «${otherTitleHit}» من مقطع آخر — راجع انتماءها للدرس`,
        evidence: `ذكر متزامن: ${otherTitleHit} + محتوى المقطع`,
      };
    }
    return {
      verdict: "out_of_scope",
      code: "OUT_OF_SCOPE_CONTENT",
      message: `الوضعية تتناول «${otherTitleHit}» وهي وضعية من مقطع آخر لا علاقة له بدرس «${ctx.lessonTitle}» — راجعها أو استبدلها`,
      evidence: `عنوان رسمي من مقطع آخر: ${otherTitleHit}`,
    };
  }

  /* ═══ 2) أدلة الإثبات (مرتبة بقوة الدلالة) ═══ */
  /* أ) عنوان الدرس أو إحدى وضعيات مقطعه مذكورة صراحة */
  if (qNorm.includes(normalizeAr(ctx.lessonTitle)) && normalizeAr(ctx.lessonTitle).length >= 6) {
    return { verdict: "in_scope", message: "عنوان الدرس مذكور في الوضعية", evidence: "عنوان الدرس" };
  }
  const siblingHit = idx.sameSegmentTitles.find(
    (t) => t !== ctx.lessonTitle && normalizeAr(t).length >= 8 && qNorm.includes(normalizeAr(t)),
  );
  if (siblingHit) {
    return { verdict: "in_scope", message: `الوضعية من مقطع الدرس («${siblingHit}»)`, evidence: `وضعية شقيقة: ${siblingHit}` };
  }

  /* ب) سنة موثقة من مذكرات الدرس/مقطعه */
  for (const year of evidence.years) {
    if (year && new RegExp(`(^|\\D)${year}(\\D|$)`).test(qNorm)) {
      return { verdict: "in_scope", message: "الوضعية تحمل سنة موثقة من مذكرات الدرس/مقطعه", evidence: `سنة ${year}` };
    }
  }

  /* ج) مفهوم جوهري (تطابق جزئي — كوكب ⊆ كوكبين) */
  for (const c of evidence.concepts) {
    const cNorm = normalizeAr(c);
    if (cNorm.length >= 4 && qNorm.includes(cNorm)) {
      return { verdict: "in_scope", message: "الوضعية توظف مفهومًا أساسيًا من الدرس", evidence: `مفهوم: ${c}` };
    }
  }

  /* د) F4/P3.1 — التداخل يثبت النطاق فقط بكلمة جوهرية مميزة:
     من مفاهيم الدرس/تعريفاته/أحداث تواريخه وعناوين مقطعه (coreWords)،
     وليست عامة في ربع المنهاج (commonCurriculumWords). التداخل بكلمات
     خلفية عامة من النص الكامل للمذكرة (حرب/عالمية...) ليس دليلًا. */
  const common = commonCurriculumWords();
  let overlap = 0;
  let coreDistinctive = 0;
  const matched: string[] = [];
  const matchedCore: string[] = [];
  for (const w of qWords) {
    if (w.length >= 3 && evidence.words.has(w)) {
      overlap++;
      matched.push(w);
      if (evidence.coreWords.has(w) && !common.has(w)) {
        coreDistinctive++;
        matchedCore.push(w);
      }
    }
  }
  if (coreDistinctive >= 1) {
    return { verdict: "in_scope", message: "الوضعية تتقاطع مع جوهر الدرس", evidence: `كلمات جوهرية مميزة: ${matchedCore.slice(0, 3).join("، ")}` };
  }

  /* ═══ 3) تعذر الحسم → لا يمر بصمت ═══ */
  return {
    verdict: "uncertain",
    code: "OUT_OF_SCOPE_UNCERTAIN",
    message:
      overlap >= 2
        ? `تداخل الوضعية مع درس «${ctx.lessonTitle}» بكلمات عامة فقط (${matched.slice(0, 3).join("، ")}) — لا يكفي لإثبات النطاق، راجعها يدويًا`
        : `تعذر إثبات ارتباط الوضعية بدرس «${ctx.lessonTitle}» حتميًا (بلا مفاهيم أو مضامين مشتركة) — راجعها يدويًا`,
    evidence: overlap >= 2 ? `كلمات عامة بلا مميزة: ${matched.slice(0, 3).join("، ")}` : overlap === 1 ? `تداخل ضعيف: ${matched[0] ?? ""}` : "لا تداخل مع مضامين الدرس",
  };
}

/** سياق فحص جاهز يُبنى مرة لكل وثيقة تقويم (لا لكل سؤال) */
export interface PreparedScope {
  ctx: ScopeContext;
  pool: EvidencePool;
  index: SituationIndex;
  /** نطاق المادة الموازية للورقة المشتركة (تاريخ ↔ جغرافيا) */
  cross?: {
    subject: string;
    pool: EvidencePool;
    index: SituationIndex;
  };
}

/**
 * المقطع الموازي للمادة الأخرى في الورقة المشتركة (تاريخ ↔ جغرافيا):
 * بنية الاختبار الرسمية تُسأل فيها المادتان معًا، فأسئلة المادة
 * الموازية تُفحص ضد مقطعها المتوازي — لا ضد بركة درس المادة الأولى.
 */
function buildCrossSubjectScope(ctx: ScopeContext, ownSegmentIndex: number): PreparedScope["cross"] {
  const ownId = subjectId(ctx.subject);
  if (ownId !== "sub-hist" && ownId !== "sub-geo") return undefined;
  const short = levelShort(ctx.level);
  const otherId = ownId === "sub-hist" ? "sub-geo" : "sub-hist";
  const otherSubject = ownId === "sub-hist" ? "الجغرافيا" : "التاريخ";
  const bySubject = (SITUATIONS as Record<string, Record<string, Record<string, { title: string }[]>>>)[short]?.[otherId];
  if (!bySubject) return undefined;
  const segNames = Object.keys(bySubject);
  /* ═══ موازاة بالمعنى لا بالرقم (إصلاح 2026-11-30) ═══
     مقاطع التاريخ (الوثائق · الوطني · العام) ومقاطع الجغرافيا (المجال ·
     السكان والتنمية · السكان والبيئة) متوازية في الدليل، لكن الترتيب
     الرقمي وحده كان يجعل درس الجغرافيا في المقطع الثالث يوازي «التاريخ
     العام» ⇒ تُعلَن أسئلة التاريخ OUT_OF_SCOPE_CONTENT ظلمًا. */
  const PARALLEL: Record<string, Record<string, string>> = {
    "sub-hist": { "الوثائق التاريخية": "المجال الجغرافي", "التاريخ الوطني": "السكان والتنمية", "التاريخ العام": "السكان والبيئة" },
    "sub-geo": { "المجال الجغرافي": "الوثائق التاريخية", "السكان والتنمية": "التاريخ الوطني", "السكان والبيئة": "التاريخ العام" },
  };
  const ownSegName = Object.keys((SITUATIONS as Record<string, Record<string, Record<string, unknown>>>)[short]?.[ownId] ?? {})[ownSegmentIndex] ?? "";
  const namedParallel = ownSegName ? PARALLEL[ownId]?.[ownSegName] : undefined;
  const segName = (namedParallel && segNames.includes(namedParallel) ? namedParallel : undefined)
    ?? segNames[ownSegmentIndex] ?? segNames[0];
  if (!segName) return undefined;
  const parallelTitles = bySubject[segName]!.map((x) => x.title);
  const otherSegmentTitles: string[] = [];
  for (const [seg, sits] of Object.entries(bySubject)) {
    if (seg === segName) continue;
    for (const x of sits) otherSegmentTitles.push(x.title);
  }
  /* البركة: حقائق وضعيات المقطع الموازي (بلا درس مرساة واحد) */
  const words = new Set<string>();
  const concepts: string[] = [];
  const years = new Set<string>();
  /* F4 (P3.1): بركة المادة الموازية بنفس بنية الجوهر المميز */
  const coreWords = new Set<string>();
  for (const t of parallelTitles) {
    for (const w of contentWords(t)) {
      words.add(w);
      coreWords.add(w);
    }
    try {
      const facts = buildKitFacts(ctx.level, otherSubject, t, segName);
      for (const c of facts.concepts) {
        concepts.push(c);
        for (const w of contentWords(c)) {
          words.add(w);
          coreWords.add(w);
        }
      }
      for (const k of facts.keyPoints) for (const w of contentWords(k)) words.add(w);
      for (const d of facts.dates) {
        years.add(d.year);
        for (const w of contentWords(d.event)) {
          words.add(w);
          coreWords.add(w);
        }
      }
    } catch {
      /* بلا مذكرة — العنوان يكفي */
    }
  }
  return {
    subject: otherSubject,
    pool: { words, concepts, years, coreWords },
    index: { sameSegmentTitles: parallelTitles, otherSegmentTitles },
  };
}

export function prepareScopeCheck(ctx: ScopeContext): PreparedScope {
  const index = indexSituations(ctx);
  const pool = buildEvidencePool(ctx, index.sameSegmentTitles);
  /* فهرس المقطع الخاص لتحديد الموازي */
  const short = levelShort(ctx.level);
  const ownId = subjectId(ctx.subject);
  const ownSegNames = Object.keys((SITUATIONS as Record<string, Record<string, Record<string, unknown>>>)[short]?.[ownId] ?? {});
  const ownSegmentIndex = Math.max(
    0,
    ownSegNames.findIndex((seg) =>
      (ctx.segment && (normalizeAr(seg).includes(normalizeAr(ctx.segment)) || normalizeAr(ctx.segment).includes(normalizeAr(seg)))) ||
      (index.sameSegmentTitles.length > 0 && (SITUATIONS as never as Record<string, Record<string, Record<string, { title: string }[]>>>)[short]?.[ownId]?.[seg]?.some((x) => normalizeAr(x.title) === normalizeAr(ctx.lessonTitle))),
    ),
  );
  return { ctx, pool, index, cross: buildCrossSubjectScope(ctx, ownSegmentIndex) };
}
