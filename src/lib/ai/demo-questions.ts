/**
 * ═══════════════════════════════════════════════════════════════════════════
 * باني أسئلة مسنَدة — Grounded Question Builder
 *
 * لماذا هذا الملف: تدقيق 2026-11-30 أثبت أن الباني السابق يذكر **عناوين**
 * عناصر التعلم ولا يستعمل **مضامينها**: 0/48 سؤالًا حمل مضمونًا معرفيًا،
 * و92 من 96 سؤالًا من الجزء الأول كان «سندها» إحالة صفحة لا نصًّا، و428 من
 * 430 إجابة كانت نصًّا قالبيًا غير قابل للتصحيح.
 *
 * المبدأ هنا: **كل سؤال يُبنى من حقيقة موجودة حرفيًا في عنصر التعلم** —
 * تاريخ، اسم، رقم، أو تعداد. والسؤال لا يقول «كما درسته في القسم» بل يطلب
 * محتوى محدَّدًا، ومفتاح الإجابة يحمل المحتوى نفسه، فيصير قابلًا للتصحيح.
 *
 * لا اختلاق: إن لم يكن في العنصر حقيقة قابلة للتحويل إلى سؤال، لا يُبنى منه
 * سؤال. وإن كانت الحقائق أقل من أسئلة الجزء الأول المطلوبة، تُبنى أسئلة أقل
 * بالوزن الرسمي نفسه (لا سؤال واحد يحمل 70% من العلامة).
 * ======================================================================== */

import type { ExamSourcePack } from "@/services/exam-source-pack";
import { rewriteMatchingSplit } from "@/services/exam-rubric";
import { cleanTitle, factContent, isRowWorthy, nameWords, NOT_A_CELL, splitParen, stripLeadLabel } from "@/lib/ai/element-text";

/* ── الحدّ الأدنى من شكل السؤال الذي يفهمه المخطط ─────────────────────── */
/** مولّدات وظيفية: تعريف مصطلح · تنقيح حفظ إلى فهم.
 *  ليست قوالب لغوية — كلٌّ منها له **معطى ومفتاح** من نصّ المذكرة. */
export type FunctionalQuestion = {
  type: "short";
  part: 1;
  text: string;
  instruction: string;
  answer: string;
  bloom: string;
  points?: number;
  subject?: string;
  grounding?: { element: string; fact?: string | undefined; origin: "element_fact" | "element_name" | "problem_situation" };
  /** الوسم الذي يجعل النسخ (variants) قابلة للقياس */
  functional?: "definition" | "discrimination";
};

export interface BuiltQuestion {
  type: "short" | "mcq" | "true_false" | "matching" | "integration";
  part: 1 | 2;
  /** مادة السؤال داخل ورقة مشتركة — يُضبط في `buildQuestionsForSubject` */
  subject?: string;
  text: string;
  instruction: string;
  context?: string;
  answer: string;
  /** يُضبط لاحقًا في `buildGroundedQuestions` توزيعًا متساويًا */
  points?: number;
  bloom: string;
  pairs?: { left: string; right: string }[];
  options?: { text: string; isCorrect: boolean }[];
  sources?: { label: string; text: string; origin?: string }[];
  /** من أين جاء السؤال — يُكتب في المخرج ليُتبع لا ليُدَّعى */
  grounding?: { element: string; fact?: string | undefined; origin: "element_fact" | "element_name" | "problem_situation" };
}

/* ═══════════════════════════════════════════════════════════════════════
 * 1) تفكيك عنصر التعلم إلى حقائق
 * ===================================================================== */

export interface ElementFact {
  /** اسم العنصر: «مراحل الاحتلال» */
  name: string;
  /** هل الاسم اسم فعلي؟ بعض العناصر تُخزَّن كقائمة بلا اسم («محو الأمية، تطوير
      التعليم، …») فتُعامل كمضمون لا كاسم — وإلا صار السؤال «صنّف محو الأمية
      ضمن: محو الأمية» دائريًا. */
  named: boolean;
  /** تفصيله الحرفي: «الحصار العسكري (1827-1830)، الهجوم…» */
  detail: string;
  /** الحقائق المفردة المستخرجة من التفصيل */
  facts: string[];
  /** أرقام/تواريخ داخل الحقائق */
  dates: string[];
}

/** تفكيك قائمة مفصولة بفواصل معقولة (، ؛ /) دون كسر الأقواس */
function splitList(detail: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let buf = "";
  for (const ch of detail) {
    if (ch === "(" || ch === "[") depth++;
    if (ch === ")" || ch === "]") depth--;
    if ((ch === "،" || ch === "," || ch === "؛" || ch === ";") && depth === 0) {
      if (buf.trim()) out.push(buf.trim());
      buf = "";
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

/* تصنيفات مصدرية تُخزَّن في المذكرة («المفاهيم: الحوار، التحيز…») — ليست
   معرفة تُسأل، وكانت تتسرّب إلى سطر السؤال حرفيًا (««المفاهيم: الحوار» ورد
   ضمن مضمون درس…»). تُعامل عنوانًا لا مضمونًا، ويُسقَط عنوانها من الحقائق. */
const GENERIC_LABEL = /^(المفاهيم|مفاهيم|مصطلحات|المصطلحات|ملاحظة|ملاحظات|توجيهات|إرشادات)\s*:?$/;

/** اسم صالح للاستشهاد في سؤال: قصير، بلا قائمة، ومفهومي */
/* عناصر المذكرات تحمل تعليمات وأنشطة لا معارف: «أنجز التمرين ص 42»، «اشرح
   العلاقة بين…»، «اكتب فقرة…». الاسم الذي يبدأ بفعل إجرائي ليس عنصرًا
   معرفيًا يمكن السؤال عنه، وكان يتسرّب عنوانًا في الجداول. */
const TASK_HEAD = /^(أنجز|انجز|اكتب|لخّص|لخص|اشرح|حلّل|حلل|عبّر|عبر|بيّن|اذكر|استخرج|قارن|صنّف|رتّب|أكمل|أتمم|طبّق|طبق|ناقش|حل|ادرس|لاحظ|اقرأ|استنتج|عرّف|أعط|أنجز)\s/;

function isUsableName(head: string, reject: string[] = []): boolean {
  const t = head.trim();
  if (t.length < 3 || t.length > 45) return false;
  if (/[،؛]/.test(t)) return false;
  if (GENERIC_LABEL.test(t)) return false;
  if (TASK_HEAD.test(t)) return false;
  if (reject.some((r) => r && (t.includes(r) || r.includes(t)))) return false;
  return true;
}

export interface NamedOptions {
  /** أسماء تُرفض لما يُبنى منها سؤال — تُمرَّر من المحرك في سياقه */
  rejectNames?: string[];
}

/**
 * يحوّل عناصر التعلم إلى حقائق قابلة للتقويم.
 * عنصر بلا تفصيل («المفاهيم») يُفصل مفرداته بالقائمة نفسها.
 */
export function parseElements(elements: string[], hints: NamedOptions = {}): ElementFact[] {
  const out: ElementFact[] = [];
  for (const raw of elements) {
    const text = (raw ?? "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const cut = text.search(/[:：]/);
    /* اسم المفهوم بلا ترقيم القائمة («أ. القضاء العادي» ← «القضاء العادي») */
    const head = stripLeadLabel((cut >= 0 ? text.slice(0, cut) : text).trim());
    const detail = (cut >= 0 ? text.slice(cut + 1) : "").trim();
    if (!head) continue;

    const facts0 = (d: string) =>
      splitList(d)
        .map((f) => f.replace(/[.؛]$/, "").trim())
        .filter((f) => f.length >= 3);

    const usableName = isUsableName(head, hints.rejectNames);
    /* (1) بلا نقطتين: إما عنوان («أسس السياسة الخارجية الجزائرية») وإما
       قائمة مضامين («التركيز على التنمية الشاملة، كبح النمو…»). الفارق
       عددي لا حدسي: قائمة = عنصران أو أكثر، أو نص طويل. */
    if (cut < 0) {
      const list = facts0(head);
      const looksLikeList = list.length >= 2 || head.length > 60;
      if (looksLikeList && list.length >= 2) {
        out.push({ name: "عناصر من الدرس", named: false, detail: head, facts: list, dates: [...new Set([...head.matchAll(/\d{3,4}/g)].map((m) => m[0]))] });
      } else {
        /* عنوان بلا مضمون: يصلح للتأطير، لا يولّد سؤالًا (لا اختلاق).
           والاسم الذي ليس عنوانًا معرفيًا (تعليمة/عنوان ورقة) يُسقَط كله. */
        if (usableName) out.push({ name: head, named: true, detail: "", facts: [], dates: [] });
      }
      continue;
    }

    /* (1ب) اسم يليه قوس فيه تعداد: «مدنية وسياسية (الحياة، الكرامة، المساواة…)».
       كان يُترك حقيقة واحدة طويلة، فيصير صفًّا في جدول التصنيف بعنوان طويل
       لا يصحّ أن يكون عنصرًا. الصواب: العنوان قبل القوس، والتعداد حقائقه. */
    const paren = head.match(/^([^\(]+?)\s*\((.+)\)\s*$/);
    if (cut < 0 && paren && isUsableName(paren[1]!.trim(), hints.rejectNames)) {
      const inner = facts0(paren[2]!);
      if (inner.length >= 2) {
        out.push({
          name: paren[1]!.trim(),
          named: true,
          detail: paren[2]!.trim(),
          facts: inner,
          dates: [...new Set([...inner.join(" ").matchAll(/\d{3,4}/g)].map((m) => m[0]))],
        });
        continue;
      }
    }

    /* (2) بنقطتين واسم مفهومي ⇒ عنصر مسمّى بمضمونه */
    if (usableName && detail) {
      const facts = facts0(detail);
      out.push({ name: head, named: true, detail, facts, dates: [...new Set([...detail.matchAll(/\d{3,4}/g)].map((m) => m[0]))] });
      continue;
    }

    /* (3) الاسم قائمة أو عام، أو المضمون فارغ: كل النص مضمون.
       الاسم «المفاهيم» تصنيف مصدري: يُسقَط، وتبقى مفرداته حقائق. */
    const full = detail ? (GENERIC_LABEL.test(head) ? detail : `${head}: ${detail}`) : head;
    const facts = facts0(full);
    if (facts.length) {
      out.push({ name: "عناصر من الدرس", named: false, detail: full, facts, dates: [...new Set([...full.matchAll(/\d{3,4}/g)].map((m) => m[0]))] });
    }
  }
  /* دمج غير المسمّاة في عنصر واحد (لا تكرار)، وإزالة تكرار الأسماء */
  const anonymous = out.filter((e) => !e.named);
  const named = new Map<string, ElementFact>();
  for (const e of out.filter((x) => x.named)) {
    const prev = named.get(e.name);
    if (!prev || e.facts.length > prev.facts.length) named.set(e.name, e);
  }
  const mergedAnon: ElementFact[] | [] = anonymous.length
    ? [{
        name: "عناصر من الدرس",
        named: false,
        detail: anonymous.map((a) => a.detail).join(" / "),
        facts: [...new Set(anonymous.flatMap((a) => a.facts))],
        dates: [...new Set(anonymous.flatMap((a) => a.dates))],
      }]
    : [];
  return [...named.values(), ...mergedAnon];
}

/** حقائق صالحة للاستعمال في سؤال اختيار/صح-خطأ (تحمل تمييزًا معرفيًا) */
function usableFacts(el: ElementFact): string[] {
  /* «دبلوماسي» و«مالي» حقائق صحيحة وإن كانت قصيرة؛ والحدّ الأدنى 3 حروف
     بدل 6 لأن ضيق البناء كان يحجب دروسًا كاملة («أشكال الدعم: سياسي،
     دبلوماسي، مالي، إنساني»). الإحالات («ص 42») تبقى مستبعدة. */
  return el.facts.filter((f) => f.length >= 3 && !/^(انظر|ص)\s*\d/.test(f));
}

/** حقائق تكفي لأن تُصنَّف في جدول: تشمل المفردات («طبيعتها»، «مصدرها») —
 *  وهي أوضح ما يُصنَّف. استبعادها كان يحجب الدروس المنهجية (الوثائق). */
function classifiableFacts(el: ElementFact): string[] {
  return usableFacts(el).filter((f) => f.length <= 45);
}

/* حقائق تُستشهد في سؤال «صنّف/استخرج» — أوسع من usableFacts:
 *  الاسم المجرّد («العدالة»، «الأمن») معرفة من الدرس وإن لم يكن «حكمًا».
 *  استبعاده كان يجعل ورقة «الصلح والوساطة» بسؤالين، والحدّ الرسمي ثلاثة. */
function citableFacts(el: ElementFact): string[] {
  /* «اذكر ثلاثة من «أهميته»» نتيجتها «التواصل» و«تقوية العلاقات» — كلمات
     مجرّدة لا تُعلَّم. المطلوب في هذا النوع مركّبات (كلمتان فأكثر)؛ والمفردات
     القصيرة تبقى لسؤال الاختيار حيث تُنسب إلى عنصرها فتُفهم. */
  return usableFacts(el).filter((f) => f.split(/\s+/).length >= 2);
}

/* ═══════════════════════════════════════════════════════════════════════
 * 1ب) الصياغة: الورقة كلها لدرس واحد — فلا يُعاد اسمه في كل سطر
 *
 * القياس قبل الإصلاح: 759/891 سؤالًا يحمل «درس «…»»، وجذع واحد تكرّر 208
 * مرات. اسم الدرس يُذكر مرة واحدة في الترويسة (وهي موجودة في كل ورقة)،
 * فإعادته في السؤال تُقرأ كآلة.
 *
 * وتُنوَّع الصيغة دوريًا (مكتبة per نوع) بدل جذع واحد، حتى لا يُحلّ السؤال
 * بالتعرّف على القالب.
 * ===================================================================== */

/** اختيار صيغة بالدور: حتمي (لا عشوائي) حتى تبقى الورقة قابلة للمراجعة. */
function rotate<T>(list: readonly T[], turn: number): T {
  return list[turn % list.length]!;
}

export const MCQ_STEMS = [
  "أيُّ ما يلي يندرج فعليًا ضمن «{element}»؟",
  "من بين ما يلي، ما الذي ينتمي إلى «{element}»؟",
  "أيُّ العناصر الآتية يُدرَج في «{element}» لا في غيره؟",
  "ما العنصر الذي ينضوي تحت «{element}» من بين ما يلي؟",
] as const;

export const ENUMERATE_STEMS = [
  "اذكر {count} من «{element}».",
  "استخرج من الدرس {count} تندرج ضمن «{element}».",
  "عدّد {count} تنتمي إلى «{element}» كما وردت في الدرس.",
] as const;

export const MATCHING_STEMS = [
  "صنّف العناصر الآتية في خانتها.",
  "رتّب كل عنصر في الخانة التي تنتمي إليها فعليًا.",
] as const;

export const TF_STEMS = [
  "«{fact}» يندرج ضمن «{element}».",
  "«{fact}» من مضمون «{element}».",
  "العبارة: «{fact}» تنتمي إلى «{element}».",
] as const;

/* ═══════════════════════════════════════════════════════════════════════
 * 2) بناء أسئلة الجزء الأول — مسنَدة، قابلة للتصحيح، غير مكررة
 * ===================================================================== */

interface PartOnePlan {
  questions: BuiltQuestion[];
  /** حقائق لم تتسع لها الأسئلة — تُستعمل في الإدماج */
  leftover: ElementFact[];
}

/**
 * حقائق مبعثرة من مواد أخرى — لبناء مشتتات (distractors) واقعية.
 * لا تُعرض إلا كخيارات خاطئة، ولا يُبنى منها سؤال.
 */
function distractorsFor(target: ElementFact, pool: ElementFact[]): string[] {
  const out: string[] = [];
  for (const el of pool) {
    if (el.name === target.name) continue;
    for (const f of usableFacts(el)) {
      if (target.facts.includes(f)) continue;
      out.push(f);
      if (out.length >= 6) return out;
    }
  }
  return out;
}

/**
 * يبني أسئلة الجزء الأول من حقائق العناصر.
 * `points` = نقاط الجزء الأول كاملًا (من المواصفة)، `maxQuestions` حدّ أعلى.
 */
export function lessonAnchored(name: string, lessonTitle: string): string {
  const n = (name ?? "").trim();
  /* ═══ مصدر واحد للضمائر ═══
     كان لهذه الدالة نمطها الخاص (`PRONOUN_RE`) لا يعرف «أهدافها» ولا
     «مضمونه» ولا «تحليلها»، فتمرّ خامّة في نصّ السؤال والخيارات (قِيس: 9
     مواضع في 24 ورقة). المرجع الآن قاموس `PRONOUN_HEAD` وحده. */
  if (!isPronounName(n) || !lessonTitle) return n;
  /* «أهميته» من درس «كذا» يذكر الدرس ولا يذكر ما يعود عليه الضمير. الصيغة
     المفهومة: «أهميته — أي <العنوان الحقيقي>» متبوعًا بالدرس عند الحاجة.
     (قِيس بالمعاينة: 10 مواضع مطبوعة، منها خيارات اختيار في 1م و2م.) */
  /* ═══ لا اقتباس متداخل ═══
     الصيغة القديمة: «… (وردت في درس «كذا»)» — تُطبع داخل «…» فيصير
     «ينتمي إلى «أنواع … (وردت في درس «وسائل الإعلام»)»»: ثلاثة أقواس تنصيب
     مفتوحة في سطر واحد (قِيس: 7 خيارات). التوسيع وحده يكفي؛ ولا يُضاف شرح
     بين قوسين إلى نصّ سيُقتبس. */
  /* ═══ الاسم الضميري خارج الاقتباس إن لم يُوسَّع ═══
     `lessonAnchored` تُدرَج داخل «…» في نصّ السؤال، فإن أُلحق بها
     «(وردت في درس «كذا»)» صار الاقتباس متداخلًا. تُوسَّع إن أمكن، وإلا
     تُترك كما هي — والدرس مذكور في ترويسة الورقة ووسم السؤال. */
  return pronounExpanded(n, lessonTitle) ?? n;
}

/** توسيع الاسم الضميري بعنوان درسه: «أنواعها» + «الوثيقة التاريخية» ⇒
 *  «أنواع الوثيقة التاريخية». العنوان من الورقة نفسها، فلا اختلاق مضمون:
 *  الضمير يعود على موضوع الدرس، وهذا كل ما يقوله النصّ لا أكثر. */
const PRONOUN_HEAD: Record<string, string> = {
  أنواعها: "أنواع", أنواعه: "أنواع",
  أهميته: "أهمية", أهميتها: "أهمية",
  خصائصه: "خصائص", خصائصها: "خصائص",
  مراحله: "مراحل", مراحلها: "مراحل",
  تعريفه: "تعريف", تعريفها: "تعريف",
  عناصره: "عناصر", عناصرها: "عناصر",
  مكوناته: "مكونات", مكوناتها: "مكونات",
  مظاهره: "مظاهر", مظاهرها: "مظاهر",
  أشكاله: "أشكال", أشكالها: "أشكال",
  طبيعته: "طبيعة", طبيعتها: "طبيعة",
  دلالاتها: "دلالات", شروطها: "شروط", شروطه: "شروط",
  خطواته: "خطوات", خطواتها: "خطوات", "خطوات دراستها": "خطوات دراسة",
  أهدافها: "أهداف", أهدافه: "أهداف", فوائدها: "فوائد",
  آلياتها: "آليات", مجالاتها: "مجالات", أمثلتها: "أمثلة", صورها: "صور",
  أسبابها: "أسباب", نتائجها: "نتائج", أساليبها: "أساليب", وسائلها: "وسائل",
  مهامها: "مهام", صلاحياتها: "صلاحيات", حقوقها: "حقوق", واجباتها: "واجبات",
  مبادئها: "مبادئ", قيمها: "قيم", أخطارها: "أخطار",
  تحليلها: "تحليل", مضمونه: "مضمون", مضمونها: "مضمون",
  مؤشراته: "مؤشرات", مؤشراتها: "مؤشرات", تصنيفه: "تصنيف", تصنيفها: "تصنيف",
  دورها: "دور", دوره: "دور",
};

/** هل الاسم ضميري مجرَّد («أهميته»، «أهدافها»، «تحليلها») لا يُفهم وحده؟ */
export function isPronounName(name: string): boolean {
  const t = (name ?? "").trim().replace(/^«|»$/g, "");
  return Object.prototype.hasOwnProperty.call(PRONOUN_HEAD, t);
}

export function pronounExpanded(name: string, lessonTitle: string): string | null {
  const raw = (name ?? "").trim();
  /* الصيغ الطويلة («خطوات دراستها»، «خطوات دراسته») لها رأسها الخاص، وإلا
     قُطع الضمير فبقي «خطوات» وحدها بلا موضوع. */
  const head = PRONOUN_HEAD[raw] ?? PRONOUN_HEAD[raw.replace(/\s.*$/, "")];
  if (!head) return null;
  const topic = (lessonTitle ?? "").trim();
  if (!topic) return null;
  return `${head} ${topic}`;
}

export function buildGroundedQuestions(
  elements: ElementFact[],
  opts: {
    lessonTitle: string;
    segment: string;
    subject: string;
    points: number;
    maxQuestions: number;
    minQuestions: number;
    /** منطقيا: يُسقَط كل اسم يطابقها («إدماج كلي — الصلح…» ليس عنصر مذكرة) */
    rejectNames?: string[];
    /** بدائل مثبتة من بنك المنهاج (مفاهيم/مصطلحات) لتكميل خيارات الاختيار */
    bankOptions?: string[];
    /** سماح تكميل المشتتات الناقصة: الورقة الشاملة تضبط أربعة خيارات لاحقًا،
     *  فسقوط اختيار كامل لأن المذكرة فقيرة الموارد يُفقر الورقة بلا داعٍ. */
    allowBankFill?: boolean;
  },
): PartOnePlan {
  if (opts.rejectNames?.length) {
    elements = elements.filter(
      (e) => !opts.rejectNames!.some((r) => r && (e.name.includes(r) || r.includes(e.name))),
    );
  }
  const withFacts = elements.filter((e) => usableFacts(e).length > 0);
  const named = withFacts.filter((e) => e.named);
  const anonymous = withFacts.filter((e) => !e.named);
  const usedFacts = new Set<string>();
  const questions: BuiltQuestion[] = [];

  const fresh = (el: ElementFact, n = 1) => usableFacts(el).filter((f) => !usedFacts.has(f)).slice(0, n);
  /* ═══ الاستهلاك على مستويين ═══
     `usedFacts` تاريخي: يمنع تكرار الإجابة الصحيحة في الورقة كلها (قرار
     سابق). والمولّد يحتاج أيضًا «ما استعملتُه في هذا السؤال»: عبارة صح/خطأ
     خاطئة تُعيد استخدام حقيقة سبق أن كانت إجابة صحيحة، وهذا لا يجعل الورقة
     متناقضة — لأن موضعها خاطئ. الخلط بين المستويين كان يمنع كل عبارة
     خاطئة (148 عبارة في 214 ورقة، صفر منها خاطئ). */
  const takenHere = new Set<string>();
  const takeHere = (facts: string[]) => facts.forEach((f) => takenHere.add(f));
  const consume = (facts: string[]) => facts.forEach((f) => usedFacts.add(f));

  /* ── مولّدات الأسئلة: كل واحد يعيد سؤالًا مسنَدًا أو null إن لم يبقَ مضمون.
        التوزيع دوري عليها بدل ترتيب ثابت، حتى تُستثمر كل الحقائق بدل أن
        يستهلك عنصرٌ واحد الميزانية كلها. ───────────────────────────── */
  type Gen = { (): (BuiltQuestion & { usedFacts?: string[] }) | null; };

  let mcqTurn = 0;
  let enumerateTurn = 0;
  let matchTurn = 0;
  let tfTurnText = 0;
  const mcqFor = (el: ElementFact): Gen => () => {
    const [fact] = fresh(el, 1);
    if (!fact) return null;
    /* المشتتات: من عناصر الدرس أولًا. ولا نطارد «المستعمل»: مشتتٌ كان إجابةً
       صحيحة في سؤال آخر لا يُناقض شيئًا (موضعه هنا خاطئ). */
    let wrong = distractorsFor(el, elements).filter((f) => f !== fact).slice(0, 3);
    /* ═══ إثراء المشتتات من بنك المصدر ═══
       عنصران في الدرس ⇒ لا سؤال اختيار ⇒ يُحجب درس. البنك يحمل موارد/مفاهيم
       مثبتة في حزمة الدرس، تصلح مشتتات **ولا تُسأل** (لا يُبنى منها سؤال):
       «نص رسالة بولينياك» خيار خاطئ أمام «طبيعتها» — سؤال معرفي لا اختلاق. */
    if (wrong.length < 3) {
      /* المشتت القصير يُقبل هنا لأنه **يُنسب إلى عنصره** في `frame` فيصير
         عبارة («خرائط الاحتلال — من عناصر «…»»). اشتراط ثلاث كلمات هنا كان
         يُفرغ دروسًا كاملة من أسئلتها (قِيس: درس بمصدرين قصيرين). */
      const bank = (opts.bankOptions ?? []).filter(
        (b) => b && b !== fact && !wrong.includes(b) && b.trim().split(/\s+/).filter(Boolean).length >= 2,
      );
      /* البنك نفسه قد يكرّر خيارًا معروضًا؛ لا نكرّر في ورقة التلميذ */
      for (let i = bank.length - 1; i >= 0; i--) if (bank.indexOf(bank[i]!) !== i) bank.splice(i, 1);
      wrong = [...wrong, ...bank].slice(0, 3);
    }
    /* ═══ خيار مفهوم لا اسم ضميري مجرَّد ═══
       «ينتمي إلى «أهميته» من درس «…»» يذكر الدرس ولا يذكر ما يعود عليه
       الضمير — والتلميذ لا يعرف أهميّة ماذا. الاسم الضميري يُستبدل بعنوانه
       الحقيقي (عنوان العنصر المسمّى)، والخيار الطويل القصير يُنسب إلى درسه. */
    const frame = (text: string, elName: string) => {
      const t = (text ?? "").trim();
      if (isPronounName(t)) {
        /* يُوسَّع بعنوان درسه؛ وإن تعذّر يُذكر الدرس بلا قوسين متداخلين. */
        const wide = pronounExpanded(t, opts.lessonTitle ?? "");
        return wide ?? `${t} (من درس ${opts.lessonTitle ?? ""})`;
      }
      return t.split(/\s+/).filter(Boolean).length >= 3 ? t : `${t} — من عناصر «${lessonAnchored(elName || el.name, opts.lessonTitle)}»`;
    };
    /* ═══ لا خياران بنصّ واحد ═══
       مذكرات المصدر تُكرّر الحقيقة نفسها في عنصرين («المفاهيم الأساسية: …
       كربون» في «علم الآثار» و«علماء الآثار»)، فيخرج السؤال بأربعة خيارات
       اثنان منها متطابقان — والتلميذ يرى خيارين متساويين وأحدهما صحيح.
       تُصفّى الخيارات بنصّها المعروض (بعد `frame`) لا بمصدرها. */
    const seen = new Set<string>([frame(fact, el.name).replace(/\s+/g, " ").trim()]);
    wrong = wrong.filter((w) => {
      const key = frame(w, elements.find((e) => e.facts.includes(w))?.name ?? "").replace(/\s+/g, " ").trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    /* أربعة خيارات شرطًا (ثلاثة مشتتات): بثلاثة خيارات لا يكون السؤال مطابقًا
       للمعيار الملزِم (رُصد في ورقتين). ومع `allowBankFill` تُكمَّل لاحقًا. */
    if (wrong.length < 3 && !opts.allowBankFill) return null;
    const options = [
      { text: frame(fact, el.name), isCorrect: true },
      ...wrong.map((w) => ({
        text: frame(w, elements.find((e) => e.facts.includes(w))?.name ?? ""),
        isCorrect: false,
      })),
    ];
    const shift = el.name.length % options.length;
    const shuffled = [...options.slice(shift), ...options.slice(0, shift)];
    const sources = [...new Set(wrong.map((w) => elements.find((e) => e.facts.includes(w))?.name ?? "عنصر آخر"))];
    return {
      type: "mcq",
      part: 1,
      /* اسم الدرس في الترويسة مرة واحدة — لا في كل سؤال (كان 759/891). */
      text: rotate(MCQ_STEMS, mcqTurn++).replace("{element}", lessonAnchored(el.name, opts.lessonTitle)),
      /* «اختر» و«اذكر» معرفة (1) والوسم فهم (2): الفعل يجب أن يكون من عائلة
         الوسم — «وضّح» (فهم) ثم الاختيار. */
      instruction: "اختر الإجابة الصحيحة الوحيدة، ثم وضّح في سطر واحد ما تستند إليه من الدرس.",
      answer: `الصحيحة: «${fact}».\nالخيارات الأخرى تنتمي إلى ${sources.join(" / ")} — الخلط بينها وبين «${el.name}» خطأ معرفي.`,
      bloom: "understand",
      options: shuffled,
      grounding: { element: el.name, fact, origin: "element_fact" },
      /* المشتتات تُستهلك كذلك: ظهورها لاحقًا كإجابة صحيحة يجعل الورقة
         تبدو متناقضة أمام التلميذ. */
      usedFacts: [fact, ...wrong],
    };
  };

  /* اختيار للعنصر المجهول الاسم: «أيُّ ما يلي ورد في الدرس؟» — والمشتتات
     من عناصر أخرى (أو كلمات لا ترد في المذكرة)، فلا يُسأل عن عنوان لا وجود له. */
  const anonMcqFor = (el: ElementFact): Gen => () => {
    const [fact] = fresh(el, 1);
    if (!fact) return null;
    let wrong = distractorsFor(el, elements).filter((f) => f !== fact).slice(0, 3);
    /* ═══ أربعة خيارات دائمًا (معيار ملزِم: اختيار بأربعة وصحيح واحد) ═══
       كان الشرط «مشتتَّيْن على الأقل» فخرجت أسئلة بثلاثة خيارات (قِيس: 3
       أوراق). تُكمَّل من بنك المصدر بعبارات (ثلاث كلمات فأكثر)، وإن لم تكتمل
       أربعة فلا سؤال — لا خيار ناقص في ورقة مطبوعة. */
    /* الخيار يبقى أربعة: المشتت القصير («النوادي») يُنسب إلى عنصره فلا يكون
       كلمة معزولة — والحجب يقع على الطريق العام (حدّ ثلاثة أسئلة) لا هنا،
       فحجبُ سؤالٍ واحد كان يجرّ «تعذّر التوليد» إلى دروس سليمة (قِيس). */
    if (wrong.length < 3) {
      const frameOpt = (w: string): string => {
        const t = (w ?? "").trim();
        if (isPronounName(t)) {
          const wide = pronounExpanded(t, opts.lessonTitle ?? "");
          return wide ?? `${t} (من درس ${opts.lessonTitle ?? ""})`;
        }
        if (t.split(/\s+/).filter(Boolean).length >= 3) return t;
        const owner = elements.find((e) => e.facts.includes(t))?.name ?? el.name;
        return `${t} — من عناصر «${lessonAnchored(owner, opts.lessonTitle)}»`;
      };
      const bank = (opts.bankOptions ?? []).filter((b) => b && b !== fact && !wrong.includes(b));
      wrong = [...wrong, ...bank.map(frameOpt)].slice(0, 3);
    }
    if (wrong.length < 3 && !opts.allowBankFill) return null;
    /* ═══ لا خيار من كلمة أو كلمتين ═══
       «الجلسة العلنية» وحدها لا تُقارن بجملة، والتلميذ يختارها بالشكل لا
       بالمعرفة. الخيار الصحيح القصير يُنسب إلى درسه («… في درس «كذا»»)،
       والمشتت القصير يُستبعد. (قِيس في 4م/مدنية ف1.) */
    const frame = (w: string): string => {
      const t = (w ?? "").trim();
      if (isPronounName(t)) {
        const wide = pronounExpanded(t, opts.lessonTitle ?? "");
        return wide ?? `${t} (من درس ${opts.lessonTitle ?? ""})`;
      }
      return t.split(/\s+/).filter(Boolean).length >= 3 ? t : `${t} — من مضمون ${lessonAnchored(el.name, opts.lessonTitle)}`;
    };
    const options = [
      { text: frame(fact), isCorrect: true },
      ...wrong.map((w) => ({ text: frame(w), isCorrect: false })),
    ];
    return {
      type: "mcq",
      part: 1,
      text: "أيُّ العناصر الآتية ورد نصًّا في مضمون الدرس؟",
      instruction: "اختر الإجابة الصحيحة الوحيدة.",
      answer: `الصحيحة: «${fact}».\nالخيارات الأخرى ليست من مضمون هذا الدرس.`,
      bloom: "remember",
      options,
      grounding: { element: el.name, fact, origin: "element_fact" },
      usedFacts: [fact, ...wrong],
    };
  };

  const enumerateFor = (el: ElementFact): Gen => () => {
    /* حقيقتان على الأقل، أو حقيقة واحدة للعنصر المجهول (يُسأل عنها بلا اسم) */
    const facts = citableFacts(el).filter((f) => !usedFacts.has(f)).slice(0, 3);
    if (facts.length < (el.named ? 2 : 1)) return null;
    /* ═══ عنصر مجهول الاسم لا يُسأل عنه باسمه ═══
       «اذكر ثلاثة عناصر من «عناصر من الدرس»» دائري ولا معنى له. الصياغة
       المسنَدة: «اذكر ثلاثة من مضمون الدرس الواردة في …» — أو نُبقي العنوان
       فقط إن كان العنصر مسمّى فعلًا. */
    if (!el.named) {
      return {
        type: "short",
        part: 1,
        text:
          facts.length === 1
            ? `اذكر عنصرًا واحدًا مما ورد نصًّا في مضمون الدرس.`
            : `اذكر ${facts.length === 2 ? "عنصرين" : "ثلاثة عناصر"} مما ورد نصًّا في مضمون الدرس.`,
        /* «أجب بدقة» يُقرأ فعلًا («دق» داخل «بدقة») فيُرفع مطلب سؤال تذكّر.
           الصياغة تبدأ بفعل معرفة صريح من الجدول. */
        instruction: "اذكرها كما وردت في مضمون الدرس، بلا شرح مطوّل.",
        answer:
          `عناصر الإجابة (${facts.length}): ${facts.map((c) => `«${c}»`).join(" — ")}.\n` +
          `يُقبل: العنصر بلفظه الوارد في الدرس.\nلا يُقبل: عنصر من درس آخر أو تعميم بلا تسمية.\n` +
          `توزيع العلامة: ${(Math.round((1 / facts.length) * 100) / 100).toFixed(2)} لكل عنصر صحيح.`,
        bloom: "remember",
        grounding: { element: el.name, fact: facts[0], origin: "element_fact" },
        usedFacts: facts,
      } as BuiltQuestion & { usedFacts?: string[] };
    }
    return {
      type: "short",
      part: 1,
      text: rotate(ENUMERATE_STEMS, enumerateTurn++).replace(
        "{element}",
        lessonAnchored(el.name, opts.lessonTitle),
      ).replace("{count}", facts.length === 2 ? "عنصرين" : "ثلاثة عناصر"),
      instruction: `اذكر ${facts.length === 2 ? "عنصرين" : "ثلاثة عناصر"} من مضمون الدرس كما وردت، بلا شرح مطوّل.`,
      /* ═══ معيار قبول صريح بدل «تُقبل كل صياغة» ═══
         الإذن العام (264 مفتاحًا) يجعل التصحيح تقديرًا مزاجيًا. هنا: العناصر
         المنتظرة بالأسماء، وما يُقبل لكل عنصر، وما لا يُقبل، وتوزيع العلامة
         على العناصر بالعدل. */
      answer:
        `عناصر الإجابة (${facts.length}): ${facts.map((c) => `«${c}»`).join(" — ")}.\n` +
        `يُقبل: العنصر بلفظه أو بمرادفه المباشر من المذكرة (مثال: ${
          facts[0] ? `«${facts[0]}» أو ما يؤدّي معناها` : "المصطلح كما ورد"
        }).\n` +
        `لا يُقبل: التعميم بلا مصطلح، أو عنصر من درس آخر، أو شرح مطوّل يغني عن التسمية.\n` +
        `توزيع العلامة: ${(Math.round((1 / facts.length) * 100) / 100).toFixed(2)} لكل عنصر صحيح (${facts.length} عناصر)، ولا تُخصم علامة عنصرين لصالح الثالث.`,
      bloom: "remember",
      grounding: { element: el.name, fact: facts[0], origin: "element_fact" },
      usedFacts: facts,
    };
  };

  /* ═══ صح/خطأ: ليست سؤالًا واحدًا بل **عائلته** ═══
     العيب المقيس: 59/59 عبارة مفتاحها «✔ صحيحة»، فتُنجَز بوضع ✔ في كل خانة.
     الحلّ على ثلاث درجات:
       (أ) عبارة صحيحة من عنصرها + تعليل بمضمون العنصر.
       (ب) عبارة **خاطئة** بإسناد حقيقة من عنصر إلى عنصر آخر — الخطأ محسوب
           ومعلوم (لا تحريف مصطنع)، والتعليل يذكر موضعها الصحيح.
       (ج) تحريف كلمة مفتاحية في حقيقة تعليلية (≥5 كلمات) بالاستبدال من
           عائلة دلالية معلنة؛ والتحريف لا يقع على أرقام أو تواريخ. */
  const SWAPS: [RegExp, string][] = [
    [/عدم/g, "دوام"],
    [/احترام/g, "إهمال"],
    [/تحديد/g, "إلغاء"],
    [/تقوية/g, "إضعاف"],
    [/تجنب/g, "تكرار"],
    [/الحرص/g, "التهاون"],
    [/زيادة/g, "نقصان"],
    [/الابتعاد/g, "الإقبال"],
    [/التخفيف/g, "تعميق"],
    [/الإنصات/g, "المقاطعة"],
  ];
  const corrupt = (fact: string): { text: string; why: string } | null => {
    if (/\d/.test(fact)) return null;
    for (const [re, to] of SWAPS) {
      if (re.test(fact) && !fact.includes(to)) {
        return { text: fact.replace(re, to), why: `الصواب «${fact}» لا «${fact.replace(re, to)}».` };
      }
    }
    return null;
  };

  /** حقيقة من عنصر آخر، للعبارة الخاطئة — تُستهلك كي لا تصير إجابة صحيحة لاحقًا */
  const foreignFact = (
    el: ElementFact,
    pool: ElementFact[],
  ): { fact: string; owner: string } | null => {
    /* ═══ عيب رآه المدقّق في مخرَج فعلي ═══
       ««تنمية المواهب» من عناصر «فوائد الانخراط»، لا من «عناصر من الدرس»» —
       عنوان «عناصر من الدرس» ليس خانة معنى. العبارة الخاطئة لا تُبنى إلا إذا
       كان **لعنهور** الوهم عنوانًا حقيقيًا و**لعنصر** السؤال عنوانًا حقيقيًا.
       وإلا: لا عبارة خاطئة (تُصاغ بالتحريف إن أمكن، وإلا لا سؤال). */
    if (!el.named) return null;
    for (const other of pool) {
      if (other === el || !other.named) continue;
      const f = usableFacts(other).find((x) => !takenHere.has(x) && x.split(/\s+/).length >= 2);
      if (f) return { fact: f, owner: other.name };
    }
    return null;
  };

  let tfTurn = 0;
  /* صيغة العبارة بالدور — من مكتبة TF_STEMS، ومنها صيغة للعنصر المجهول الاسم */
  const pickStatement = (el: ElementFact): string =>
    el.named
      ? rotate(TF_STEMS, tfTurnText++)
      : "«{fact}» ورد نصًّا في مضمون الدرس.";
  const trueFalseFor = (el: ElementFact, pool: ElementFact[] = []): Gen => () => {
    /* عبارة صح/خطأ تحتاج معنى: كلمة مفردة («عمرانية») ليست حكمًا يُصحّح */
    /* حقيقة تحمل عنوان الدرس نفسه ليست سؤالًا (««حقوق الإنسان» ورد في درس
       «حقوق الإنسان»») — تُستبعد. */
    const fact = usableFacts(el).find(
      (f) =>
        !usedFacts.has(f) &&
        !takenHere.has(f) &&
        /* عنصر مسمّى: ««مصدرها» ورد ضمن «تقديم الوثيقة»» عبارة صحيحة قابلة
           للتصحيح. عنصر مجهول: نحتاج حكمًا من كلمتين على الأقل. */
        (el.named || f.split(/\s+/).length >= 2) &&
        norm(f) !== norm(opts.lessonTitle),
    );
    if (!fact) return null;
    /* حتمية عن قصد: البديل العشوائي يجعل الورقة نفسها تخرج مختلفة في كل
       تشغيل، فيستحيل ضبط الاختبار والمراجعة. نُبدّل بالدور. */
    tfTurn += 1;
    /* الدور يحدّد التفضيل، لا الحكم: إن تعذّرت الصياغة في دورها، نُنتج
       العبارة الخاطئة بدل إسقاط السؤال. */
    const preferFalse = tfTurn % 2 === 0;

    /* (ب) خاطئة بإسناد من عنصر آخر — أصدق أنواع الخطأ وأقربها إلى خطأ
       المتعلم الفعلي (الخلط بين عنصرين من الدرس نفسه) */
    const falseTry = preferFalse ? (foreignFact(el, pool) ?? (corrupt(fact) ? { fact, owner: "" } : null)) : null;
    const wrong = falseTry && falseTry.owner ? falseTry : null;
    const broken = falseTry && !falseTry.owner ? corrupt(fact) : null;
    /* عبارة خاطئة تمامًا كالعبارة الصحيحة: بلا اختلاف بين «✔» و«✘» في
       النتيجة، يصير النوع سؤالًا مجانيًا — وهذا ما قِيس في الجولة السابقة
       (كل العبارات صحيحة). */
    const useFalse = Boolean(wrong || broken);
    /* الصيغة واحدة للصواب والخطأ: الاختلاف في **مضمون** العبارة لا في قالبها،
       وإلا عرف التلميذ الجواب من الشكل. واسم الدرس خارج النص (في الترويسة). */
    const pool0 = pickStatement(el);
    /* عنوان العرض لا عنوان المصدر: اسم ملتصق بجملة («مهام وصلاحيات… . العمل
       مع…») يُطبع بجملته في نصّ السؤال، فلا يفهمه التلميذ. `cleanTitle` تعيد
       العنوان وحده — والمضمون يبقى كما هو. */
    const label = lessonAnchored(cleanTitle(el.name), opts.lessonTitle);
    const statement = wrong
      ? pool0.replace("{fact}", wrong.fact).replace("{element}", label)
      : broken
        ? pool0.replace("{fact}", broken.text).replace("{element}", label)
        : pool0.replace("{fact}", fact).replace("{element}", label);

    const why = wrong
      ? `✘ خاطئة. «${wrong.fact}» من عناصر «${wrong.owner}»، لا من «${el.name}». الصواب: ${el.facts
          .slice(0, 3)
          .map((f) => `«${f}»`)
          .join(" / ")}.`
      : broken
        ? `✘ خاطئة. ${broken.why}`
        : `✔ صحيحة. لأن «${fact}» ورد نصًّا في ${el.named ? `عنصر «${el.name}»` : "مضمون الدرس"}: ${el.detail.slice(0, 160)}.`;

    return {
      type: "true_false",
      part: 1,
      text: statement,
      /* «علّل» تحليل (المستوى 4) والسؤال موسوم فهمًا (2): فارق مستويين كامل
         يُنذر VE-04 بلا سبب. الفعل من عائلة الوسم: «اشرح». */
      instruction: "اشرح اختيارك في سطر واحد بعد وضع العلامة (✔) أو (✘) أمام العبارة.",
      /* المخطط لا يعرف «حقل صحة» في صح/خطأ، والمصحّح يحتاج موضع العلامة.
         فنكتبها خيارين صريحين — نفس ما يفعله التصحيح الآلي في المنصة. */
      options: [
        { text: "✔", isCorrect: !useFalse },
        { text: "✘", isCorrect: useFalse },
      ],
      answer: why,
      bloom: "understand",
      grounding: { element: el.name, fact: wrong ? wrong.fact : fact, origin: "element_fact" },
      usedFacts: wrong ? [wrong.fact] : [fact],
    };
  };

  const compareFor = (): BuiltQuestion | null => {
    const [a, b] = named;
    if (!a || !b || questions.some((q) => /^فرّق بين/.test(q.text))) return null;
    return {
      type: "short",
      part: 1,
      text: `فرّق بين «${a.name}» و«${b.name}».`,
      instruction: "قدّم فرقين على الأقل، مستندًا إلى ما ورد في الدرس لا إلى تعريف عام.",
      answer: `عناصر الإجابة:\n• «${a.name}»: ${a.detail.slice(0, 160)}\n• «${b.name}»: ${b.detail.slice(0, 160)}\n• الفرقان: اختلاف الطبيعة/المجال، واختلاف الأمثلة المذكورة في كل عنصر.\nيُقبل: فرقان صريحان، كل واحد بمثال من الدرس.\nلا يُقبل: تعداد تعريفين بلا مقارنة، أو فرق عام لا يستند إلى الدرس.\nتوزيع العلامة: نصف العلامة لكل فرق صحيح.`,
      bloom: "analyze",
      grounding: { element: `${a.name} / ${b.name}`, origin: "element_fact" },
    };
  };

  /* ═══════════════════ مولّدان وظيفيان ═══════════════════
     قياس 2026-10-17 على مذكرة «الحوار + التنظيمات»: المخزون 7 أسئلة، كلها
     remember/understand، وصفر سؤال تعريف أو موازنة. والورقة المدرسية الحقيقية
     تفتتح بـ«عرّف المصطلحين» وتثبّت التمييز بين «التحيّز» و«التجريح». هذان
     المولّدان يغطيان الفجوتين **من نصّ المذكرة فقط**:
       • تعريف: المفتاح هو تعريف المذكرة حرفيًّا (تفصيل العنصر).
       • تمييز: معطى يُخزَن بوصفه تعريفًا مغلوطًا/صحيحًا لعنصرين متجاورين.
     ولا يُنتَج سؤال إن لم يوجد نصّ يسنده — النقص يُعلَن لا يُلفَّق. */

  /** تعريف مصطلح مسمّى: يُطلب تعريفه بلفظه لا بأسلوب حر */
  /* ═══ القرين: مفهوم **لا حاوٍ ولا محوًى ولا متشارك العنوان ═══
     رُصد في التنفيذ الأول: «عرّف المصطلحين: «الحوار»، «شروط الحوار»» — والثاني
     جزء من الأول، فالتعريف يُكرَّر. القاعدة نفسها المطبَّقة في التنقيح:
     صالحٌ للتعريف ما ليس اسمًا حاويًا للآخر، ولا يتشارك معه كلمة دالة. */
  const CONTAINER = /^(?:شروط|خصائص|أنواع|مظاهر|عناصر|أهداف|أهمية|فوائد|مراحل|خطوات|مكونات)\s+/;
  const headWords = (t: string): string[] =>
    t.split(/\s+/).filter((w) => w.length >= 4 && !/^(?:في|من|على|عن|التي|الذي)$/.test(w));
  /** أزواج استُهلكت (تعريف/تنقيح) — لا يُسأل عن الزوج نفسه مرتين */
  const usedPairs = new Set<string>();
  const pairKey = (a: ElementFact, b: ElementFact): string => [a.name, b.name].sort().join("|");
  /* ═══ اسم ضميري ليس مصطلحًا ═══
     «أنواعها»، «مراحلها»، «خصائصها» أسماء تعود على مفهوم في الدرس، ولا تصلح
     طرفًا في سؤال («عرّف: «مراحلها»» لا معنى له). رُصد في 4 أوراق من 24 عند
     تعميم المولّدَين على المستويات كلها — فالقاعدة تُطبَّق هنا لا في الورقة. */
/* `تعريف X` و`مفهوم X` اسمان صالحان بشرط أن يحملا مفهومًا بعدهما */
  const usableTerm = (n: string): boolean => {
    const t = n.trim();
    if (!t || PRONOUN_TERM.test(t) || GENERIC_HEAD.test(t)) return false;
    if (/^(?:تعريف|مفهوم)$/.test(t)) return false;
    /* ═══ ضميرٌ ملتصق بلا «ال» ═══
       «مواجهته»، «أنواعه»، «خصائصها»: اسم + ضمير عائد. المصطلح العربي الحقيقي
       Ending-ha يبدأ غالبًا بأل («المياه»، «الوجاهة»)، فيُرفض المضاف غير المعرّف
       وينجو المعرّف. (رُصد في ورقة 1م: «عرّف: تعريف تقبل الآخر، مواجهته».) */
    if (/(?:ه|ها|هم|هن)$/.test(t) && !/^ال/.test(t)) return false;
    return true;
  };
  /** الاسم كما يُطبع: تُجرَّد «تعريف/مفهوم» البادئة («تعريف الجمعيات» ← «الجمعيات») */
  const termLabel = (n: string): string => n.trim().replace(/^(?:تعريف|مفهوم)\s+/, "").trim();
  const comparablePair = (a: ElementFact, b: ElementFact): boolean => {
    if (!a.named || !b.named || a.name === b.name) return false;
    if (!usableTerm(a.name) || !usableTerm(b.name)) return false;
    if (a.name.includes(b.name) || b.name.includes(a.name)) return false;
    if (CONTAINER.test(a.name) || CONTAINER.test(b.name)) return false;
    const wa = headWords(a.name);
    const wb = headWords(b.name);
    return !wa.some((w) => wb.includes(w));
  };

  const definitionFor = (el: ElementFact): (() => FunctionalQuestion | null) => () => {
    if (!el.named || !el.detail || el.detail.length < 25) return null;
    if (!usableTerm(el.name)) return null;
    if (questions.some((q) => q.type === "short" && /^عرّف /.test(q.text))) return null;
    /* **مصطلحان** لا ثلاثة: الورقة الحقيقية تطلب «عرّف المصطلحين الآتيين».
       والقرين يُختار قريبًا في الطول لا عشوائيًّا، ومفهومًا مستقلًّا لا جزءًا. */
    /* ═══ ثلاثة مصطلحات في سؤال التعريف ═══
       طلب الأستاذ: سؤال التعريفات أقصر. الجذع كان طويلًا («عرّف المصطلحين
       الآتيين») ويحمل مصطلحين؛ صار: «عرّف المصطلحات التالية:» بثلاثة
       مصطلحات — جذعٌ أقصر ومطلبٌ أوفر في السطر نفسه. */
    const mates = named
      .filter((x) => x !== el && x.detail && x.detail.length >= 25 && comparablePair(el, x) && !usedPairs.has(pairKey(el, x)))
      .sort((a, b) => Math.abs(a.detail.length - el.detail.length) - Math.abs(b.detail.length - el.detail.length))
      .slice(0, 2);
    if (!mates.length) return null;
    const terms = mates.map((x) => termLabel(x.name));
    /* الزوج يُستهلك: كان التنقيح يستعمل **نفسه** فيُسأل عن «الحوار/الجمعيات»
       مرتين في ورقة واحدة (رُصد في التشغيل الأول). */
    for (const mate of mates) usedPairs.add(pairKey(el, mate));
    const allTerms = [`«${termLabel(el.name)}»: ${el.detail}`, ...mates.map((m) => `«${termLabel(m.name)}»: ${m.detail}`)];
    return {
      type: "short",
      part: 1,
      text: `عرّف المصطلحات التالية: «${termLabel(el.name)}»، ${terms.map((t) => `«${t}»`).join("، ")}.`,
      instruction: "عرّف كل مصطلح كما ورد في الدرس (المعنى الجامع أولًا، ثم ما يميّزه).",
      answer:
        `عناصر الإجابة:\n` +
        allTerms.map((t) => `• ${t}`).join("\n") +
        `\nيُقبل: المعنى الصحيح ولو بأسلوب التلميذ، بشرط ذكر ما يميّز المصطلح.\nلا يُقبل: الخلط بين المصطلحات أو تعريف عام لا يمتّ إلى الدرس.\nتوزيع العلامة: تُقسم علامة السؤال على عدد المصطلحات بالتساوي.`,
      bloom: "remember",
      functional: "definition",
      grounding: { element: el.name, origin: "element_name" },
    };
  };

  /** تنقيح: قاعدة/تعريف من المذكرة يُقدَّم نصًّا، ويُطلب ردّ ادّعاء يخالفها.
   *  هذا هو الفرق بين «صح/خطأ» (يوافق بلا معرفة) و«تنقيح» (يستدعي القاعدة). */
  const discriminationFor = (el: ElementFact): (() => FunctionalQuestion | null) => () => {
    if (!el.named || !el.detail || el.detail.length < 25) return null;
    if (!usableTerm(el.name)) return null;
    /* ═══ القرين يُختار قابِلًا للالتباس لا أيّ عنصر ═══
       «الحوار وشروط الحوار شيء واحد» خلطٌ مصطنع: الثاني جزء من الأول.
       يُرفض القرين إذا كان: (أ) اسمًا حاويًا للمفهوم نفسه («شروط X»/«خصائص X»
       حيث X هو القرين)، أو (ب) يتشارك معه كلمة دالة، أو (ج) أحدهما يحتوي اسم
       الآخر. وإلا فالسؤال يلفّق خطأً لا يقع فيه تلميذ. */
    const other = named.find(
      (x) => x !== el && x.detail && x.detail.length >= 20 && comparablePair(el, x) && !usedPairs.has(pairKey(el, x)),
    );
    if (!other) return null;
    if (questions.some((q) => q.type === "short" && /يخلط بين/.test(q.text))) return null;
    usedPairs.add(pairKey(el, other));
    const ruleFact = usableFacts(el)[0] ?? el.detail.slice(0, 120);
    return {
      type: "short",
      part: 1,
      text:
        `قال أحد التلاميذ: «${el.name} و${other.name} شيء واحد».\n` +
        `اعتمادًا على الدرس، صحّح هذا الخلط: بيّن ما يميّز «${el.name}» عمّا هو في «${other.name}».`,
      instruction: "صحّح الخطأ بمورد واحد من الدرس لكل مفهوم، ثم اذكر الفرق في سطر.",
      answer:
        `عناصر الإجابة:\n• «${el.name}»: ${el.detail.slice(0, 180)}\n• «${other.name}»: ${other.detail.slice(0, 180)}\n` +
        `• الفرق: اختلاف طبيعة كل مفهوم ومجاله كما ورد في الدرس (لا خلط بين اللفظين).\n` +
        `مورد مسند من الدرس: «${ruleFact}»\nيُقبل: تصحيح صريح + مورد من الدرس.\nلا يُقبل: إعادة التعريفين بلا بيان الفرق.\nتوزيع العلامة: نصف للتصحيح، ونصف للفرق المسنَد.`,
      bloom: "understand",
      functional: "discrimination",
      grounding: { element: `${el.name} / ${other.name}`, origin: "element_fact" },
    };
  };

  /* ═══ تطبيق (apply) ═══
     أقرب ما يمكن بلا اختلاق: الحالة المذكورة في **مذكرة الدرس نفسها** (عنصر
     يبدأ بـ«مثال/أمثلة/تطبيق/حالة/نشاط»)، ويُطلب تصنيفها أو مطابقتها بمفهوم
     من الدرس. السؤال يقيس نقل المعرفة إلى الحالة، لا استرجاع التعريف.
     ولو لم تكن في المذكرة حالة، لا يُبنى سؤال تطبيق (لا نلفّق حالة). */
  /* العنوان قد يكون مركّبًا: «أمثلة على المساهمة / فوائد المساهمة / نشاط
     المجموعة» — فالفحص على أي مقطع في العنوان لا على بدايته فقط. */
  const CASE_HEAD = /(^|\/|—|-)\s*(مثال|أمثلة|تطبيق|تطبيقات|حالة|حالات|نشاط|أنشطة|وضعية)/;
  const caseElements = named.filter((e) => CASE_HEAD.test(e.name));

  /* ═══ الحالة حين لا تكون في المذكرة: تُستخرج من الحقيقة نفسها ═══
     أكثر الدروس لا تحمل عنصرًا عنوانه «مثال/حالة». البديل الصادق: الحقيقة
     الغنية (عنصر + تاريخ/رقم/علم) تُقدَّم **معطى**، ويُطلب منه ما ينطبق.
     لا اختلاق: المعطى نصُّ المذكرة، والخيارات من عناصرها، والمفتاح يشرح
     الانطباق بعنصر المعطى. */
  const richFact = (): { el: ElementFact; fact: string } | null => {
    /* ═══ معطى التطبيق: جملة دالة، والرقم أفضل لا شرط ═══
       كان الشرط «رقم/وحدة/تاريخ» فلا يوجد معطى في مواد بلا أرقام (التربية
       المدنية، وبعض دروس التاريخ)، فتسقط أوراق كاملة بلا سؤال تطبيق (قِيس
       على مذكرات الأستاذ: 10 أوراق من 24). المرحلة الأولى تُبقي الرقم
       مفضَّلًا، والثانية تقبل أي جملة من أربع كلمات فأكثر — وهي مضمون
       المذكرة نفسه لا حالة ملفَّقة. */
    const numeric = /[\d٠-٩]|كم|متر|م²|كم²|°|قبل|بعد|القرن/;
    const candidates: { el: ElementFact; fact: string }[] = [];
    for (const el of named) {
      for (const x of usableFacts(el)) {
        if (takenHere.has(x)) continue;
        if (x.split(/\s+/).length < 4) continue;
        if (x.trim() === el.name.trim()) continue;
        candidates.push({ el, fact: x });
        if (numeric.test(x)) return { el, fact: x };
      }
    }
    return candidates[0] ?? null;
  };

  const applyFor = (): (BuiltQuestion & { usedFacts?: string[] }) | null => {
    /* (أ) إن وُجد عنصر حالة في المذكرة: هو الأصل */
    const caseEl = caseElements.find((e) => classifiableFacts(e).length > 0);
    if (caseEl) {
      /* خيار صحيح واحد — «أيُّها ينطبق» سؤال انتقاء لا تعداد */
      const caseFacts = classifiableFacts(caseEl).filter((f) => !takenHere.has(f)).slice(0, 1);
      if (caseFacts.length >= 1) {
        const wrong = distractorsFor(caseEl, elements).slice(0, 3);
        /* الخيار من كلمة واحدة («جميلة»، «الإسلام») ممنوع: يُنسب إلى عنصره
           فيصير عبارة مفهومة، أو يُستبدل مشتتًا آخر (معيار ملزِم). */
        const framed = (d: string): string =>
          d.trim().split(/\s+/).filter(Boolean).length >= 3
            ? d
            : `${d} — من عناصر «${lessonAnchored(elements.find((e) => e.facts.includes(d))?.name ?? caseEl.name, opts.lessonTitle)}»`;
        /* لا خياران بنصّ واحد: مذكرتان تُكرّران الحقيقة نفسها في عنصرين،
           فتخرج أربعة خيارات أحدها مكرّر — والتلميذ يرى خيارين متساويين.
           التصفية على النصّ المعروض (بعد `frame`) لا على المصدر. */
        const seenOpt = new Set<string>();
        const options = [
          ...caseFacts.map((f) => ({ text: framed(f), isCorrect: true })),
          ...wrong.map((d) => ({ text: framed(d), isCorrect: false })),
        ]
          .filter((o) => {
            const key = o.text.replace(/\s+/g, " ").trim();
            if (seenOpt.has(key)) return false;
            seenOpt.add(key);
            return true;
          })
          .slice(0, 4);
        /* أربعة خيارات كما في الورقة المطبوعة؛ وإلا فالمسار (ب) */
        if (options.length === 4 && options.filter((o) => o.isCorrect).length === 1) {
          return {
            type: "mcq",
            part: 1,
            bloom: "apply",
            text: `حالة من الدرس (${caseEl.name}): أيُّ العناصر الآتية ينطبق عليها فعلًا؟`,
            instruction: "اختر ما ينطبق على الحالة المذكورة، ثم بيّن في سطر ما يجعلها من هذا النوع.",
            answer:
              `الصحيحة: «${caseFacts[0]}» — لأنها وردت نصًّا في الحالة «${caseEl.name}»: ${caseEl.detail.slice(0, 120)}.\n` +
              `لا تنطبق: ${wrong.map((d) => `«${d}»`).join(" / ")} — لأنها من عناصر أخرى من الدرس، لا من الحالة.\n` +
              `توزيع العلامة: العلامة كاملة للاختيار الصحيح، ولا تُجزّأ.`,
            options,
            points: 0,
            grounding: { element: caseEl.name, fact: caseFacts[0]!, origin: "element_fact" },
            usedFacts: [...caseFacts, ...wrong],
          };
        }
      }
    }

    /* (ب) بلا عنصر حالة: معطى من حقيقة غنية + «ما الذي ينطبق عليه؟» */
    const rich = richFact();
    if (!rich) return null;
    /* خيار صحيح **واحد**: السؤال يقيس الانتساب لا التعداد (تعدُّد الصحيح
       يجعل التصحيح لا يعني شيئًا). */
    const concept = named.find((e) => e !== rich.el && usableFacts(e).length > 0);
    if (!concept) return null;
    const correct = `ينتمي إلى «${lessonAnchored(rich.el.name, opts.lessonTitle)}»`;
    /* ═══ أربعة خيارات بلا تكرار ═══
       كان الشرط «3 عناصر مسمّاة أخرى» وإلا لا سؤال تطبيق — فسقط التطبيق في
       أوراق مذكرات خفيفة العناصر (قِيس: 10 أوراق من 24). البديل المسنَد:
       تُكمَّل الخيارات الخاطئة بنصوص **من مذكرات المقطع نفسه** (سنداتها
       ومفاهيمها)، فيبقى كل مشتت من مادة الأستاذ لا من عندنا. */
    const wrong = named
      .filter((e) => e !== rich.el && usableFacts(e).length > 0)
      .slice(0, 3)
      .map((e) => `ينتمي إلى «${lessonAnchored(e.name, opts.lessonTitle)}»`);
    for (const bank of opts.bankOptions ?? []) {
      if (wrong.length >= 3) break;
      const t = bank.replace(/\s+/g, " ").trim();
      /* كلمة أو كلمتان («الأهرامات»، «الاستشارة التربوية») ليست خيارًا: الحدّ
         الأدنى ثلاث كلمات. */
      if (t.split(/\s+/).filter(Boolean).length < 3 || t.includes(rich.el.name) || t === rich.fact) continue;
      if (wrong.some((w) => w.includes(t))) continue;
      wrong.push(t);
    }
    const options = [
      { text: correct, isCorrect: true },
      ...wrong.map((t) => ({ text: t, isCorrect: false })),
    ];
    /* بلا أربعة خيارات: لا نموذج اختيار ناقص، بل **سؤال تطبيق قصير** بالمعطى
       نفسه — يُدقّق على الورقة المطبوعة كما هو (الخيار أربعة أو لا اختيار). */
    if (options.length < 4) {
      return {
        type: "short",
        part: 1,
        bloom: "apply",
        text: `معطى من الدرس: «${rich.fact.length > 110 ? `${rich.fact.slice(0, 110).replace(/\s+\S*$/, "")} …` : rich.fact}». إلى أيِّ عنصر ينطبق؟`,
        instruction: "بيّن العنصر الذي ينتمي إليه المعطى في الدرس، وعلّل انتماءه بسطر واحد.",
        answer:
          `الصحيحة: «${rich.el.name}» — لأن المعطى ورد نصًّا فيه: ${rich.el.detail.slice(0, 140)}.\n` +
          `يُقبل: العنصر بلفظه من الدرس مع تعليل من مضمونه.\n` +
          `لا يُقبل: عنصر آخر من الدرس ولو كان قريبًا، أو تعليل عام بلا مضمون.\n` +
          `توزيع العلامة: نصف العلامة للعنصر الصحيح، ونصفها للتعليل.`,
        points: 0,
        grounding: { element: rich.el.name, fact: rich.fact, origin: "element_fact" },
        usedFacts: [rich.fact],
      };
    }
    return {
      type: "mcq",
      part: 1,
      bloom: "apply",
      /* المعطى الطويل (قائمة مفاهيم من 250 محرفًا) يُقصّ على حدّ كلمة بـ«…»:
         الشاشة والورقة لا تحملان فقرة قبل السؤال. */
      text: `معطى من الدرس (حالة تطبيقية): «${rich.fact.length > 110 ? `${rich.fact.slice(0, 110).replace(/\s+\S*$/, "")} …` : rich.fact}». إلى أيِّ عنصر ينطبق؟`,
      /* «وظّف/بيّن» تطبيق في الجدول الرسمي؛ «حدّد» معرفة — فلا تُستعمل مع وسم تطبيق */
      instruction: "وظّف المعطى في العنصر المناسب، ثم بيّن في سطر ما يدلّ عليه.",
      answer:
        `الصحيحة: ${correct}.\n` +
        `لأن المعطى ورد نصًّا في عنصر «${rich.el.name}»: ${rich.el.detail.slice(0, 140)}.\n` +
        `الخيارات الأخرى تنتمي إلى عناصر أخرى من الدرس — نسبة معطى إلى غير عنصره خطأ في القراءة.\n` +
        `توزيع العلامة: العلامة كاملة للاختيار الصحيح، ولا تُجزّأ.`,
      options,
      points: 0,
      grounding: { element: rich.el.name, fact: rich.fact, origin: "element_fact" },
      usedFacts: [rich.fact],
    };
  };

  /* ═══ جدول بثلاثة صفوف: من عناصر المادة حتى لو لم تُبنِ العناصر الأولى
     جدولًا (المعيار الملزِم ثلاثة صفوف؛ والصفّان لا يُقبلان). */
  /* حقيقة صالحة صفًّا في جدول: من كلمتين، بلا بادئة اسم العنصر، ومقصوصة
     على حدّ كلمة — `classifiableFacts` تشترط ≤45 محرفًا فتستبعد جمل المذكرات
     الطويلة، فيبقى المقطع بلا جدول. */
  /* الصفّ: مضمونٌ حقيقي (لا تعداد بين قوسين أو شرطات)، بلا بادئة اسم العنصر،
     ومن كلمتين — وإلا صار الجدول «مفردات ← عنوان» لا «معطى ← خانة». */
  const rowFact = (el: ElementFact): string | undefined =>
    usableFacts(el)
      .map((f) => factContent(f, el.name))
      .find((f) => isRowWorthy(f) && f !== el.name && !takenHere.has(f))
      ?.slice(0, 90);

  let tablesHere = 0;
  const twoRowTable = (): (BuiltQuestion & { usedFacts?: string[] }) | null => {
    const pool = named
      .map((el) => ({ el, fact: rowFact(el) }))
      .filter((r): r is { el: ElementFact; fact: string } => Boolean(r.fact))
      .slice(0, 3);
    const rows = pool;
    if (rows.length < 3 || tablesHere >= 1) return null;
    /* الخانة عنوان المفهوم لا جملة المصدر («مهام وصلاحيات… . العمل مع…») */
    const cells = rows.map((r) => cleanTitle(r.el.name));
    if (new Set(cells).size < 3 || cells.some((c) => NOT_A_CELL.test(c))) return null;
    tablesHere += 1;
    return {
      type: "matching",
      part: 1,
      points: 0,
      bloom: "understand",
      text: rotate(MATCHING_STEMS, matchTurn++),
      instruction: "رتّب كل عنصر أمام العنوان الذي ينتمي إليه فعليًا في الدرس، ثم وضّح في سطر معيار ترتيبك.",
      /* خانة الصفّ عنوان المفهوم (لا جملة المصدر الملتصقة به) */
      pairs: rows.map((r, i) => ({ left: r.fact, right: cells[i]! })),
      answer:
        `التصنيف الصحيح:\n${rows.map((r, i) => `• «${r.fact}» ← «${cells[i]}»`).join("\n")}\n` +
        `يُقبل: العنوان بلفظه كما في الدرس.\nلا يُقبل: عنوان من درس آخر أو خانة فارغة.\n` +
        "",
      grounding: { element: cells.join(" / "), origin: "element_fact" },
      usedFacts: rows.map((r) => r.fact),
    };
  };

  /* تصنيف: توزيع حقائق على عناصرها — معنى معرفي حقيقي (لا «مرحلة أولى») */
  const classifyFor = (anchor?: ElementFact): (BuiltQuestion & { usedFacts?: string[] }) | null => {
    /* ═══ جدول تصنيف بصفّين على الأقل تحت **عنوانين مسمّيين** ═══
       أُعيد بناؤه بعد عيبين مقيسين: (1) عنوان واحد مكرّر («عناصر من الدرس»)
       في 92 جدولًا؛ (2) حقائق طويلة تُصاغ عنوانًا. الآن: الصفّ من
       `classifiableFacts`، والعمود عنوان عنصر مسمّى فعلًا، والحدّ صفّان. */
    const others = named.filter((e) => e !== anchor && classifiableFacts(e).length > 0);
    const pool = (anchor && anchor.named && classifiableFacts(anchor).length > 0 ? [anchor, ...others] : others).slice(0, 3);
    /* ═══ الصفّ معطًى لا تعداد، والخانة عنوان لا جملة ═══
       `classifiableFacts` تشترط ≤45 محرفًا فتقبل «الآثار- علم الآثار-…» صفًّا،
       وتقبل اسمًا مُلتصقًا بجملة خانةً. فيُصفّى الطرفان: `isRowWorthy` للمعطى
       و`cleanTitle` للخانة، مع منع خانة مصدرية (`NOT_A_CELL`) وخانة مكرّرة. */
    const rows: { el: ElementFact; fact: string; cell: string }[] = [];
    const takeRow = (el: ElementFact): void => {
      if (rows.length >= 3) return;
      const cell = cleanTitle(el.name);
      if (NOT_A_CELL.test(cell) || rows.some((r) => r.el === el)) return;
      const fact = (el.facts ?? [])
        .map((x) => factContent(x, cell))
        .find((x) => isRowWorthy(x) && !takenHere.has(x) && !rows.some((r) => r.fact === x));
      if (fact) rows.push({ el, fact: fact.slice(0, 90), cell });
    };
    /* ═══ الخانات قد تتكرّر داخل الخطّ ═══
       كان الشرط «ثلاثة **عناوين** متمايزة» فيسقط الجدول في درسٍ عنصراه
       «خطوات دراستها» و«تحليلها»، أو في عنصر واحد يعدّد مفاهيمه
       («الموقع الجغرافي» و«الموقع الفلكي» و«الأهمية الإقليمية»). والتصنيف
       الحقيقي: **صفوف متمايزة**، والخانة قد تتكرّر (صفّان في الخطّ نفسه).
       الشرط الآن: ثلاثة صفوف، ومعطيات متمايزة، وخانتان مختلفتان على الأقل —
       وإلا لصار التصنيف تخمينًا بالترتيب. */
    for (const el of pool) takeRow(el);
    /* جدول واحد كافٍ: بناء جدول ثانٍ في المقطع نفسه تكرارٌ للفكرة نفسها
       (كانت الورقة تُطبع بجدولين لا يختلفان إلا في العنوان). */
    if (tablesHere >= 1) return null;
    /* استكمال إلى ثلاثة صفوف (المواصفة تطلب جدولًا حقيقيًا، والتدقيق VE-13
       يشترط ثلاثة أزواج معبَّأة في ورقة السنة الرابعة). */
    if (rows.length < 3) for (const el of others) takeRow(el);
    /* (ب) عنصر واحد يعدّد: تعداد القوس صفوفًا («مدنية وسياسية (الحياة، الكرامة…)») */
    if (rows.length < 3) {
      for (const el of named) {
        if (rows.length >= 3) break;
        const { title, items } = splitParen(cleanTitle(el.name));
        if (!title || NOT_A_CELL.test(title) || items.length < 2) continue;
        for (const item of items) {
          if (rows.length >= 3) break;
          if (rows.some((r) => r.fact === item)) continue;
          rows.push({ el, fact: item, cell: title });
        }
      }
    }
    if (rows.length < 3 || new Set(rows.map((r) => r.cell)).size < 2) return null;
    tablesHere += 1;
    return {
      type: "matching",
      part: 1,
      points: 0,
      bloom: "understand",
      text: rotate(MATCHING_STEMS, matchTurn++),
      /* لا فعل معتمد في «ضع كل عنصر» ⇒ VE-04 يقرأ صفرًا. الصياغة تبدأ بفعل
         من الجدول («رتّب») ثم تطلب التوضيح — والفارق مستوى واحد مقبول. */
      instruction: "رتّب كل عنصر أمام العنوان الذي ينتمي إليه فعليًا في الدرس، ثم وضّح في سطر معيار ترتيبك (لا حسب ترتيب الورقة).",
      /* خانة الصفّ عنوان المفهوم (لا جملة المصدر الملتصقة به) */
      pairs: rows.map((r) => ({ left: r.fact, right: r.cell })),
      answer:
        `التصنيف الصحيح:\n${rows.map((r) => `• «${r.fact}» ← «${r.cell}»`).join("\n")}\n` +
        `يُقبل: العنوان بلفظه كما في الدرس.\nلا يُقبل: عنوان من درس آخر أو خانة فارغة.\n` +
        "",
      grounding: { element: [...new Set(rows.map((r) => r.cell))].join(" / "), origin: "element_fact" },
      usedFacts: rows.map((r) => r.fact),
    } as BuiltQuestion & { usedFacts?: string[] };
  };

  /* ملء فراغ: نحذف كلمة مفتاحية من حقيقة وردت في المذكرة */
  const fillFor = (el: ElementFact) => (): (BuiltQuestion & { usedFacts?: string[] }) | null => {
    /* حقيقتان فأكثر: «نقد الوثيقة» تصلح ملء فراغ («نقد ………») — وشرط الثلاث
       كلمات كان يُسقط الدروس المنهجية كلها. والكلمة المحذوفة من كلمتين فأكثر. */
    const fact = usableFacts(el).find((f) => !usedFacts.has(f) && f.split(/\s+/).length >= 2);
    if (!fact) return null;
    const words = fact.split(/\s+/);
    const key = words[Math.floor(words.length / 2)] ?? words[0];
    if (!key || key.length < 3) return null;
    return {
      type: "short",
      part: 1,
      text: `أكمل من درس «${opts.lessonTitle}»: «${fact.replace(key, "…………")}».`,
      instruction: "أكمل الجملة بالكلمة الناقصة كما وردت في الدرس.",
      answer: `الكلمة المنتظرة: «${key}».\nالعبارة كاملة: «${fact}»${el.named ? ` — من عنصر «${el.name}»` : ""}.\nيُقبل: الكلمة كما وردت في الدرس (أو بخطأ إملائي لا يغيّر المعنى).\nلا يُقبل: مرادف عامّ لا يرد في الدرس.`,
      bloom: "remember",
      grounding: { element: el.name, fact, origin: "element_fact" },
      usedFacts: [fact],
    };
  };

  /* ترتيب المولّدات: للمسمّاة (mcq ← تعداد ← صح/خطأ) ثم غير المسمّاة
     (استخراج من المضمون ← صح/خطأ)، وأخيرًا المقارنة. كل جولة تنتقي المولّد
     التالي الذي يُنتج سؤالًا فعلًا، فلا يتوقّف البناء على عنصر ناضب. */
  /* ═══ ترتيب الجولة مهم ═══
     كان المطابقة **قبل** الصح/الخطأ في كل جولة، وتستهلك أسئلة الجزء الأول
     كلها فتختفي صح/خطأ من الورقة (في 107 أوراق: صح/خطأ 116 فقط، وكلها
     صحيحة، لأن الفرصة لم تسنح للصياغة الخاطئة). الترتيب الآن: اختيار ←
     تعداد ← **صح/خطأ** ← مطابقة ← ملء فراغ. */
  const queue: Gen[] = [];
  const rounds = Math.max(2, Math.ceil(opts.maxQuestions / Math.max(1, named.length || anonymous.length || 1)) + 1);
  for (let r = 0; r < rounds; r++) {
    for (const el of named) {
      /* ملء الفراغ **آخرًا**: كان قبل صح/خطأ الثانية فيأخذ خانتها، فبقيت
         أوراق بلا صح/خطأ وبصفّ «أكمل…» متكرر (قِيس: 4م/ف3). */
      /* التعريف والتنقيح **أولًا**: هما الوظيفيان، وما بعدهما قوالب شكلية.
         كان الترتيب يبدأ بالاختيار فيلتهم سعة الكتلة، فبقيت أوراق المدنية
         بلا سؤال تعريف (قياس: 7 أسئلة مخزون، صفر تعريف). */
      queue.push(definitionFor(el), discriminationFor(el), mcqFor(el), enumerateFor(el), trueFalseFor(el, named), () => classifyFor(el), trueFalseFor(el, named), fillFor(el));
    }
    if (r === 0) {
      queue.push(() => applyFor());
    }
    for (const el of anonymous) {
      /* المطابقة تحتاج عنوانين مختلفين — ولا عنوان لعنصر مجهول الاسم واحد.
         فالبديل المسنَد: تعداد + صح/خطأ + ملء فراغ + **اختيار بمشتتات من
         عناصر أخرى** (كان غيابه يحجب دروسًا كاملة عند الحدّ الأدنى). */
      queue.push(enumerateFor(el), trueFalseFor(el, named), () => anonMcqFor(el)(), trueFalseFor(el, named), fillFor(el));
    }
    /* المطابقة قبل المقارنة: جدولٌ يغطّي عنوانين، والمقارنة نصّية مفتوحة
       تُستهلك آخرًا (وإلا ابتلعت خانة سؤال كان يمكن أن يكون تصنيفًا). */
    /* الجدول مبكّرًا في الجولة الأولى: متأخرًا كان يُقطع بسعة الكتلة
       (قِيس: 4م/ف3 بلا جدول رغم توفّر ثلاثة عناصر). */
    if (r === 0) queue.push(() => twoRowTable(), () => classifyFor(), () => classifyFor(), () => compareFor());
  }

  /* الهدف = الحدّ الأعلى الرسمي؛ والحدّ الأدنى يُفرض في المحرك بعد البناء
     (تعذّر معلن إن نقص المضمون). كان العكس فتوقّف البناء عند سؤالين. */
  const want = Math.max(2, opts.maxQuestions);
  /* جذع السؤال: النص بلا محتوى الفتحات — سؤالان بجذع واحد = الفكرة نفسها
     بصيغتين (عيب رصده التدقيق). نرفض الثاني مهما اختلفت إجابته. */
  /* الجذع = نص السؤال بلا **الحقيقة** المدروسة، مع الإبقاء على اسم العنصر.
     تجريد كل ما بين «» كان يجعل ««س» يندرج ضمن «ع»» و««ص» يندرج ضمن «ع»»
     جذعًا واحدًا، فيُرفض الثاني — ومنه ضاعت كل عبارات الصح/الخطأ الخاطئة
     (148 عبارة، صفر خاطئة، في 214 ورقة). */
  const stemOf = (t: string, element?: string) => {
    /* نُجرّد **اسم العنصر** فقط (هو ما يميّز جذعًا عن آخر في هذه الورقة)،
       ونُبقي الحقيقة. تجريد الحقيقة أيضًا جعل عبارتين مختلفتين (إحداهما
       صحيحة والأخرى خاطئة) «جذعًا واحدًا»، فرُفضت الخاطئة. */
    const core = element && t.includes(`«${element}»`) ? t.replace(`«${element}»`, "«العنصر»") : t;
    return core.replace(/\s+/g, " ").trim();
  };
  const seenStems = new Set<string>();

  for (const gen of queue) {
    if (questions.length >= want) break;
    const q = gen();
    if (!q) continue;
    /* ═══ تنوّع الأنواع: سقف لكل نوع ═══
       ورقة من نوعين («اختيار، مطابقة، اختيار، مطابقة») تُقاس مرة واحدة،
       والورقة الجيدة تسأل بأشكال مختلفة. السقوف تفرض ذلك بلا عشوائية. */
    const CAP: Record<string, number> = { matching: 1, mcq: 2, short: 2, true_false: 2 };
    /* الوظيفيان لا يخضعان لسقف «short»: تعريف + تنقيح سؤالان مختلفا الوظيفة
       يظهران في الورقة الحقيقية معًا، وحجب أحدهما لأجل السقف يُفقرها. */
    const functional = (q as FunctionalQuestion).functional;
    if (!functional && questions.filter((x) => x.type === q.type).length >= (CAP[q.type] ?? 3)) continue;
    /* سقف واحد لكل **وظيفة**: تعريف واحد وتنقيح واحد. كان التنقيح يتكرّر
       ثلاث مرات بأزواج مختلفة (قياس مباشر) فتضيع بقية الأنواع. */
    if (functional && questions.filter((x) => (x as FunctionalQuestion).functional === functional).length >= 1) continue;
    /* وسقف لكل (نوع، عنصر): سؤالان عن «تقديم الوثيقة» بصيغتين هما سؤال واحد
       مكرّر — والتنويع اللفظي لا يجعل الفكرة جديدة. */
    /* الجدول يُستثنى: إسناده «عنصر / عنصر» تركيبًا، ومقارنته الحرفية كانت
       ترفض الجدول الأول نفسه (رُصد: لا جدول في مقطع بعنصرين). */
    if (
      q.type !== "matching" &&
      q.grounding?.element &&
      questions.some((x) => x.type === q.type && x.grounding?.element === q.grounding?.element)
    ) continue;
    /* ═══ تكرار النوع ═══
       تنويع الصيغ جعل جدولَي مطابقة في ورقة واحدة يفلتان من فحص الجذع
       (نصّهما مختلف). والجدول ليس سؤالًا يُعاد: يستوعب أربعة صفوف ثم يُغلق.
       وهذا الإغلاق أعاد لصح/خطأ مكانها في الورقة. */
    if (q.type === "matching" && questions.some((x) => x.type === "matching")) continue;
    const stem = stemOf(q.text, q.grounding?.element);
    if (seenStems.has(stem)) continue;
    seenStems.add(stem);
    /* الاستهلاك عند القبول فقط: المسبار الفاشل (مشتتات غير كافية) لا
       يحرق حقائق غيره — وهذا كان سبب توقّف البناء عند سؤالين. */
    /* ═══ ما يُستهلك فعليًا ═══
       `consume` (تاريخ الورقة) يخصّ **الإجابات الصحيحة**: منع تكرارها كإجابة
       صحيحة ثانية. أما `takeHere` فيخصّ ما استُعمل في هذا السؤال: مشتتات
       الاختيار وعبارة صح/خطأ الخاطئة ليست إجابات، فاستهلاكها تاريخيًا كان
       يجفّف العناصر ويُسقط أسئلة ثمينة (قياس: 8 دروس محجوبة و49% من
       الأوراق بلا جدول تصنيف). */
    consume(q.type === "mcq" || q.type === "matching" || q.type === "integration" ? (q.usedFacts ?? []) : []);
    takeHere(q.usedFacts ?? []);
    const { usedFacts: _used, ...clean } = q;
    questions.push(clean);
  }

  /* ═══ ضمان «تطبيق» ═══
     SKILL: البند الأصلي كان «apply = صفر» في كل الأوراق. إن لم يُنتج المولّد
     تطبيقًا (ضغط الحدّ الأعلى أو نضوب الحقائق الغنية) ولم تكن الورقة كاملة،
     نستبدل أحد أسئلة الاختيار بتطبيق — لا نضيف سؤالًا فوق العدد. */
  if (!questions.some((q) => q.bloom === "apply")) {
    const applied = applyFor();
    /* الاستبدال فقط — لا إضافة: عدد الأسئلة مقيَّد بمخطط الورقة الرسمي،
       وزيادة سؤال تُخرج المجموع عن 20 نقطة (قيس: 24 ورقة سقطت). */
    const mcqs = questions.filter((x) => x.type === "mcq");
    if (applied && mcqs.length >= 1) {
      /* الاستبدال: اختيار «فهم» أولًا (الدور الأدنى حاجة)، وإلا أي اختيار.
         كان الشرط `mcqs.length > 1` فيسقط ضمان التطبيق في ورقة اختيارها
         الوحيد — وهي أكثر أوراق المواد غير الرقمية (قِيس: 10 أوراق من 24). */
      const at = questions.findIndex((x) => x.type === "mcq" && x.bloom === "understand");
      const fallback = at >= 0 ? at : questions.findIndex((x) => x.type === "mcq");
      if (fallback >= 0) questions[fallback] = { ...applied, usedFacts: undefined } as BuiltQuestion;
    }
  }

  /* ═══ ضمان التنوّع ═══
     بعد الحلقة: إن خرجت الورقة بلا صح/خطأ (ضغط الحدّ الأعلى) وكانت فيه
     عبارة، استبدل الأخيرة بها. وإلا خرجت 214 ورقة بنوعين فقط مرة أخرى. */
  if (!questions.some((q) => q.type === "true_false")) {
    /* مصدر العبارة: نفس مولّد queue (فيحترم الاستهلاك والدور)، وإدراجها
       موضعها الطبيعي — قبل المطابقة — لا في آخر الورقة. */
    for (const el of [...named, ...anonymous]) {
      const tf = trueFalseFor(el, named)();
      if (!tf) continue;
      const at = questions.findIndex((q) => q.type === "matching");
      const insertAt = at >= 0 ? at : questions.length - 1;
      questions.splice(Math.max(0, insertAt), 0, { ...tf, usedFacts: undefined } as BuiltQuestion);
      break;
    }
  }

  /* توزيع النقاط بالتساوي (بمضاعفات 0.5) على أسئلة الجزء الأول */
  const n = questions.length;
  if (n === 0) return { questions: [], leftover: withFacts };
  const total = Math.round(opts.points * 2) / 2;
  const base = Math.max(1, Math.floor((total / n) * 2) / 2);
  questions.forEach((q) => {
    q.points = base;
  });
  const sum = base * n;
  const diff = Math.round((total - sum) * 2) / 2;
  if (diff !== 0) {
    const last = questions[questions.length - 1]!;
    last.points = Math.max(1, Math.round(((last.points ?? base) + diff) * 2) / 2);
  }
  /* ═══ سلم المطابقة بعد تثبيت العلامة ═══
     السطر يُكتب عند بناء السؤال، والعلامة تُوزَّع بعده؛ وكان السطر يحمل
     «0.33» ثابتةً لكل صفّ في 31 جدولًا، فمجموعه 0.99 أو 1.32 مقابل علامة
     السؤال 2 أو 2.5. فيُعاد كتابة السطر هنا بالعلامة النهائية وقيمةٍ لكل
     صفّ مجموعها = العلامة بالضبط. */
  for (const q of questions) {
    if (q.type !== "matching" || !q.pairs?.length || !q.points) continue;
    q.answer = rewriteMatchingSplit(q.answer ?? "", q.points, q.pairs.length);
  }
  return { questions, leftover: withFacts };
}

/* ═══════════════════════════════════════════════════════════════════════
 * 3) وضعية الإدماج — سياق حقيقي + سند نصي إن وُجد + مفتاح إجابة معاييري
 * ===================================================================== */

/** نص سند صالح للعرض: جملة حقيقية، لا إحالة صفحة ولا اسم وسيط */
export function realSupports(pack: ExamSourcePack | undefined): string[] {
  if (!pack) return [];
  return (pack.supportTexts ?? []).filter(
    (t) =>
      t &&
      /* 28 حرفًا لا 40: «مظاهره: تنوع اللغات واللهجات واللباس» سندٌ شرعي
         (28) وكان يُرفض فتصل ورقة 1م بلا سند. الإحالات («النصوص ص 42») تبقى
         مستبعدة بالشرط التالي. */
      t.trim().length >= 28 &&
      !/^(النصوص|الخرائط|الصور|الجداول|الآيات|الشعارات|مواد|مجسم)\b/.test(t.trim()) &&
      /[.،:؛]/.test(t), // جملة لا عنوان
  );
}

const norm = (v: string): string =>
  (v ?? "")
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\u0621-\u064A0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** أسماء لا تصلح مصطلحًا في سؤال: ضميرية («أنواعها») أو إشارية («الأمثلة»).
 *  مشتركة بين مولّدات الأسئلة واختيار سندات الإدماج. */
const PRONOUN_TERM =
  /^(?:أنواعها|أنواعه|خطواتها|خطواته|خطوات دراستها|خصائصها|خصائصه|عناصرها|عناصره|مكوناتها|مكوناته|أهميتها|أهميته|تعريفها|تعريفه|مظاهرها|مظاهره|أشكالها|مراحلها|مراحله|شروطها|شروطه|مهامها|مهامه)$/;
const GENERIC_HEAD =
  /^(?:الأمثلة|أمثلة|أنواع|الأنواع|العناصر|عناصر|الخصائص|خصائص|الخطوات|خطوات|خطوات دراستها|المظاهر|مظاهر|المراحل|مراحل|الشروط|شروط|الأهداف|أهداف|الأهمية|أهمية|الفوائد|فوائد|التعريف|تعريف|المفاهيم|مفاهيم)$/;

/** علامة السياق المُشتق (لا مشكلة في المذكرة) — تُقرأ في الورقة لتُعلَن. */
export const DERIVED_CONTEXT_MARK = "وضعية من محيطك:";

export function buildGroundedIntegration(input: {
  lessonTitle: string;
  segment: string;
  subject: string;
  points: number;
  elements: ElementFact[];
  pack?: ExamSourcePack;
  /** مفردات مادة التربية المدنية: تُشترط بنية إجرائية (إجراء/موقف) */
  civics?: boolean;
}): BuiltQuestion | null {
  const { lessonTitle, segment, points, elements, pack } = input;
  const rich = elements.filter((e) => usableFacts(e).length > 0);
  const namedRich = rich.filter((e) => e.named);
  /* ═══ اسم ضميري («أنواعها»، «خطوات دراستها») لا يُوظَّف مجرَّدًا ═══
     قِيس في 4م/ف1: «توظّف فيها «أنواعها» و«خطوات دراستها»» — أنواعُ ماذا؟
     التلميذ لا يعرف. فتُقدَّم العناصر المسمّاة بمفهوم صريح، وإن لم يبقَ إلا
     الضميريُّ نُسِب إلى درسِه في التعليمة. */
  /* الصيغ تُملأ باسم العنصر؛ والاسم الضميري يُنسَب إلى درسه في كل موضع. */
  /* الصيغ الطويلة تُذكر أولًا: «خطوات دراستها» لا يطابقها البدء بـ«خطواتها»،
     فكانت تمرّ ضميريةً مجرَّدة في التعليمة المطبوعة (قِيس في 4م/ف1). */
  const PRONOUN_NAME =
    /^(خطوات دراستها|خطوات دراسته|خطواتها|خطواته|أنواعها|أنواعه|عناصرها|عناصره|أهميته|أهميتها|خصائصه|خصائصها|مراحلها|مراحله|تعريفها|تعريفه|تعريف|مكوناتها|مكوناته|مظاهره|مظاهرها|أشكاله|أشكالها|طبيعته|طبيعتها|دلالاتها|شروطها|شروطه|أهدافها|أهدافه|فوائدها|آلياتها|مجالاتها|أمثلتها|صورها|أسبابها|نتائجها|أساليبها|وسائلها|مهامها|صلاحياتها|حقوقها|واجباتها|مبادئها|قيمها|أخطارها|تحليلها|مضمونه|مضمونها|مؤشراته|مؤشراتها|تصنيفه|تصنيفها|دورها|دوره)/;
  const explicit = namedRich.filter((e) => !PRONOUN_NAME.test(e.name.trim()));
  const pool =
    explicit.length >= 2
      ? explicit
      : explicit.length === 1
        ? [explicit[0]!, ...namedRich.filter((e) => e !== explicit[0])]
        : namedRich.length === 1
          ? [namedRich[0]!, ...rich.filter((e) => !e.named)]
          : rich;
  /* ═══ لا ضميري في التعليمة إن وُجد مسمّى صريح ═══
     قِيس في 4م/ف1: «توظّف فيها «خطوات دراستها» و«أنواع الوثيقة التاريخية»» —
     ضمير أولًا ومسمّى ثانيًا في تعليمة واحدة. تُقدَّم العناصر المسمّاة
     الصريحة، ويُستعمل الضميري عند انعدامها فقط. */
  const ordered = [
    ...pool.filter((e) => e.named && !PRONOUN_NAME.test(e.name.trim())),
    ...pool.filter((e) => !(e.named && !PRONOUN_NAME.test(e.name.trim()))),
  ];
  const first = ordered[0] ?? pool[0];
  const second = ordered[1] ?? pool[1];
  if (!first) return null;

  /* ═══ سندٌ يبدأ من منتصف جملة ليس سندًا ═══
     مذكرات المصدر تُخزَّن مقاطعَ مقتطعة: «جاء في تقرير نشرته إحدى الجرائد
     يؤكد أن الجزائر بلد معرض لخطر الزلازل… فسألك زميلك عن» — تُعرض للتلميذ
     سندًا مبتورًا. ولا تُصلَح بالحذف (السند ركن في وضعية الإدماج)، بل
     بالسند من **مضمون الدرس**: أوضح جملة تامّة في عناصر الدرس. */
  const supportLike = (t: string): boolean =>
    t.trim().length >= 40 && /[.،:؛]/.test(t) && !/[،؛:]\s*$/.test(t.trim()) && nameWords(t) >= 6;
  /* السند من مضمون الدرس: **جملة** لا شظية. كان يقبل «وثنية (الإله بل
     العراقي، أمون المصري)» — مقتطفًا داخل قوس لا نصًّا يُوظَّف. الشرط:
     ثماني كلمات، ولا يبدأ بقوس أو بحرف جرّ، ويُرتَّب بالأطول. */
  /* ═══ تفصيل العنصر سندًا حين لا تُعطي الحقائق جملة تامّة ═══
     مذكرات المفهوم تُخزَّن «الحوار: هو حديث بين شخصين…» — التفصيل جملة
     تامّة، بينما تفتيتها حقائق يُنتج شظايا قصيرة لا تصلح سندًا. وكانت
     النتيجة إدماجًا بسند واحد في المدنية. نُضيف التفصيل باسمه قبل الحقائق
     (نصّ المذكرة نفسه، لا صياغة جديدة). */
  const lessonSupports = (): string[] => {
    const facts = elements.flatMap((e) => (e.facts ?? []).map((f) => factContent(f, e.name)));
    /* ═══ نافذة متدرّجة لا مرشّح واحد ═══
       كان الشرط الثابت (ثماني كلمات + جملة تامّة) يُسقط مذكرات كاملة تُكتب
       بحقائق قصيرة («قال أحد زملائك: الظاهرة العنصرية… ورفض ثقافة الآخر»)،
       فيُسلَّم الإدماج بسند واحد في 1م/مدنية و4م/تاريخ. الآن يُخفَّف الشرط
       **للمذكرة التي مُنع فيها الاختلاق أصلًا** (نصّ الأستاذ نفسه): من 8 كلمات
       نزولًا إلى 5، وعتبة الجملة إلى ثلاث فواصل. لا يُولَّد نصّ جديد بحال. */
    /* ═══ ترتيب المرشّحين: نصّ الدرس كاملًا أولًا ═══
       كان الشرط (detail ≥ 8 كلمات) يُسقط **كل** عناصر مذكرة 1م (تفاصيلها
       4–6 كلمات)، فلا يبقى إلا العنوان المجرَّد «الأنماط الثقافية، …» — وهو
       أسوأ سند. الآن تُدرج كل التفاصيل، والتصفية تجري على النصّ نفسه. */
    const candidates = [
      ...elements.filter((e) => e.detail).map((e) => (e.named ? `${e.name}: ${e.detail}` : e.detail)),
      ...facts,
    ];
    const good = candidates
      .filter(
        (f) =>
          supportLike(f) &&
          nameWords(f) >= 8 &&
          !/^[(«"']/.test(f.trim()) &&
          !/^(السياق|الوضعية|و|ف|ب|ل|ك)\s/.test(f.trim()),
      )
      .sort((a, b) => nameWords(b) - nameWords(a));
    /* النافذة المرنة: مذكرات 1م تُخزَّن «مظاهره: تنوع اللغات واللهجات واللباس»
       (عنوان + تعداد 5–7 كلمات). تُقبل سندًا حين لا يوجد نصّ أطول، بشرط
       تعداد صريح (فاصلة) لا عنوان مجرَّد. */
    const relaxed = candidates
      .filter(
        (f) =>
          nameWords(f) >= 5 &&
          /[،.؛:]/.test(f) &&
          !/^[(«"']/.test(f.trim()) &&
          /* العنوان يبقى **باسمه الكامل**: «أمثلة على التنوع الثقافي» سند
             مفهوم، و«أمثلة:» وحدها ليست — والمسمّى باسمه («أهميته: …») لا
             يُعرض لفظًا مجرّدًا. */
          (() => {
            const h = f.split(/[:：]/)[0]!.trim();
            const namedPronoun = PRONOUN_TERM.test(h) && /[:：]/.test(f) && nameWords(f) >= 5;
            return namedPronoun || (!PRONOUN_TERM.test(h) && !(GENERIC_HEAD.test(h) && h.split(/\s+/).length < 3));
          })(),
      )
      .sort((a, b) => nameWords(b) - nameWords(a));
    return (good.length >= 2 ? good : [...good, ...relaxed]).slice(0, 2);
  };
  const goodSupport = (t: string): boolean =>
    supportLike(t) && nameWords(t) >= 8 && !/^[(«"']/.test(t.trim());
  /* سندات الحزمة تُقبل بعتبة مرنة أيضًا: مذكرات 1م تُخزَّن عنوانًا + تعدادًا
     («مظاهره: تنوع اللغات واللهجات واللباس»)، والعتبة الصارمة كانت تُسقطها
     كلها فيُسلَّم الإدماج **بلا سند**. النصّ من المذكرة لا منّا. */
  const looseSupport = (t: string): boolean => {
    const head = t.split(/[:：]/)[0]!.trim();
    /* العنوان بلفظه الكامل مقبول («أمثلة على التنوع الثقافي»)، والمجرَّد («أمثلة»)
       مرفوض — والشرط: ثلاث كلمات في العنوان على الأقل. */
    /* ═══ سند مسمّى: «أنواعها: المكتوبة، المصورة…» ═══
       حقائق المذكرة تحمل عنوانها في أوّلها، فالاسم الضميري **معرَّف بموضعه**
       (الدرس في الترويسة). رفضه كان يحجب سنداتٍ صريحة، وإبقاءه مجرَّدًا
       («أنواعها: …») يُتِمّ النقص بتسمية صريحة: «خطوات دراستها في درس كذا». */
    const namedPronoun = PRONOUN_TERM.test(head) && /[:：]/.test(t) && nameWords(t) >= 5;
    const generic = (!namedPronoun && PRONOUN_TERM.test(head)) || (GENERIC_HEAD.test(head) && head.split(/\s+/).length < 3);
    return nameWords(t) >= 5 && /[،.؛:]/.test(t) && !generic;
  };
  /* ═══ إحالة صفحات ليست سندًا ═══
     «النصوص، الوثائق ص من 44 إلى 56 …» عنوانُ صفحاتٍ لا نصّ يُوظَّف، وكان
     يُطبع سندًا ثانيًا في الإدماج (رُصد في 3م/ف2). يُستبعد من السندات، ويُعلن
     نقص السند إن لم يبقَ نصّ حقيقي. */
  const pageRef = (t: string): boolean =>
    (/\bص\s*\d|من\s+\d+\s+إلى\s+\d+|\d{2,}\s*[\-–]\s*\d{2,}/.test(t) && t.split(/\s+/).length <= 12);
  /* ═══ السند لا يكون الوضعية نفسها ═══
     `problemSituation` هو نصّ الوضعية الذي يُطبع سياقًا في السؤال؛ عرضُه
     سندًا يعني تكرار الفقرة نفسها مرتين («السند 1» = «السياق»). قِيس في
     1م/ف2: تشابه 97% بين السند والسياق. يُستبعد السند الذي تتجاوز كلماته
     المشتركة مع الوضعية 60% — وتُجلب سندات أخرى من المذكرة. */
  const isEchoOfWork = (t: string): boolean => {
    const work = (pack?.problemSituation ?? "").replace(/\s+/g, " ").trim();
    if (work.length < 40) return false;
    const words = (x: string) => x.replace(/[«»،.:؛؟!\-_]/g, " ").split(/\s+/).filter((w) => w.length > 2);
    const set = new Set(words(work));
    const mine = words(t);
    if (mine.length < 4) return false;
    const hit = mine.filter((w) => set.has(w)).length / mine.length;
    return hit > 0.6;
  };
  const packSupports = realSupports(pack)
    .filter((t) => !pageRef(t) && !isEchoOfWork(t) && (goodSupport(t) || looseSupport(t)))
    .slice(0, 2);
  /* ═══ سندان لا سند ═══
     الورقة الرسمية تعطي سندين («السند 1» و«السند 2»). وكان الاختيار
     «سندات الحزمة أو سندات الدرس» — فإن حملت الحزمة سندًا واحدًا سُلِّم
     الإدماج بسند واحد صامتًا (قِيس: ورقة المدنية). الآن تُكمَّل من نصوص
     الدرس، وإن لم يكتمل النصاب يُعلَن في الورقة (ترى أدناه في المحرك). */
  /* ═══ ترتيب السند: الأغنى أولًا، والملتصق لا يُذكر اسم درسه بلا داعٍ ═══
     رُصد: سندٌ بلا عنوان («الأنماط الثقافية، أهليل قوارة…») سبق سندًا معرَّفًا
     («تعريف التنوع الثقافي: …»)، والترتيب يُقرأ في الورقة. فالمعطى ذو العنوان
     المسمّى يُقدَّم، والملتصق يُذكر باسم درسه في الترويسة لا في متنه. */
  /* ═══ تعدادُ خطوات ليس سندًا ═══
     «خطوات دراستها: طبيعتها، مصدرها، إطارها…» قائمة بنود لا نصّ يُوظَّف،
     وكانت تسبق النصّ الحقيقي (وهو السند الحقيقي في مذكرة 4م). تُستبعد القوائم
     المفتوحة: نقطتان ثم أربعة بنود قصيرة أو أكثر. */
  const openList = (t: string): boolean => {
    const after = t.split(/[:：]/)[1] ?? "";
    const items = after.split(/[،,]/).map((x) => x.trim()).filter(Boolean);
    return items.length >= 4 && items.every((x) => x.split(/\s+/).length <= 4);
  };
  const ranked = [...packSupports, ...lessonSupports().filter((t) => !packSupports.includes(t))]
    .filter((t) => !openList(t))
    /* السند لا يعيد سياق الوضعية: نصّها سيُطبع في السؤال، وتكراره سندًا
       يقرأ فقرة واحدة مرتين (قِيس: 1م/ف2، تشابه 97%). */
    .filter((t) => !isEchoOfWork(t))
    .filter((t, i, arr) => arr.indexOf(t) === i)
    .sort((x, y) => Number(/[:：]/.test(y)) - Number(/[:：]/.test(x)) || nameWords(y) - nameWords(x))
    .slice(0, 2);
  const supports = ranked;
  /* سياق الإدماج: **مشكلة الدرس الخاصة بهذا الدرس** أولًا. حزم بعض الدروس
     ترث مشكلة المقطع (رُصد: «الثورة التحريرية» حملت سياق الاحتلال 1830).
     نرفض سياقًا يذكر درسًا آخر صريحًا، فيُستبدل بسياق مشتق من عناصر الدرس. */
  let situation = (pack?.problemSituation ?? "").replace(/\s+/g, " ").trim();

  /* ═══ سياق الإدماج من **نصّ الوضعية نفسها** لا منقولًا من مذكرة أخرى ═══
     قِيس على مذكرات 2م: المقطع الأول يعيد الوضعية الانطلاقية في كل مذكرة
     («في حوار مع زملائك أكدت أن الدولة الإسلامية استمرت…»)، فوُضع سياق
     الدولة الإسلامية في ورقة مادتها الجغرافيا. إذا ذُكرت **مادة** صريحة في
     السياق وهي غير مادة السؤال، فهو سياق مذكرة أخرى ⇒ يُسقَط ويُشتق بدله. */
  /* ═══ تصنيف مادة السياق بالعدّ لا بأول كلمة تصادف ═══
     كان الشرط «أول كلمة تدلّ على مادة» ⇒ سياق مدني 2م «تشاجر **سكان** حيكم
     حول… مكان رمي القمامة» يُصنَّف جغرافيا (لكلمة «سكان») فيُسقَط، ويُستبدل
     بعبارة عامة. والكلمات المفردة المشتركة («سكان»، «مكان»، «دولة») لا تصنّف
     وحدها. الآن يُعدّ الدليل لكل مادة، ولا يُسقَط السياق إلا إذا كانت **مادة
     أخرى** أقوى بأدلّة أكثر (2 على الأقل) من مادة الدرس نفسها. */
  const DOMAIN_WORDS: Record<"history" | "geo" | "civics", RegExp> = {
    geo: /\b(?:جغراف|مناخ|إقليم|تضاريس|تضاريسي|هطول|حرارة|سهول|هضاب|جبال|أودية|سواحل|خريطة)\b/g,
    civics: /\b(?:مدني|قانون|مؤسسة|حوار|مواطن|حقوق|واجبات|جمعية|انتخاب|مجلس|بلدية)\b/g,
    history: /\b(?:تاريخ|خلافة|ثورة|احتلال|معركة|دولة\s+إسلامية|استعمار|مقاومة|مؤتمر)\b/g,
  };
  const domainScore = (s: string, key: keyof typeof DOMAIN_WORDS): number =>
    (s.match(DOMAIN_WORDS[key]) ?? []).length;
  const own = /جغراف/.test(input.subject) ? "geo" : /مدني/.test(input.subject) ? "civics" : "history";
  const foreign = (["history", "geo", "civics"] as const)
    .filter((k) => k !== own)
    .map((k) => ({ k, score: domainScore(situation, k) }))
    .sort((a, b) => b.score - a.score)[0];
  if (situation.length >= 40 && foreign && foreign.score >= 2 && foreign.score > domainScore(situation, own)) {
    situation = "";
  }

  /* منع سياق يذكر درسًا آخر صريحًا */
  if (situation.length >= 40 && /درس «([^»]+)»/.test(situation) && !situation.includes(lessonTitle)) {
    situation = "";
  }

  /* ═══ رصد 2026-11-30: مشكلة الوضعية تُشارَك بين دروس المقطع كله في التاريخ
     (الدروس الثلاثة 4م/التاريخ الوطني تحمل البرنامج نفسه: «كيف تم احتلال
     الجزائر … حتى 1962»)، فحمل درس «الثورة التحريرية» سياق الاحتلال.
     الحكم هنا على **الدلالة** لا على المصادفة: نُسقط الكلمات العامة (الجزائر،
     فرنسا، الثورة، سنة…) ونقيس التقاطع مع **مضامين** عناصر الدرس وحدها؛
     وتقاطع دالتين على الأقل شرط لقبول السياق. وإلا: سياق مشتق من الدرس. */
  /* تُطبَّع قبل المقارنة (ة→ه، أ→ا) — وإلا مرّت «الثوره» ككلمة دالة */
  const GENERIC = new Set(
    [
      "الجزائر","الجزائري","الجزائرية","فرنسا","الفرنسي","الفرنسية","الثورة","التاريخ","التاريخي",
      "العالم","العالمي","سنة","يوم","قرن","المتوسط","الشعب","الوطنية","الوطني","الدراسة","درس",
      "جانفي","فيفري","مارس","أفريل","ماي","جوان","جويلية","أوت","سبتمبر","أكتوبر","نوفمبر","ديسمبر",
    ].map((w) => norm(w)),
  );
  const factsCorpus = norm(elements.flatMap((e) => [e.name, ...e.facts]).join(" "));
  const contentWords = norm(situation)
    .split(" ")
    .filter((w) => w.length >= 4 && !GENERIC.has(w));
  const overlap = [...new Set(contentWords.filter((w) => factsCorpus.includes(w)))];
  /* عتبة ثلاث كلمات دالة: تقاطع كلمة أو كلمتين في نصوص التاريخ مصادفة
     (وردت «جوان» و«الثورة» في برنامج المقطع كله). */
  /* ═══ عتبة التقاطع: كلمتان دالتان لحزم مذكرات الأستاذ ═══
     قِيس على مذكرات (2م): مشكلة «الخصائص الطبيعية لقارة آسيا» («… فما معنى
     قوله؟») تتقاطع مع حقائق درسها في كلمتين («المناخ»، «الظواهر»)، فرفضتها
     العتبة الثلاثية وأسقطت سياقًا حقيقيًا. وحزم المذكرات تحمل مشكلة **الدرس**
     لا المقطع، فالمعيار يبقى: ألّا يكون السياق عامًّا للمقطع. */
  const memoSourced = /teacher-memo/.test(pack?.provenance ?? "");
  /* ═══ ذكر الدرس في السياق = ملكية صريحة ═══
     سياق مدنية 2م («تشاجر سكان حيكم… كيف تقنع أبناء حيكم بأهمية الحوار؟»)
     لا يتقاطع لفظيًّا مع **تعريفات** الدرس، لأن التقاطع يقيس المفاهيم لا
     الوضعية. وذكر اسم الدرس في السياق دليل ملكية أقوى من تقاطع الكلمات،
     فلا يُسقَط سياق حقيقي بحجّة أنه لا يشبه التعريفات. */
  const mentionsLesson = norm(situation).includes(norm(lessonTitle)) && norm(lessonTitle).length >= 5;
  const situationBelongsToLesson =
    situation.length >= 40 && (mentionsLesson || overlap.length >= (memoSourced ? 2 : 3));
  if (situation.length >= 40 && !situationBelongsToLesson) {
    situation = "";
  }

  /* ═══ الاسم الضميري داخل السؤال يُنسَب إلى درسه دائمًا ═══
     «توظّف فيها «أنواعها»» سؤالٌ لا يُفهم خارج الورقة: القارئ لا يعرف أنواع
     ماذا. `withLesson` تُلحق الدرس بالاسم الضميري، وكانت تُستعمل في
     التعليمات المتأخرة فقط — فنصّ الاختيار وصح/خطأ والقصير ظلّت تسأل عن
     «أنواعها» عاريةً (قِيس: 7 أسئلة في 24 ورقة). الآن كل ظهور يمرّ بها. */
  /* الاسم الضميري يُوسَّع بعنوان درسه («أنواعها» ⇒ «أنواع الوثيقة التاريخية»)،
     وإن تعذّر التوسيع أُلحق بالدرس. الصيغة القديمة كانت تُنتج «أنواعها» من
     درس «…» — تُسمّي المصدر ولا تُسمّي المعنى. */
  const pronounced = (e: ElementFact): string => {
    const raw = e.name.trim().replace(/^«|»$/g, "").trim();
    if (!PRONOUN_NAME.test(raw)) return e.name;
    /* الاسم يُمرَّر كما هو: «خطوات دراستها» مفتاحها بطوله، وقطعه إلى
       «خطوات» يُنتج «خطوات الوثيقة التاريخية» بدل «خطوات دراسة …». */
    const wide = pronounExpanded(raw, lessonTitle);
    return wide ? wide : `${e.name}» من درس «${lessonTitle}`;
  };
  /* «توظّف فيها «أنواعها»» لا يُفهم خارج الورقة — أنواع ماذا؟ الاسم الضميري
     يُقرن بالعنوان الحقيقي داخل التعليمة المطبوعة. */
  const phrase = (e: ElementFact) => (e.named ? `«${pronounced(e)}»` : "عناصر الدرس الأساسية");

  /* ═══ عيبان رُصدا في ورقة أستاذ حقيقية ═══
     (أ) «سياقان ملتصقان»: مشكلة الوضعية تُخزَّن أحيانًا نصَّين متتاليين
         يجمعهما شرطة («… القمامة. — في حوار تلفزيوني قال…»)، فيُطبعان سياقًا
         واحدًا لا يجمعهما موضوع. نكتفي بالأول ونُسقط ما بعده.
     (ب) سياق المقطع لا الدرس: إن لم يذكر السياق عنوان الدرس ولا عنصرًا من
         عناصره، فالتلميذ يُطلب منه توظيف مكتسبات درسٍ في وضعيةٍ ليست له.
         نُسبق السياق بمرساة الدرس بدل إسقاطه: السياق يبقى (فيه مشكلة حقيقية)
         ويُعرَف عن أي درس. */
  /* مرساة السياق: المقطع لا الدرس — اسم الدرس في ترويسة الورقة، وإعادته
     داخل كل سؤال تجعل النص آلة (قياس: 759 من 891). */
  /* ═══ سياقٌ هو تعليمةُ الحصة لا مشكلةٌ ═══
     بعض المذكرات تحفظ في `problemSituation` سطورَ هندسة الدرس لا الوضعية:
     «محاولة حل المشكلة - تقديم الوضعية المشكلة الجزئية مع سنداتها ومناقشتها
     - الشروع في معالجة التعليمات…» — وهذا ليس سياقًا يُوظَّف، وإنما هو
     التعليمة نفسها. يُرفَض ويُشتق سياق من الدرس. (قِيس: 3 أوراق من 24). */
  const META_LESSON =
    /(تقديم الوضعية|الوضعية المشكلة الجزئية|مناقشتها|الشروع في معالجة|المكتسبات القبلية|بناء التعلمات|الحصة|مرحلة|التقويم المرحلي|السندات والتعليمات)/;
  if (situation && META_LESSON.test(situation)) situation = "";
  /* ═══ سياقٌ هو **تعليمة الإدماج** لا مشكلته ═══
     رُصد في مذكرات 2م: الوضعية الإدماجية تُخزَّن بجملة هندستها — «اعتمادا على
     السندات ومكتسباتك القبلية حرر فقرة توضح الأمر» — وهي تعليمة لا حادثة.
     تُرفَض ويُشتق سياق مقيَّد بدلًا منها. */
  const INTEG_INSTRUCTION = /(حرر فقرة|حرّر فقرة|اعتمادا على السندات|اعتمادًا على السندات|مكتسباتك القبلية|توضح الأمر|أنتج فقرة|اكتب فقرة)/;
  if (situation && INTEG_INSTRUCTION.test(situation) && !/[.؟]\s*\S/.test(situation.slice(0, 60))) {
    situation = "";
  }
  const segClean = (segment ?? "").replace(/^مقطع\s*/, "").trim();
  const anchorLine = segClean ? `سياق من درس في مقطع «${segClean}»: ` : "";
  let picked = situation.slice(0, 420);
  if (picked) {
    const parts = picked.split(/\s+—\s+|\s+-\s+(?=[فيقوسش]|شاهد|قرأ|قال)/);
    if (parts.length > 1) picked = parts[0]!.trim();
    /* جملة واحدة طويلة قد تحمل سياقين أيضًا: نقطع عند أول جملة تامة إن
       تجاوز النص 260 حرفًا (وضعية المقطع تُكتب عادة مقطعين). */
    if (picked.length > 260) {
      const stop = picked.search(/[.؟!]\s/);
      if (stop > 80) picked = picked.slice(0, stop + 1).trim();
    }
  }
  /* ═══ السياق المُشتق: **قضية محدَّدة** لا «موقفٌ يتصل بالمقطع» ═══
     قِيس على ورقة أستاذ حقيقية (مدنية 2م/الحوار): الإدماج يُعطى حادثة بعينها
     («تشاجر سكان حيّك حول لعب الأطفال أمام الأبواب ومكان رمي القمامة»)،
     والسياق المُشتق عندنا كان «في محيطك موقفٌ يتصل بمقطع…» — عبارة تصلح لأي
     درس في المادة، وهي أضعف ما في الورقة (8 نقاط على مجهول).
     والقاعدة تبقى: **لا نلفّق حادثة**. البديل الصادق أن يختار التلميذ حادثة
     من محيطه **مُقيَّدة بالمفهومين** ويصفها في سطر قبل المعالجة — فيصير
     المطلوب محدَّدًا ومسنَدًا، ويُعلَن في الورقة أن المشكلة من عند التلميذ. */
  const DERIVED = DERIVED_CONTEXT_MARK;
  const context =
    picked.length >= 40
      ? `${anchorLine}${picked}`
      : `${DERIVED} اختر حادثة واحدة من مدرستك أو حيّك تجد فيها ${
          first.named ? `«${first.name}»` : "عناصر الدرس"
        }${second ? ` و«${second.name}»` : ""}، ثم اكتبها في سطر واحد قبل أن تعالج المطلوب.`;

  /* ═══ سلم الإدماج ═══
     كان التوزيع يُقرَّب كل بند على حدة (30%+35%+20%+15%) فيخرج المجموع 16
     لسؤال بـ8 نقاط — عيب حاجز رصده تدقيق VE-05 على ورقة حقيقية. هنا يُوزَّع
     المجموع بالضبط: ثلاث نقاط أعلى ثم الباقي، بخطوات 0.5. */
  const weights = [0.3, 0.35, 0.2, 0.15];
  const grid = weights.map((w) => Math.round(points * w * 2) / 2);
  const shortfall = Math.round((points - grid.reduce((a, b) => a + b, 0)) * 2) / 2;
  if (shortfall !== 0) grid[0] = Math.round((grid[0]! + shortfall) * 2) / 2;

  const label = (e: ElementFact) => (e.named ? `«${pronounced(e)}»` : "عنصرًا من الدرس");
  /* التربية المدنية: وضعية الإدماج فيها **إجرائية** (إجراء مقترح/موقف)،
     لا سرد تعريفات — وإلا صارت فقرة إنشائية لا تقيس كفاءة مدنية. */
  const civicDemand = input.civics
    ? "\n• المطلوب مدنيًّا: إجراء عملي واحد قابل للتنفيذ في محيطك (من المدرسة أو الحي) + موقف معلَّل."
    : "";
  /* ═══ إعلان مصدر السند في الورقة ═══
     سندٌ واحد من مذكرة الأستاذ ليس عيبًا يُسكَت عنه: يُكتب مصدره بعد نصّه،
     ويُعلَن النقص (سندان في الورقة الرسمية). القيد: لا يُولَّد نصّ بديل. */
  const sourceNote = supports.length < 2 && (pack?.problemSituation ?? "").length >= 40 ? "مذكرة الأستاذ" : "";
  const expected = [`${label(first)}: ${first.detail.slice(0, 200)}`];
  if (second) expected.push(`${label(second)}: ${second.detail.slice(0, 200)}`);

  return {
    type: "integration",
    part: 2,
    points,
    bloom: "synthesize",
    context,
    /* النص يحمل السياق مرة واحدة؛ و`context` يبقى منفصلًا لمن يعرضه سندًا. */
    text: context.startsWith("سياق من مقطع") ? context : `السياق: ${context}`,
    instruction: `انطلاقًا من السياق${supports.length ? " والسند" : ""} ومكتسباتك من الدرس، حرّر فقرة من ستة إلى ثمانية أسطر توظّف فيها ${phrase(first)}${
      second ? ` و${phrase(second)}` : ""
    }${second ? "، مع الاستشهاد بعنصر واحد على الأقل من الدرس لكل منهما" : "، مع الاستشهاد بعنصرين على الأقل من الدرس"}، وأبدِ موقفك معلَّلًا في السطر الأخير.${
      context.startsWith(DERIVED) ? " (السطر الأول: الحادثة التي اخترتها باختصار.)" : ""
    }${civicDemand}`,
    answer:
      `عناصر الإجابة المنتظرة:\n` +
      expected.map((e) => `• ${e}`).join("\n") +
      (context.startsWith(DERIVED)
        ? `\n• السطر الأول (الحادثة المختارة): يُقبل كل حادثة صالحة، ويُخصم 0.5 ن إن لم يصفها التلميذ.`
        : "") +
      `\n\nمعايير التقييم (${points} نقاط):\n• الملاءمة مع الوضعية (فهم التعليمة واحترام عدد الأسطر): ${grid[0]} ن\n• استعمال أدوات المادة ومفاهيمها (توظيف العنصرين بدقة): ${grid[1]} ن\n• الانسجام (مقدمة/عرض/خاتمة وتسلسل الأفكار): ${grid[2]} ن\n• الإتقان وسلامة اللغة: ${grid[3]} ن`,
    /* ═══ سندٌ لا يكرّر السياق ═══
       حين لا تحمل المذكرة إلا الوضعية نفسها، كان نصّها يُطبع سندًا ويسطّر
       سياقًا في السؤال — فقرة واحدة مرتين (قِيس في 1م/ف2). البديل من
       **مضمون الدرس**: جملة معطيات من عناصره، مصدرها معلَن («من مضمون
       الدرس») لا منقولًا عن كتاب. */
    sources: (() => {
      const out = supports.map((t, i) => ({
        label: `السند ${i + 1}`,
        text: /[.؟!]$/.test(t) ? t.slice(0, 260) : `${t.slice(0, 260)} …`,
        origin: pack?.sourceLabels?.[i] ?? pack?.sourceRef ?? (sourceNote || "مذكرة القسم"),
      }));
      if (!out.length) {
        const solid = elements
          .filter((e) => e.named && (e.facts ?? []).length >= 2)
          .map((e) => ({ head: e.name.trim(), body: (e.facts ?? []).slice(0, 3).join("، ") }))
          .filter((x) => x.head && x.body.length >= 12);
        if (solid.length) {
          out.push({
            label: "السند 1",
            text: solid.slice(0, 2).map((x) => `${x.head}: ${x.body}`).join(" — ").slice(0, 280) + " …",
            origin: "من مضمون الدرس",
          });
        }
      }
      return out;
    })(),
    /* الإدماج يُسنَد إلى **العناصر** لا إلى حقيقة مفردة: تكرار الحقيقة نفسها
       في الإدماج وسؤال سابق يُقرأ تكرارًا للفكرة (وقد رُصد في التدقيق). */
    grounding: { element: [first.name, second?.name].filter(Boolean).join(" + "), origin: "problem_situation" },
  };
}
