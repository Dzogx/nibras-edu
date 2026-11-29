/**
 * تصنيف الأفعال الرسمي — «تصنيف المستويات الخاصة بالإتقان» (مادة الاجتماعيات).
 *
 * المصدر: جدول المستويات الستة (المستوى / التصنيف / وصف السلوك / الأفعال):
 *   1 — المعرفة: الاسترجاع أو تذكر المعلومات
 *   2 — الفهم: فهم المعنى وإعادة ذكر البيانات بالكلمات الخاصة
 *   3 — التطبيق: استخدام المعرفة ووضع المبادئ موقع التنفيذ
 *   4 — التحليل: تفسير العلاقات بين العناصر والمداخل
 *   5 — التركيب (الإنتاج / الإبداع): تطوير تراكيب جديدة ومنظمة
 *   6 — التقويم: الحكم المتعلق بمعيار — داخلي أو خارجي
 *
 * الأفعال الواردة في الجدول هي السلطة لصياغة التعليمات والمهام.
 * الأفعال المشتركة بين صفّين تُحسم هكذا (موثّق هنا حتى لا تُبتكر قواعد أخرى):
 *   صنّف/ميّز/استنتج/علّل → تحليل · قيّم/دقّق/راجع → تقويم ·
 *   ناقش/مثّل → فهم · أنشئ → تركيب · حوّل → تطبيق.
 */

export type VerbFamily =
  | "remember"
  | "understand"
  | "apply"
  | "analyze"
  | "synthesize"
  | "evaluate";

export const VERB_FAMILY_LEVEL: Record<VerbFamily, number> = {
  remember: 1,
  understand: 2,
  apply: 3,
  analyze: 4,
  synthesize: 5,
  evaluate: 6,
};

export const BLOOM_LEVEL_NUM: Record<string, number> = {
  remember: 1,
  understand: 2,
  apply: 3,
  analyze: 4,
  synthesize: 5,
  evaluate: 6,
};

/** أسماء العائلات بالعربية — لرسائل التصحيح والعرض */
export const VERB_FAMILY_LABEL: Record<VerbFamily, string> = {
  remember: "المعرفة",
  understand: "الفهم",
  apply: "التطبيق",
  analyze: "التحليل",
  synthesize: "التركيب (الإنتاج)",
  evaluate: "التقويم",
};

/**
 * عائلات الأفعال كما وردت في الجدول. تُطابَق على نص بلا تشكيل
 * (التشكيل يُزال قبل المطابقة)، ولذلك الأفعال هنا بلا شدة.
 * الترتيب عند الجمع: الأكثر تحديدًا أولًا (حلّل قبل حلّ؛ أنشئ في التركيب).
 */
export const VERB_RULES: Record<VerbFamily, RegExp> = {
  /* 1 — المعرفة */
  remember:
    /تعرف|عرف|اذكر|ذكر|سمي|سمّ?ّ?ي|عدد|عدّ?د|اكمل|أكمل|حدد|حدّ?د|ارخ|أرّ?خ|رتب|رتّ?ب|ارتب|أربط|انتخب|احذف|حذف|طابق|استخرج|استنبط/g,
  /* 2 — الفهم */
  understand:
    /فسر|فسّ?ر|وضح|وضّ?ح|اشرح|أوضح|لخص|لخّ?ص|اعد صياغه|أنقل|انقل|مثل|مثّ?ل|ميز|ميّ?ز|ناقش|اعرب|أعرب|تخيل|اعد تقرير|بصيغه اخري|بأسلوبك|بتعبيرك/g,
  /* 3 — التطبيق */
  apply:
    /استعمل|استخدم|وظف|وظّ?ف|طبق|طبّ?ق|حلل?(?!ل)|حوّ?ل|أدخل|ادخل|جرّ?ب|اجري|أجرى|احسب|غيّ?ر|جهّ?ز|تفاعل|صرّ?ح|عمل ب/g,
  /* 4 — التحليل */
  analyze:
    /حلل|حلّ?ل|صنف|صنّ?ف|قارن|استنتج|فرق|فرّ?ق|عنون|اكتشف|علل|علّ?ل|فهرس|استخلص|وزن|وزّ?ن|خطط|اسأل|اسال|حدد العلاقه|ميّ?ز/g,
  /* 5 — التركيب (الإنتاج/الإبداع) */
  synthesize:
    /بلور|بلّ?ر|أنشئ|انشئ|ابتكر|صمم|صمّ?م|أنتج|انتج|اعرض|أعرض|صنع|صنّ?ع|أبدع|ابدع|ضع خطا|ضع تصورا|اعد البناء|حرر|حرّ?ر|اقترح|طور|طوّ?ر|اكتب|اعتمد.?ا على/g,
  /* 6 — التقويم */
  evaluate:
    /قيم|قيّ?م|احكم|حكم|برر|برّ?ر|انقد|انتقد|اختر الافضل|رجح|رجّ?ح|دقق|دقّ?ق|استدل|حاكم|قوم|قوّ?م|جادل|دافع|راجع|أبرز|ابرز|رأيك|تقييمك/,
};

/** توحيد النص للمطابقة: إزالة التشكيل وتوحيد الهمزات والتاء المربوطة */
export function normalizeAr(s: string): string {
  return s
    .replace(/[\u064B-\u0652\u0670]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي");
}

/**
 * مستوى الفعل الواحد (للبحث المباشر في الاختبارات والعرض).
 * يطابق بالبداية على النمط المُوحَّد؛ الأطول أولًا.
 */
const LEVEL_KEYS: { key: string; family: VerbFamily }[] = (
  Object.keys(VERB_RULES) as VerbFamily[]
).flatMap((family) => {
  const source = VERB_RULES[family].source;
  /* كل بديل في النمط = فعل محتمل؛ نحتفظ بالمتون الحرفية فقط */
  const alts = source
    .split("|")
    .map((a) => a.replace(/[()\\^$?.*+[\]{}]/g, "").trim())
    .filter((a) => a.length >= 2 && !/[^ء-يA-Za-z ]/.test(a));
  return alts.map((key) => ({ key: normalizeAr(key), family }));
}).sort((a, b) => b.key.length - a.key.length);

export function verbLevelOf(verb: string): VerbFamily | null {
  const v = normalizeAr(verb).trim();
  if (!v) return null;
  for (const { key, family } of LEVEL_KEYS) {
    if (v.startsWith(key) || key.startsWith(v)) return family;
  }
  return null;
}

export interface VerbVerdict {
  /** العائلة المسيطرة (أول فعل مطابق في التعليمة) */
  family: VerbFamily | null;
  /** الأفعال المكتشفة (حتى 3) */
  verbs: string[];
  /** رقم المستوى المقابل (1..6) */
  level: number | null;
  /**
   * قياس دقيق اختياري (tgm155): أعلى مستوى لأفعال **الكلمة الأولى** في
   * التعليمة. الرموز التي تُطابق داخل كلمة («دق» في «بدقة»، «رح» في
   * «اشرح»، «فق» في «فقرة») تُستبعد لأنها ليست أفعال مطلب. يُطلب صراحةً
   * عبر `PaperContext.verbLevelFromText` كي لا تتغيّر أحكام الأرشيف.
   */
  strictLevel?: number | null;
  /** ملاحظة موجزة للعرض — لا تحكم تربويًا */
  note: string;
}

/** ترتيب الفحص: الأكثر تحديدًا أولًا حتى لا يبتلع «حلّ» فعل «حلّل» */
const FAMILY_SCAN_ORDER: VerbFamily[] = [
  "analyze",
  "synthesize",
  "evaluate",
  "apply",
  "understand",
  "remember",
];

/**
 * تقييم فعل التعليمات وفق التصنيف الرسمي.
 * يُستعمل في: (1) وسم بلوم للفعل — (2) حارس تطابق الفعل مع مستوى السؤال.
 */
export function evalVerb(instruction: string): VerbVerdict {
  const flat = normalizeAr(instruction ?? "");
  const hits: { family: VerbFamily; token: string; at: number }[] = [];
  for (const family of FAMILY_SCAN_ORDER) {
    /* النمط يُوحَّد أيضًا حتى يطابق النص المُوحَّد («أنشئ» ← «انشي») */
    const re = new RegExp(normalizeAr(VERB_RULES[family].source), "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(flat)) !== null) {
      if (!m[0]) {
        re.lastIndex += 1;
        continue;
      }
      hits.push({ family, token: m[0], at: m.index });
      if (hits.length > 12) break;
    }
  }
  if (!hits.length) {
    return {
      family: null,
      verbs: [],
      level: null,
      note: "لا فعل إجرائي معتمد في تصنيف المستويات",
    };
  }
  hits.sort((a, b) => a.at - b.at || FAMILY_SCAN_ORDER.indexOf(a.family) - FAMILY_SCAN_ORDER.indexOf(b.family));
  const family = hits[0]!.family;
  const verbs = [...new Set(hits.map((h) => h.token))].slice(0, 3);
  return {
    family,
    verbs,
    level: VERB_FAMILY_LEVEL[family],
    /* القياس الدقيق: الأفعال التي تبدأ كلمة في النص المُوحَّد، وأعلاها.
       «قيمة» تبدأ كلمة لكنها اسم لا فعل ⇒ تُستبعد إذا تلاها تاء مربوطة. */
    strictLevel: (() => {
      const wordInitial = hits.filter((h) => {
        const before = flat[h.at - 1] ?? " ";
        const after = flat[h.at + h.token.length] ?? " ";
        return !/[\u0621-\u064A]/.test(before) && after !== "ه";
      });
      if (!wordInitial.length) return VERB_FAMILY_LEVEL[family];
      return Math.max(...wordInitial.map((h) => VERB_FAMILY_LEVEL[h.family]));
    })(),
    note: `فعل التعليمات «${verbs[0]}» → ${VERB_FAMILY_LABEL[family]}`,
  };
}

/**
 * حارس التوافق: فعل التعليمات مقابل مستوى بلوم المعلن للسؤال.
 * يتسامح بفارق مستويين (كما في التصنيف المعرفي: الفعل الأقرب أحيانًا
 * يُدرَج في مستوى مجاور)؛ ما تجاوز ذلك يحتاج مراجعة.
 */
export function verbBloomSpan(
  instruction: string,
  bloom: string | undefined,
): { family: VerbFamily | null; gap: number; ok: boolean; note: string } {
  const vv = evalVerb(instruction);
  const qLevel = BLOOM_LEVEL_NUM[bloom ?? "understand"] ?? 2;
  if (!vv.family) return { family: null, gap: 99, ok: false, note: vv.note };
  const gap = Math.abs(qLevel - vv.level!);
  return {
    family: vv.family,
    gap,
    ok: gap <= 2,
    note: vv.note,
  };
}
