import type { BloomLevel } from "@/schemas/common";

/* ============================================================
 * مدقق بلوم المستقل — Independent Bloom Validator (P2.1-A)
 *
 * طبقة استدلالية (heuristic) لا تعتمد على وسم bloom الذي أعاده
 * النموذج، بل تفحص صياغة المهمة نفسها: أفعال الأمر، بنية السؤال،
 * نوعه، وسياقه. ثم تقارن استدلالها بوسم النموذج:
 *
 *   match    → يمر (مع إشارة أن التحقق استدلالي لا إثبات مطلق)
 *   mismatch → needsReview (المسافة ≥ مستويين)
 *   uncertain→ needsReview (فعل غامض / تعدد أفعال / بلا مؤشر)
 *
 * هذا الاستدلال لا يدّعي يقينًا: مستويات بلوم متجاورة كثيرًا ما
 * تتداخل في الصياغات العربية، ولهذا يُعلن الشك بدل الحسم.
 * ============================================================ */

/** ترتيب المستويات لقياس المسافة بينها */
const LEVEL_ORDER: BloomLevel[] = ["remember", "understand", "apply", "analyze", "synthesize", "evaluate"];

export interface BloomHeuristic {
  /** المستوى المستدل (null = لم نستدل بشيء بثقة) */
  level: BloomLevel | null;
  confidence: "high" | "medium" | "low";
  /** المستويات المكتشفة كلها (تعدد الأفعال) */
  levels: BloomLevel[];
  /** ما رُصد في الصياغة — يعرض للأستاذ عند المراجعة */
  signals: string[];
}

export interface BloomComparison {
  verdict: "match" | "mismatch" | "uncertain";
  heuristic: BloomHeuristic;
  /** رسالة عربية جاهزة للعرض في قضايا المراجعة */
  note: string;
}

/* ═══════════ خرائط الأفعال والصياغات ═══════════ */

interface VerbRule {
  /** نمط الكشف */
  pattern: RegExp;
  level: BloomLevel;
  confidence: "high" | "medium";
  label: string;
}

const VERB_RULES: VerbRule[] = [
  /* تذكّر */
  { pattern: /عرّف|^عرف\s|(^|\s)عرف\s/, level: "remember", confidence: "high", label: "عرّف" },
  { pattern: /اذكر|أذكر/, level: "remember", confidence: "high", label: "اذكر" },
  { pattern: /سمِّ|(^|\s)سمِ|^سم\s/, level: "remember", confidence: "high", label: "سمِّ" },
  { pattern: /عدّد|عدد\s+ثلاث|عدد\s+اثن/, level: "remember", confidence: "high", label: "عدّد" },
  { pattern: /متى\s|في\s+أي\s+سنة|ما\s+التاريخ/, level: "remember", confidence: "medium", label: "سؤال تاريخي مباشر" },
  { pattern: /أكمل|املأ|املأ\s+الفراغ|ضع\s+علامة|صل\s+بين|خط\s+ما\s+يناسب/, level: "remember", confidence: "high", label: "صيغة استرجاع (فراغ/توصيل/صح)" },
  /* «أرّخ» فعل استرجاع رسمي (جدول تصنيف المستويات) — كان غائبًا فتسقط
     أسئلة التواريخ إلى «بلا فعل واضح» رغم وضوحها. */
  { pattern: /أرّخ|أرخ\s|أرِّخ/, level: "remember", confidence: "high", label: "أرّخ" },
  /* «حدّد» بالشدّة أيضًا، ومع «مساحة/عدد» وغيرها من المعطيات المسترجعة */
  /* «حدّد قيمة/نسبة…» استرجاع مباشر: الطلب معطًى محفوظ لا تحليل.
     توسيع مشروع: في سؤال بسيط يجوز ذكر السند صراحةً، وجوابه محدَّد سلفًا. */
  { pattern: /حدّ?د\s+«?(التواريخ|الأحداث|الحدث|تاريخ|الأسماء|أهم\s+المصطلحات|مساحة|عدد|مواقع?|أسماء|قيمة|قيم|النسبة|نسبة|الرقم|رقم|الكمية|كمية|المعطيات|معطى|الاسم|الموقع)/, level: "remember", confidence: "high", label: "حدد (معطيات)" },

  /* فهم */
  { pattern: /فسّر|^فسر\s|(^|\s)فسر\s/, level: "understand", confidence: "high", label: "فسّر" },
  { pattern: /وضّح|(^|\s)وضح\s|اشرح|(^|\s)أوضح/, level: "understand", confidence: "high", label: "وضّح/اشرح" },
  { pattern: /لخّص|لخص\s|أعد\s+صياغة|بأسلوبك/, level: "understand", confidence: "high", label: "تلخيص/إعادة صياغة" },
  { pattern: /مثّل\s+على|أعط\s+مثالًا|اعط\s+مثال|مثالا\s+عن/, level: "understand", confidence: "medium", label: "تمثيل بمثال" },
  { pattern: /مع\s+التعليل|مع\s+تعليل/, level: "understand", confidence: "medium", label: "تعليل مطلوب (صح/خطأ معلل)" },
  { pattern: /استخرج\s+المعلومات\s+من\s+(الجدول|النص|الخريطة|المبيان)/, level: "understand", confidence: "medium", label: "استخراج معطيات مباشرة" },

  /* تطبيق */
  { pattern: /استعمل|استخدم\s+الخريطة|وظّف|وظف\s+مكتسباتك\s+في|طبّق/, level: "apply", confidence: "high", label: "استعمل/وظّف" },
  { pattern: /حلّ\s+المسألة|حل\s+التمرين|أنجز\s+التمرين|أنجز\s+الحساب/, level: "apply", confidence: "high", label: "إنجاز تمرين" },
  { pattern: /ارسم\s+(خريطة|مبيان|منحنى|مخطط)|أنشئ\s+جدولًا|حوّل|حول\s+هذه/, level: "apply", confidence: "high", label: "تمثيل بياني/تحويل" },

  /* تحليل */
  { pattern: /حلّل|^حلل\s|(^|\s)حلل\s/, level: "analyze", confidence: "high", label: "حلّل" },
  { pattern: /قارن|أوجه\s+الشبه|الفرق\s+بين|التشابه\s+والاختلاف/, level: "analyze", confidence: "high", label: "قارن" },
  /* «صنّف/رتب» في سؤال مطابقة (matching) مصنَّفٌ في شبكة العمل هنا بوصفه
     «فهمًا» (دنيا) — نصّ الشبكة: فهم = شرح/تصنيف. وإطلاقه إلى «تحليل» كان
     يجعل كل جدول تصنيف في ورقة 60/40 يظهر تعارضًا كاذبًا مع الوسم. */
  { pattern: /صنّف|صنف\s+ال|رتب\s+حسب/, level: "analyze", confidence: "medium", label: "صنّف/رتب" },
  { pattern: /استخرج(?!\s+المعلومات\s+من\s+(الجدول|النص|الخريطة|المبيان))|استخلاص/, level: "analyze", confidence: "medium", label: "استخرج/استخلاص" },
  /* «استنتج من الجدول/المبيان» قراءة معطيات مباشرة = فهم لا تحليل؛ أما
     «استنتج» المطلق فيُبقى تحليلًا (استنتاج علاقة غير معروضة). */
  { pattern: /استنتج\s+من\s+(الجدول|المبيان|المنحنى|الخريطة|الوثيقة|السند)/, level: "understand", confidence: "high", label: "استنتاج من معطى معروض" },
  { pattern: /استنتج(?!\s+من\s+(الجدول|المبيان|المنحنى|الخريطة|الوثيقة|السند))|استنتاج|ميّز|ميز\s+بين|فكّك/, level: "analyze", confidence: "medium", label: "استنتج/ميّز" },
  { pattern: /علّل|علل\s|فسّر\s+سبب|ما\s+أسباب/, level: "analyze", confidence: "medium", label: "علّل (تفسير سببي)" },
  { pattern: /حدد\s+(العلاقة|الأسباب|العوامل|الفرق|أوجه)|(?:بيّن|بين)\s+العلاقة/, level: "analyze", confidence: "high", label: "حدد/بيّن العلاقة أو الأسباب" },
  /* سياق المواقف المتعارضة (شائع في وضعيات BEM): حوار/خلاف بين موقفين
     يستدعي تحليل المواقف والاستدلال — الفعل وحده لا يكفي */
  { pattern: /أحدهما يرى|منهم من يرى|أحدهما يرفع من|خلاف حاد|حوارًا بين شخصين|حوار بين شخصين|مائدة مستديرة|بينما الآخر|والآخر يرى/, level: "analyze", confidence: "medium", label: "سياق مواقف متعارضة (تحليل موقفين)" },

  /* تركيب */
  { pattern: /حرر\s+فقرة|اكتب\s+فقرة|اكتب\s+مقال|تحرير\s+نص/, level: "synthesize", confidence: "high", label: "تحرير فقرة/نص" },
  /* F6 (P3.1): تغطية «اكتب موضوعًا/نصًا/حرر موضوعًا» — إنتاج إنشائي كامل */
  { pattern: /اكتب\s+موضوع|حرر\s+موضوع|اكتب\s+نص\s|اكتب\s+نصا$|اكتب\s+نصًا/, level: "synthesize", confidence: "high", label: "كتابة موضوع/نص إنشائي" },
  { pattern: /أنشئ\s+وضعية|صمّم|صمم\s|اقترح\s+حلًا|اقترح\s+حلا|أنجز\s+وضعية|أعد\s+إنتاج/, level: "synthesize", confidence: "high", label: "إنشاء/اقتراح (إنتاج)" },
  { pattern: /اعتمادًا\s+على\s+السندات\s+ومكتسباتك/, level: "synthesize", confidence: "medium", label: "صيغة الوضعية الإدماجية" },

  /* تقويم */
  { pattern: /قيّم|قيم\s+موقف|احكم\s+على|أصدر\s+حكمًا/, level: "evaluate", confidence: "high", label: "قيّم/احكم" },
  { pattern: /برّر|برر\s+رأيك|انقد|انتقد|أيد\s+أو\s+ادحض/, level: "evaluate", confidence: "medium", label: "برّر/انقد" },
  { pattern: /رأيك|ما\s+رأيك|هل\s+تعتقد|تقييمك/, level: "evaluate", confidence: "medium", label: "طلب رأي/حكم" },
];

/** صيغ غامضة — لا تحسم المستوى بذاتها */
const AMBIGUOUS_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /حدد(?!\s*(التواريخ|الأحداث|الحدث|تاريخ|الأسماء|العلاقة|الأسباب|العوامل|الفرق|أوجه|أهم\s))/, label: "«حدد» بلا موضوع صريح — يحتمل التذكر والتحليل" },
  { pattern: /تحدث\s+عن|تناول\s+بالشرح|اكتب\s+عن|ماذا\s+تعرف\s+عن/, label: "صيغة مفتوحة (تحدث عن/ماذا تعرف عن)" },
];

/** أنواع أسئلة الاسترجاع الصرف (تعرّف مباشر) — سقفها الطبيعي مستوى الفهم.
 * المطابقة والترتيب مستثنيان عمدًا: صيغتان تحملان بطبيعتهما أفعالًا
 * علاقية (صنّف/رتب/قارن) فلا يعد وجودها تعارضًا مع مستوى تحليلي. */
const RECALL_TYPES = new Set(["mcq", "true_false", "fill_blank"]);

/* ═══════════ الاستدلال ═══════════ */

export function analyzeBloomText(text: string, questionType?: string): BloomHeuristic {
  const clean = (text ?? "").trim();
  const signals: string[] = [];
  const found: { level: BloomLevel; confidence: "high" | "medium"; label: string }[] = [];

  if (clean.length < 8) {
    return { level: null, confidence: "low", levels: [], signals: ["نص قصير جدًا — لا مؤشر للتصنيف"] };
  }

  /* 1) الأفعال والصياغات */
  for (const rule of VERB_RULES) {
    if (rule.pattern.test(clean)) {
      found.push({ level: rule.level, confidence: rule.confidence, label: rule.label });
    }
  }

  /* 2) نوع السؤال كإشارة سياقية */
  /* سؤال تصنيف في جدول (matching): «صنّف/رتب» فعل علاقي بطبيعته، لكن
     المهمة في شبكة العمل «فهم — تصنيف» (دنيا). فالمستوى المعتمد للوسم
     هو understand ما لم يطلب السؤال حكمًا أو تركيبًا صريحًا. */
  const isClassification = questionType === "matching";
  if (isClassification) {
    signals.push("سؤال تصنيف/مطابقة في جدول — مهمته «فهم» في شبكة العمل (دنيا)");
  }
  if (questionType && RECALL_TYPES.has(questionType)) {
    signals.push(`صيغة السؤال (${questionType}) من صيغ الاسترجاع — سقفها المعتاد مستوى الفهم`);
  }
  if (questionType === "integration" || /الوضعية\s+الإدماجية|السند\s+\d|حرر\s+فقرة/.test(clean)) {
    found.push({ level: "synthesize", confidence: "high", label: "بنية وضعية إدماجية (سياق + سندات + تعليمة)" });
  }

  /* 3) صيغ غامضة */
  const ambiguous = AMBIGUOUS_PATTERNS.filter((a) => a.pattern.test(clean)).map((a) => a.label);

  /* 4) المستويات المكتشفة */
  const levels = [...new Set(found.map((f) => f.level))];
  for (const f of found) signals.push(`رُصد «${f.label}» → ${f.level}`);

  /* الوضعية الإدماجية تركيب بالتعريف — إن وُجد فعل تركيب فمع طلب
     الرأي فذلك جزء من الوضعية لا تعارض مستويات */
  if (levels.length > 1 && levels.includes("synthesize") && (questionType === "integration" || /حرر\s+فقرة|اعتمادًا\s+على\s+السندات/.test(clean))) {
    return {
      level: "synthesize",
      confidence: "high",
      levels: ["synthesize"],
      signals: [...signals, "بنية وضعية إدماجية — التركيب هو المستوى الحاكم وطلب الرأي جزء منه"],
    };
  }

  /* صياغة مركبة (شائعة في العربية: «عرّف بأسلوبك»، «ضع علامة مع التعليل»،
     وضعية BEM بسياق مواقف وتعليمة) — بلوم تراكمي: المهمة تبلغ أعلى
     مكوناتها على الأقل → المستوى الأعلى بثقة متوسطة ما دامت المكونات
     متقاربة (≤ مستويين فرعًا). التباعد الأبعد = صياغة مشوشة تُراجع */
  if (levels.length > 1) {
    const idxs = levels.map((l) => LEVEL_ORDER.indexOf(l));
    const span = Math.max(...idxs) - Math.min(...idxs);
    if (span <= 2) {
      const higher = levels[idxs.indexOf(Math.max(...idxs))]!;
      return {
        level: higher,
        confidence: "medium",
        levels,
        signals: [...signals, `صياغة مركبة (${levels.join(" + ")}) → أُخذ المستوى الأعلى ${higher}`],
      };
    }
    return {
      level: null,
      confidence: "low",
      levels,
      signals: [...signals, `أفعال تنتمي لمستويات متباعدة: ${levels.join("، ")} — الصياغة تحتاج فصلًا أو مراجعة`],
    };
  }

  if (isClassification) {
    /* «صنّف» لا تعني تحليلًا في جدول تصنيف: الفئات من الدرس والمهمة ترتيب
       معلومات، لا كشف علاقة خفية. الوسم understand هو الصواب هنا. */
    return {
      level: "understand",
      confidence: "medium",
      levels: ["understand"],
      signals: [...signals, "جدول تصنيف → المستوى المعتمد: فهم (دنيا)"],
    };
  }

  if (levels.length === 1) {
    /* صيغة استرجاع مع فعل مستوٍ عليا = تعارض صريح */
    const level = levels[0]!;
    const highFound = found.some((f) => f.level === level && f.confidence === "high");
    const isRecallFormat = questionType !== undefined && RECALL_TYPES.has(questionType);
    if (isRecallFormat && (level === "analyze" || level === "synthesize" || level === "evaluate")) {
      return {
        level,
        confidence: "low",
        levels,
        signals: [...signals, `فعل مستوًًى عليا في صيغة استرجاع (${questionType}) — تعارض بين الصياغة والنوع`],
      };
    }
    if (ambiguous.length > 0 && !highFound) {
      return { level, confidence: "low", levels, signals: [...signals, ...ambiguous] };
    }
    return { level, confidence: highFound ? "high" : "medium", levels, signals };
  }

  /* لا فعل صريح */
  if (ambiguous.length > 0) {
    return { level: null, confidence: "low", levels: [], signals: [...signals, ...ambiguous] };
  }
  return { level: null, confidence: "low", levels: [], signals: [...signals, "لا فعل إجرائي واضح في الصياغة"] };
}

/* ═══════════ المقارنة مع وسم النموذج ═══════════ */

function levelDistance(a: BloomLevel, b: BloomLevel): number {
  return Math.abs(LEVEL_ORDER.indexOf(a) - LEVEL_ORDER.indexOf(b));
}

/**
 * مقارنة وسم النموذج بالاستدلال المستقل.
 * لا تدّعي يقينًا مطلقًا — التطابق استدلالي، والتجاور غير محسوم،
 * والتباعد الكبير مؤشر خطأ حقيقي يستحق مراجعة الأستاذ.
 */
export function compareBloom(aiLevel: string, text: string, questionType?: string): BloomComparison {
  const heuristic = analyzeBloomText(text, questionType);
  const ai = (LEVEL_ORDER as string[]).includes(aiLevel) ? (aiLevel as BloomLevel) : null;

  if (!ai) {
    return {
      verdict: "uncertain",
      heuristic,
      note: `وسم النموذج «${aiLevel}» ليس مستوى بلوم معروفًا — راجع السؤال.`,
    };
  }
  if (heuristic.level === null || heuristic.confidence === "low") {
    return {
      verdict: "uncertain",
      heuristic,
      note: `لم يمكن التحقق من مستوى بلوم بثقة كافية (${heuristic.signals[heuristic.signals.length - 1] ?? "بلا مؤشر واضح"}) — راجع التصنيف يدويًا.`,
    };
  }
  if (heuristic.level === ai) {
    return {
      verdict: "match",
      heuristic,
      note: `تطابق استدلالي (heuristic): الصياغة توحي بـ${heuristic.level} ووافق وسم النموذج — التحقق استدلالي لا إثبات مطلق.`,
    };
  }
  const distance = levelDistance(heuristic.level, ai);
  if (distance === 1) {
    return {
      verdict: "uncertain",
      heuristic,
      note: `مستويان متجاوران قابلان للنقاش: النموذج وسم ${ai} والصياغة توحي بـ${heuristic.level} — راجع التصنيف.`,
    };
  }
  return {
    verdict: "mismatch",
    heuristic,
    note: `تعارض واضح: النموذج وسم ${ai} بينما الصياغة (${heuristic.signals.map((s) => s.replace(/^رُصد «|».*$/g, "")).join("، ")}) توحي بـ${heuristic.level} — راجع السؤال أو وسمه.`,
  };
}
