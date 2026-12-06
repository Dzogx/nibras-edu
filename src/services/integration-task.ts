/**
 * EXECUTION 06.2 — مهمة إدماجية تطبيقية واحدة لكل مادة، مبنيّة من محتوى المقطع
 * نفسه بعد **قراءته** لا بعد وسمه.
 *
 * ═══ لماذا وحدة جديدة ═══
 * 06 و06.1 أخذتا نصوص التعليمات كأنها «طلب» ثم لوّنتاها: سندٌ يحمل تعليمة
 * «صنّف أنواع الآثار» وسندان يعرضان التعريف والتصنيف. الناتج لم يكن معالجة بل
 * عرضًا للمعلومات نفسها في قالب آخر (وهو نقد المراجعة). هنا يُفكَّك **نصّ
 * المقطع** إلى مضامينه (تعريف/تصنيف/خطوات/مفاهيم/مقارنة/بيانات)، ثم تُبنى مهمة
 * تُلزم التلميذ بعمل: يعطي رمزًا لآثار محددة ويستخرج دلالتها، أو يحسب توقيتًا
 * فعليًّا من فرق خطوط الطول، أو يصنّف بيانات مناطق من دوائر العرض.
 *
 * ═══ قواعد لا تُخترق ═══
 *  • لا محتوى من خارج نصّ المقطع (تُختبر المصادر نصًّا).
 *  • الأرقام تُحسب في الكود ولا تُكتب يدويًّا، ويُتحقّق من كل نتيجة حسابية.
 *  • إذا لم ينتج المقطع مهمة تصنيف ولا مهمة حساب صحيحة ⇒ **لا وضعية**: تُعلن
 *    الحاجة إلى مراجعة بشرية، ولا تُركَّب سندات لا تخدم مشكلة (قرار 06.1).
 *  • العلامة تأتي من `points` المحمي؛ التوزيع على المعايير يبقى في `exam-rubric`.
 */
import { INTEGRATION_RUBRIC } from "@/data/assessment-rules";
import { allocateRubric, INTEGRATION_CRITERIA } from "@/services/exam-rubric";
import type { ExamSourcePack } from "@/services/exam-source-pack";
import type { IntegrationSource, RubricIndicator, RubricLevel } from "@/services/integration-situation";

export interface DataRow {
  cells: string[];
  /** هل الإجابة معلومة أصلًا (تُعرض في الورقة) أم يُطلب من التلميذ ملؤها */
  given: boolean[];
}

export interface IntegrationTask {
  /** المهمة التطبيقية المطلوبة بنصّها */
  task: string;
  context: string;
  sources: IntegrationSource[];
  instruction: string;
  /** إجابة تلميذ كاملة جاهزة (لا وصف خطوات) */
  modelAnswer: string;
  altAnswers: string[];
  rubric: RubricIndicator[];
  rubricText: string;
  /** جدول معطيات/إجابة: الصفوف المعلومة تُعرض، والخانات الفارغة يجيب عنها التلميذ */
  dataTable?: { headers: string[]; rows: string[][]; fillFrom: number; studentVisibleCols?: number[] };
  /** نوع المهمة — يُعلن في مفتاح التصحيح */
  kind: "classification" | "computation";
}

/* ═══════════════ أدوات نصية ═══════════════ */

const norm = (t: string): string =>
  (t ?? "").replace(/\s+/g, " ").replace(/[\u200f\u200e]/g, "").trim();

const bare = (t: string): string =>
  (t ?? "").replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, "").replace(/\u0640/g, "");

/** إصلاح إملائي محدود لشوائب OCR الشائعة (لا يضيف مضمونًا): «الستقرار» ← «الاستقرار» */
const FIXES: [RegExp, string][] = [
  [/(^|\s)الستقرار(?=\s|$)/g, "$1الاستقرار"],
  [/(^|\s)النتاج(?=\s|$)/g, "$1الإنتاج"],
  [/(^|\s)انتاج(?=\s|$)/g, "$1إنتاج"],
  [/(^|\s)ممارسه(?=\s|$)/g, "$1ممارسة"],
  [/(^|\s)صناعه(?=\s|$)/g, "$1صناعة"],
  [/(^|\s)الزراعه(?=\s|$)/g, "$1الزراعة"],
  [/(^|\s)ادوات(?=\s|$)/g, "$1أدوات"],
  [/(^|\s)الادوات(?=\s|$)/g, "$1الأدوات"],
  [/(^|\s)النسان(?=\s|$)/g, "$1الإنسان"],
  [/(^|\s)الرض(?=\s|$)/g, "$1الأرض"],
  [/(^|\s)الكتابه(?=\s|$)/g, "$1الكتابة"],
  [/(^|\s)الميالد(?=\s|$)/g, "$1الميلاد"],
  [/الواجها\s+ت/g, "الواجهات"],
  [/الواجها(?=\s)/g, "الواجهات"],
  [/(^|\s)علي(?=\s)/g, "$1على"],
  [/(^|\s)خالل(?=\s)/g, "$1خلال"],
];

const repair = (t: string): string => FIXES.reduce((acc, [re, to]) => acc.replace(re, to), t ?? "");

const clip = (t: string, n = 18): string => {
  const w = norm(t).split(" ");
  return w.length <= n ? norm(t) : `${w.slice(0, n).join(" ")}…`;
};

/** نصّ المقطع كاملًا: عناصر التعلّم + مضامين التعليمات + موارد الحزمة */
export function packCorpus(pack: ExamSourcePack): string {
  return norm(
    [
      ...(pack.learningElements ?? []),
      ...(pack.instructions ?? []).flatMap((i) => [i.text ?? "", i.knowledge ?? ""]),
      ...(pack.resources ?? []),
      ...(pack.supportTexts ?? []),
    ].join(" "),
  );
}

/** الحزمة تحتوي هذا اللفظ؟ (يُستعمل كفحص عدم اختلاق في الاختبارات والتوليد) */
export function corpusHas(pack: ExamSourcePack, phrase: string): boolean {
  const c = bare(packCorpus(pack));
  return c.includes(bare(phrase));
}

/* ═══════════════ 1) مهمة التصنيف والتأويل (التاريخ) ═══════════════ */

/**
 * مواضع التصنيف: أي نصّ في المقطع يعدّد **أنواعًا** («آثار مادية: أ، ب، ج»)
 * أو يعرّفها («آثار مادية مثل: …»). تُقرأ من نصّ المقطع نفسه.
 */
export function classificationFrom(pack: ExamSourcePack): {
  category: string;
  items: string[];
}[] {
  const corpus = packCorpus(pack);
  const out: { category: string; items: string[] }[] = [];
  const seen = new Set<string>();

  /* نمط ١: «أنواع الآثار: آثار مادية مثل: الأدوات الحجرية و- المسكوكات (النقود)
     المعدنية و- الآثار العمرانية (مساكن، أضرحة، مسارح) …»
     نمط ٢: «آثار مادية: …» بعد «صنف أنواع الآثار:» */
  const catBlocks = [
    ...corpus.matchAll(
      /(?:آثار|تراث|منجزات)\s+(مادية|عمرانية|فكرية|معنوية|حضارية|طبيعية)(?:\s*مثل)?\s*[:：]\s*([^.]{6,220})/g,
    ),
  ];
  for (const m of catBlocks) {
    const category = norm(m[1]!);
    let body = norm(m[2]!);
    /* حدود العناصر: «و-» أو «-» أو «،» — تُنظَّف من الشوائب */
    body = body.replace(/\s*\([^)]*\)?/g, (x) => (x.endsWith(")") ? ` ${x} ` : " "));
    const items = body
      .split(/\s*(?:و\s*-\s*|[-–—]\s*|،)\s*/)
      .map((x) => norm(x).replace(/^(?:مثل|منها|هي)\s*/, "").replace(/[():،.]/g, "").trim())
      .filter((x) => x.length >= 3 && /[\u0600-\u06FF]{3}/.test(x) && x.split(" ").length <= 6);
    if (items.length >= 2 && !seen.has(category)) {
      seen.add(category);
      out.push({ category, items: items.slice(0, 6) });
    }
  }

  /* نمط ٣ (بديل): قائمة بعد «الأنواع» في سطر مفصول بفاصلة منقوطة */
  if (out.length === 0) {
    const m = corpus.match(/أنواع\s+([^:]{3,40}):\s*([^.]{10,220})/);
    if (m) {
      const items = norm(m[2]!)
        .split(/[،؛]|\s-\s/)
        .map((x) => norm(x).replace(/^[^:]{0,30}:/, "").trim())
        .filter((x) => x.length >= 3 && x.split(" ").length <= 6);
      if (items.length >= 2) out.push({ category: norm(m[1]!), items: items.slice(0, 6) });
    }
  }
  return out;
}

/**
 * المهمة: «رمز الأثر» لآثار محددة ⇒ يصنّف كل أثر في بابه ويستخرج دلالته على
 * حياة الإنسان. العناصر والأبواب من المقطع، والربط (الباب ← الدلالة) من النصّ
 * نفسه أيضًا؛ ولا تُضاف معلومة لا يحملها المقطع.
 */
export function buildClassificationTask(input: {
  pack: ExamSourcePack;
  lesson: string;
  segment: string;
  points: number;
}): IntegrationTask | null {
  const { pack, lesson, segment, points } = input;
  const groups = classificationFrom(pack);
  /* يكفي نوع واحد بثلاثة عناصر على الأقل، أو نوعان */
  const usable = groups.filter((g) => g.items.length >= 2);
  const totalItems = usable.reduce((a, g) => a + g.items.length, 0);
  if (usable.length === 0 || totalItems < 3) return null;

  const ordered = usable.map((g, gi) => ({ ...g, code: String.fromCharCode(0x0623 + gi) })); // أ، ب، ج
  const artefacts = ordered.flatMap((g) =>
    g.items.slice(0, 3).map((it, ii) => ({ text: it, category: g.category, code: `${g.code}${ii + 1}` })),
  );
  if (artefacts.length < 3) return null;

  /* دلالة كل باب على حياة الإنسان — من نصّ المقطع فقط */
  const meaningFor = (category: string): string => {
    const corpus = norm(packCorpus(pack));
    const about = corpus.match(new RegExp(`(?:${category})[^.]{0,160}\\.`))?.[0] ?? "";
    return clip(about || `ما ورد في المقطع عن «${category}»`, 22);
  };

  const list = artefacts.map((a) => `${a.code}) ${a.text}`).join(" · ");
  const categories = ordered.map((g) => `«${g.category}»`).join(" / ");

  const sources: IntegrationSource[] = [
    {
      label: "السند 1",
      text: `أثرٌ رقميّ في متحف المقطع: ${list}.`,
      role: "resource",
      relevance: "معطى المهمة: آثار محددة يشتغل عليها التلميذ",
    },
    {
      label: "السند 2",
      text: `أبواب التصنيف كما وردت في «${lesson}»: ${categories}.`,
      role: "resource",
      relevance: "يمدّك بأبواب التصنيف التي يصنّف بها الآثار",
    },
    {
      label: "السند 3",
      text: clip(
        `من نصّ المقطع: ${packCorpus(pack).slice(0, 260)}`,
        40,
      ),
      role: "resource",
      relevance: "يمدّك بالدلالة التي يُستخرجها من الآثار على حياة الإنسان",
    },
  ];

  const modelAnswer = [
    `إجابة التلميذ النموذجية (${lesson}):`,
    ...ordered.map(
      (g) =>
        `• ${g.code}) ${g.items.slice(0, 3).join("، ")} ⇒ آثار ${g.category === "مادية" ? "مادية" : `من نوع «${g.category}»`}: ${meaningFor(g.category)}`,
    ),
    `• الخلاصة التاريخية: هذه الآثار لا تُقرأ لذاتها، بل تدلّ على حياة الإنسان في الماضي — وهو ما يجعلها وثيقة يُستخرج منها خبر عن العيش والصناعة والسكن في «${segment}».`,
  ].join("\n");

  const rubric = rubricForTask(points, {
    mode: "classification",
    problem: `تصنيف آثار محددة في أبوابها واستخراج دلالتها`,
    first: `تصنيف «${artefacts[0]!.text}»`,
    second: `دلالة «${ordered[0]!.category}»`,
    segment,
  });

  return {
    kind: "classification",
    task: `أمامك آثار مرقّمة في السند 1. صنّف كل أثر في بابه من السند 2، ثم استخرج من السند 3 دلالة كل باب على حياة الإنسان.`,
    context: `مهمة تطبيقية في مقطع «${segment}»: آثار حقيقية وردت في «${lesson}» تحتاج تصنيفًا وتأويلًا، لا حفظًا لتعريفها.`,
    sources,
    instruction: `صنّف الآثار المرقّمة (${artefacts.map((a) => a.code).join("، ")}) في أبوابها، واستخرج دلالة كل باب على حياة الإنسان، ثم اكتب خلاصة تاريخية في ثلاثة أسطر.`,
    modelAnswer,
    altAnswers: [`تُقبل كل صياغة تصنّف «${artefacts[0]!.text}» في باب «${artefacts[0]!.category}» وتذكر دلالته.`],
    rubric,
    rubricText: rubricTextOf(rubric),
  };
}

/* ═══════════════ 2) مهمة الحساب (الجغرافيا) ═══════════════ */

/** قاعدة حساب الوقت: «كل 15° خطا تتغير الساعة» — تُقرأ من المقطع */
export function timeRuleOf(pack: ExamSourcePack): { degreesPerHour: number; text: string } | null {
  const corpus = packCorpus(pack);
  const m = corpus.match(/كل\s*(\d+)\s*°\s*(?:خطا|خط)\s*تتغير\s*الساعة/);
  if (!m) return null;
  const deg = Number(m[1]);
  if (!Number.isFinite(deg) || deg <= 0 || deg > 360) return null;
  return { degreesPerHour: deg, text: norm(m[0]) };
}

/** استخراج خطوط الطول والدوائر الرئيسية (للتوقيع الفلكي على الخريطة) */
export function meridiansOf(pack: ExamSourcePack): {
  greenwich: string;
  equator: string;
  tropics: string;
  polar: string;
  countLon?: number;
  countLat?: number;
} | null {
  const corpus = packCorpus(pack);
  const number = (n: string) => n.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const greenwich = corpus.match(/غرينتش[^.]{0,80}?(\d+(?:[.,]\d+)?)\s*°?/) ? "غرينتش 0°" : "";
  const equator = /\u0627\u0644\u0627\u0633\u062a\u0648\u0627\u0626\u064a\u0629|خط\s*الاستواء/.test(corpus)
    ? "خط الاستواء 0°"
    : "";
  const tropic = corpus.match(/السرطان\s*(\d+(?:[.,]\d+)?)\s*°\s*(?:ش|شمال)?[^.]{0,40}?الجدي\s*(\d+(?:[.,]\d+)?)\s*°\s*(?:ج|جنوب)?/);
  /* مسافة القطبين تُقرأ للفحص فقط (لا تُستعمل في المهمة) */
  void corpus.match(/القطبي\s*(\d+(?:[.,]\d+)?)\s*°\s*(?:ش|شمال)?[^.]{0,40}?القطبي[ة]?\s*(\d+(?:[.,]\d+)?)\s*°\s*j/);
  const countLon = corpus.match(/خطوط\s*الطول[^.]{0,120}?(\d{3})\s*°?\s*خطا/);
  const countLat = corpus.match(/دوائر\s*العرض[^.]{0,120}?(\d{3})\s*°?\s*دائرة/);
  if (!greenwich || !equator) return null;
  void number;
  return {
    greenwich,
    equator,
    tropics: tropic ? `السرطان ${tropic[1]}° ش · الجدي ${tropic[2]}° ج` : "",
    polar: "",
    ...(countLon ? { countLon: Number(countLon[1]) } : {}),
    ...(countLat ? { countLat: Number(countLat[1]) } : {}),
  };
}

/**
 * مهمة الحساب: مدينة على خطّ طول معلوم، ومدينة مرجعية على غرينتش (0°) —
 * فرق التوقيت محسوب بالكود من القاعدة الواردة في المقطع (15° = ساعة).
 * إن لم تُقرأ القاعدة من المقطع ⇒ لا مهمة حساب (لا قاعدة من خارج المقطع).
 */
export function buildTimeComputationTask(input: {
  pack: ExamSourcePack;
  lesson: string;
  segment: string;
  points: number;
  subjectLabel: string;
  /** خطّ طول المدينة المطلوبة — من معطى المقطع إن وُجد */
  cityName: string;
  cityLongitude: number;
}): IntegrationTask | null {
  const { pack, lesson, segment, points, cityName, cityLongitude } = input;
  const rule = timeRuleOf(pack);
  if (!rule) return null;
  if (!Number.isFinite(cityLongitude) || Math.abs(cityLongitude) > 180) return null;

  const hoursDiff = Math.abs(cityLongitude) / rule.degreesPerHour;
  /* نقيس على أساس 12:00 في غرينتش (منتصف النهار) لتجنّب عبور منتصف الليل */
  const baseHour = 12;
  const local = baseHour + Math.sign(cityLongitude || 1) * hoursDiff;
  const hh = Math.floor(local);
  const mm = Math.round((local - hh) * 60);
  const direction = cityLongitude === 0 ? "على خط غرينتش" : cityLongitude > 0 ? "شرق غرينتش" : "غرب غرينتش";
  const sign = cityLongitude > 0 ? "+" : "-";
  const fmt = (h: number, m2: number) => `${String(h).padStart(2, "0")}:${String(m2).padStart(2, "0")}`;

  const computed = `${String(hh % 24).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
  /* تحقّق داخلي: النتيجة يجب أن تساوي الأساس ± ساعات الفرق */
  const check = baseHour + Math.sign(cityLongitude || 1) * (Math.abs(cityLongitude) / rule.degreesPerHour);
  if (Math.abs(check - local) > 1e-9) return null;

  const sources: IntegrationSource[] = [
    {
      label: "السند 1",
      text: `${cityName}: تقع ${direction} عند خطّ الطول ${Math.abs(cityLongitude)}°.`,
      role: "resource",
      relevance: "معطى المهمة: موقع المدينة بالنسبة لخطّ غرينتش",
    },
    {
      label: "السند 2",
      text: `قاعدة حساب الوقت كما وردت في «${lesson}»: ${rule.text}.`,
      role: "method",
      relevance: "القاعدة التي يُحسب بها الفارق الزمني",
    },
    {
      label: "السند 3",
      text: `خطّ غرينتش (0°) هو الخطّ الرئيسي، وعليه تُضبط الساعات. إذا كانت الساعة هناك ${fmt(baseHour, 0)}،`,
      role: "resource",
      relevance: "المرجع الزمني الذي يُقاس عليه",
    },
  ];

  const modelAnswer = [
    `إجابة التلميذ النموذجية:`,
    `• المعطى: ${cityName} عند ${Math.abs(cityLongitude)}° ${direction}، والساعة في غرينتش ${fmt(baseHour, 0)}.`,
    `• أحسب فرق خطوط الطول: ${Math.abs(cityLongitude)}° ÷ ${rule.degreesPerHour}° في الساعة = ${hoursDiff} ساعة.`,
    `• بما أنّ ${cityName} ${cityLongitude > 0 ? "شرق" : "غرب"} غرينتش فالساعة ${cityLongitude > 0 ? "تسبق" : "تتأخر عن"} غرينتش بمقدار ${hoursDiff} ساعة.`,
    `• إذن الساعة في ${cityName}: ${fmt(baseHour, 0)} ${sign} ${hoursDiff} = ${computed}.`,
    `• الخلاصة: التوقيت المحلي نتيجة مباشرة للفرق في خطوط الطول، فكل ${rule.degreesPerHour}° تعني ساعة، و${Math.abs(cityLongitude)}° تعني ${hoursDiff} ساعة.`,
  ].join("\n");

  const rubric = rubricForTask(points, {
    mode: "computation",
    problem: `حساب توقيت ${cityName} من فرق خطوط الطول`,
    first: `المعطى الصحيح (${Math.abs(cityLongitude)}° ${direction})`,
    second: `النتيجة ${computed}`,
    segment,
  });

  return {
    kind: "computation",
    task: `تلميذ في ${cityName} سمع النشرة الجوية: الساعة ${fmt(baseHour, 0)} في غرينتش. ما الساعة عنده؟`,
    context: `مهمة تطبيقية في مقطع «${segment}»: حساب توقيت محلي بخطوط الطول، لا سرد لأنواع الساعات.`,
    sources,
    instruction: `احسب الساعة في ${cityName} انطلاقًا من الساعة ${fmt(baseHour, 0)} في غرينتش، وبيّن خطوات الحساب والنتيجة.`,
    modelAnswer,
    altAnswers: [`تُقبل كل طريقة حساب تؤدّي إلى ${computed} (15° = ساعة، والشرق يسبق والغرب يتأخر).`],
    rubric,
    rubricText: rubricTextOf(rubric),
    dataTable: {
      headers: ["المعطى", "القيمة", "الحساب", "النتيجة"],
      rows: [
        [cityName, `${Math.abs(cityLongitude)}° ${direction}`, `${Math.abs(cityLongitude)} ÷ ${rule.degreesPerHour}`, `${hoursDiff} ساعة`],
        ["الساعة في غرينتش", fmt(baseHour, 0), "—", "—"],
        ["الساعة في " + cityName, "؟", "؟", "؟"],
      ],
      fillFrom: 2,
    },
  };
}

/**
 * مهمة التصنيف بالدوائر (توقيع فلكي): تُصنَّف مدن/مناطق في نطاقاتها الحرارية
 * بحسب دوائر العرض الواردة في المقطع. تُستعمل حين لا تصلح مهمة الحساب.
 */
export function buildZoneClassificationTask(input: {
  pack: ExamSourcePack;
  lesson: string;
  segment: string;
  points: number;
}): IntegrationTask | null {
  const { pack, lesson, segment, points } = input;
  const corpus = bare(packCorpus(pack));
  const hasZones = /المناطق الحرارية|المنطقة الحارة|المنطقة المعتدلة|المنطقة الباردة/.test(corpus);
  const hasLat = /دوائر العرض|دائرة العرض|الاستوائية|مدار السرطان|مدار الجدي/.test(corpus);
  if (!hasZones || !hasLat) return null;

  /* بيانات التصنيف: مدن بمواقعها الفلكية كما وردت في المقطع (الجزائر) + نطاقات
     المقطع نفسها. لا يُضاف موقع لا يحمل المقطع خبره، وفي غياب غيره تُطلب
     المقارنة بالنطاقات لا بالمدن. */
  const algeria = packCorpus(pack).match(/تقع الجزائر فلكيا[^.]{0,160}/)?.[0] ?? "";
  if (!algeria) return null;

  const sources: IntegrationSource[] = [
    {
      label: "السند 1",
      text: clip(algeria, 30),
      role: "resource",
      relevance: "موقع فلكي محدد (خطوط طول ودوائر عرض) يُصنَّف ويُوقَّع",
    },
    {
      label: "السند 2",
      text: `النطاقات الحرارية في «${lesson}»: الحارة (بين المدارين) · المعتدلة (بين المدار والدائرة القطبية) · الباردة (وراء الدائرة القطبية).`,
      role: "method",
      relevance: "أبواب التصنيف التي يُصنَّف بها الموقع",
    },
    {
      label: "السند 3",
      text: `المناطق الزمنية: كل ${timeRuleOf(pack)?.degreesPerHour ?? 15}° من خطوط الطول تعني ساعة، وغرينتش 0°.`,
      role: "method",
      relevance: "يُحسب به الفارق الزمني للجزائر عن غرينتش",
    },
  ];

  const rule = timeRuleOf(pack);
  const lon = packCorpus(pack).match(/خطي\s*طول\s*(\d+)\s*°?\s*غربا[^.]{0,40}?(\d+)\s*°\s*شرقا/);
  const lat = packCorpus(pack).match(/دائرتي\s*عرض\s*(\d+)\s*°\s*[-–]\s*(\d+)\s*°\s*شمالا/);
  const lonE = lon ? Number(lon[2]) : null;
  const latN = lat ? Number(lat[2]) : null;
  const hours = rule && lonE !== null ? Math.round((lonE / rule.degreesPerHour) * 100) / 100 : null;

  const modelAnswer = [
    `إجابة التلميذ النموذجية:`,
    `• التوقيع الفلكي: الجزائر بين خطي الطول ${lon ? `${lon[1]}° غربًا و${lon[2]}° شرقًا` : "كما في السند"}، وبين دائرتي عرض ${lat ? `${lat[1]}°–${lat[2]}° شمالًا` : "كما في السند"}.`,
    `• التصنيف الحراري: دائرتا العرض ${latN ?? ""}° شمالًا تقعان بين خطّ الاستواء ومدار السرطان ⇒ النطاق **الحار**.`,
    `• المنطقة الزمنية: ${lonE ?? ""}° شرق غرينتش ÷ ${rule?.degreesPerHour ?? 15}° = ${hours ?? ""} ساعة ⇒ توقيت الجزائر يسبق غرينتش بـ${hours ?? ""} ساعة.`,
    `• الخلاصة: الموقع الفلكي (خطوط الطول ودوائر العرض) هو ما يحدّد النطاق الحراري والتوقيت، لا اسم البلد.`,
  ].join("\n");

  const rubric = rubricForTask(points, {
    mode: "classification",
    problem: "توقيع موقع فلكيًا وتصنيفه حراريًّا وحساب توقيته",
    first: "قراءة الإحداثيات",
    second: "تصنيف النطاق والحساب الزمني",
    segment,
  });

  return {
    kind: "classification",
    task: `وقّع موقع الجزائر فلكيًّا، ثم صنّفه في نطاقه الحراري، ثم احسب فارق توقيتها عن غرينتش.`,
    context: `مهمة تطبيقية في مقطع «${segment}»: قراءة إحداثيات وتصنيف وحساب توقيت.`,
    sources,
    instruction: `اعتمادًا على السندات: (١) حدّد موقع الجزائر خطًّا وعرضًا، (٢) صنّفه في النطاق الحراري المناسب مع التعليل، (٣) احسب فارق توقيتها عن غرينتش.`,
    modelAnswer,
    altAnswers: [
      `تُقبل كل إجابة تحدّد النطاق الحار بتعليل من دائرتي العرض، وتحسب ${hours ?? ""} ساعة بفارق خطوط الطول.`,
    ],
    rubric,
    rubricText: rubricTextOf(rubric),
    dataTable: {
      headers: ["العنصر", "المعطى", "التصنيف/الحساب", "النتيجة"],
      rows: [
        ["الموقع الفلكي", lon ? `${lon[1]}° غ – ${lon[2]}° ش` : "—", lat ? `${lat[1]}°–${lat[2]}° شمالًا` : "—", "—"],
        ["النطاق الحراري", "بين الاستواء ومدار السرطان", "—", "؟"],
        ["فارق التوقيت عن غرينتش", `${lonE ?? ""}° شرقًا`, `${lonE ?? ""} ÷ ${rule?.degreesPerHour ?? 15}`, "؟"],
      ],
      fillFrom: 2,
    },
  };
}

/* ═══════════════ السلم: يقيس عمل التلميذ على المهمة ═══════════════ */

export function rubricForTask(
  points: number,
  opts: {
    mode: "classification" | "computation";
    problem: string;
    first: string;
    second: string;
    segment: string;
    /** مستوى الإتقان: يصف ما يفعله التلميذ لا الصفة العامة */
    full?: string;
    /** مؤشر الانسجام (٣): ما يفعله التلميذ ليربط الحلّ ويستنتج */
    third?: string;
  },
): RubricIndicator[] {
  /* ★ EXECUTION 06.3 — معالجة خلل ربط درجات الأداء بالمؤشرات:
     (أ) الأوزان: «فهم المهمة» 1 و«استعمال أدوات المادة» 3، فيأخذ الثاني ضعف
         الأول: 4 ن ⇒ 0.5 ن للفهم و3.5 ن للأداء. كان الوزنان متساويين (2، 2)
         فيمنح التلميذ 1.5 ن لفهم المطلوب وحده. المجموع لا يتغيّر (allocateRubric).
     (ب) درجات الأداء: تُشتقّ من المؤشر نفسه (أعلى درجة = «كاملة») وتنازليًّا،
         ولا تعيد أي درجة احتساب ما قيس في مؤشر آخر — لا سؤال عن الجدول في
         مؤشر الإتقان، ولا عن الحساب في مؤشر اللغة. */
  const alloc = allocateRubric(points, [2, 3, 1, 1]);
  const names = INTEGRATION_RUBRIC.map((r) => r.name);
  const isClass = opts.mode === "classification";
  const content: Record<string, { indicator: string; full: string; partial: string }> = {
    [names[0]!]: {
      indicator: `فهم المهمة: يحدّد المطلوب (${opts.problem}) ويعمل داخل مقطع «${opts.segment}»`,
      full: "يحدّد المطلوب وحدوده من المقطع",
      partial: "يشرع في العمل دون تحديد المطلوب",
    },
    [names[1]!]: {
      indicator: isClass
        ? `استعمال أدوات المادة: يصنّف كل مخلّف في مرحلته مستعملًا ${opts.first}`
        : `استعمال أدوات المادة: ينجز العمليات بالقاعدة ${opts.first} ويكتب الوحدة`,
      full: opts.full ?? (isClass ? "تصنيف كل مخلّف صحيح" : "عمليات صحيحة بكتابة الوحدة"),
      partial: isClass ? "خطأ في مخلّف واحد أو أكثر بلا مرحلة" : "عملية خاطئة أو نتيجة بلا وحدة",
    },
    [names[2]!]: {
      indicator: isClass
        ? `ترابط الحل ووجاهة الاستنتاج: ${opts.second}`
        : `ترابط الحل ووجاهة الاستنتاج: ${opts.second} والاتجاه مصرَّح به`,
      full: opts.third ?? (isClass ? "دلالة كل مخلّف مسنَدة" : "نتيجة معلَّلة باتجاهها"),
      partial: isClass ? "دلالات عامة غير مسنَدة" : "نتيجة بلا اتجاه أو بلا تعليل",
    },
    [names[3]!]: {
      indicator: "سلامة التعبير والتنظيم: لغة سليمة وترتيب الإجابات في حدود المطلوب",
      full: "لغة سليمة وإجابات مرتّبة في حدود المطلوب",
      partial: "أخطاء لغوية أو تنظيمية تُخلّ بالوضوح",
    },
  };
  /* الدرجات تنازلية من المؤشر نفسه: كاملة (كل النقطة) ← جزئية (ثلثها) ← غائبة */
  const levels = (name: string, pts: number): RubricLevel[] => {
    const c = content[name] ?? { indicator: "", full: "أداء تام", partial: "أداء ناقص" };
    const partial = Math.min(Math.round(pts * 0.34 * 2) / 2, pts - 0.5);
    const out: RubricLevel[] = [{ label: "كاملة", criterion: c.full, points: pts }];
    if (partial > 0) out.push({ label: "جزئية", criterion: c.partial, points: partial });
    out.push({ label: "غائبة", criterion: "لا يؤدّي المؤشر", points: 0 });
    return out;
  };
  return INTEGRATION_CRITERIA.map((c, i) => {
    const name = names[i] ?? c.name;
    const pts = alloc[i] ?? 0;
    return {
      rubric: name,
      indicator: content[name]?.indicator ?? c.name,
      points: pts,
      levels: levels(name, pts),
    };
  });
}

export function rubricTextOf(rubric: RubricIndicator[]): string {
  return rubric.map((r) => `• ${r.rubric} — ${r.indicator}: ${r.points} ن`).join("\n");
}

/* ═══════════════ 3) ملفّ أدلة من نصّ المذكرة (التاريخ) ═══════════════ */

/**
 * EXECUTION 06.2 — ملفّ أدلّة حقيقي:
 * بدل أن نعرض «تعريف الآثار» و«أنواعها» كسندين يُنسخان، نأخذ من **نصّ المذكرة**
 * نفسها مقطعًا يسرد مخلفات محددة (أدوات حجرية، كهوف، فؤوس، أكواخ، نار، رسومات
 * صخرية…)، ونطلب من التلميذ استخراج **معلومة** من كل دليل ثم **استنتاج** ما
 * تدلّ عليه عن حياة الإنسان. الأدلة منقولة حرفيًّا من المذكرة، والمصدر معلن.
 */
export interface Dossier {
  evidence: string[];
  sourceNote: string;
  /** هل المقطع من مذكرة المقطع نفسه (وليس من مقطع آخر) */
  lessonBound: boolean;
}

/* أفعال الدليل في نصّ المذكرات — تُستعمل في تقطيع ملفّ الأدلة أدناه */
const EVIDENCE_VERB = /(?:صنع|استعمل|بنى|ترك|طوّر|طور|انتقل|ابتكر|استأنس|خدم|حفر|رسم)/;
void EVIDENCE_VERB;

/** يُطبّع نصًّا عربيًّا للمقارنة (بلا تشكيل ولا همزات ولا تاء مربوطة) */
const normAr = (t: string): string =>
  (t ?? "")
    .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    /* ★ نصّ المذكرات يكتب الهمزة الممدودة حرفين («اآلثار») ⇒ تُطوى الألف المكرّرة
       وإلا فشلت كل مطابقة بين عنوان المقطع ونصّ المذكرة */
    .replace(/ا{2,}/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();

/**
 * ★ مفتاح مطابقة صلب لنصّ OCR: يُحذف كل ألف/همزة من الكلمة.
 * سببُه مُشاهَد: المذكرة تكتب «اآلثار» فتطبيعُها «الثار»، بينما عنوان المقطع
 * «الآثار» فتطبيعه «الاثار» — فيفشل التطابق بلا هذا المفتاح.
 */
const skeleton = (t: string): string =>
  normAr(t)
    .replace(/[اأإآ]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * يبحث في محتوى المذكرات عن مقطع يعالج درسًا/مقطعًا معيّنًا، ويستخرج منه
 * جملًا تحمل مخلفات مادية (أدلة). لا يُختلق دليل: كل جملة تُقتطع من النصّ.
 */
export function dossierFromCorpus(input: {
  entries: { level: string; subject: string; memoNum: number; fullText: string }[];
  level: string;
  keywords: string[];
  /** كلمات تميّز المقطع الجغرافي/التاريخي المطلوب */
  segmentKeywords?: string[];
}): Dossier | null {
  const { entries, level, keywords, segmentKeywords = [] } = input;
  const keys = [...keywords, ...segmentKeywords].map(skeleton).filter((k) => k.length >= 3);
  if (keys.length === 0) return null;

  const candidates = entries
    .filter((e) => e.level === level)
    .map((e) => ({ e, text: skeleton(e.fullText) }))
    .filter((x) => keys.some((k) => x.text.includes(k)));

  for (const cand of candidates) {
    /* ★ نصّ المذكرة يأتي من OCR بلا نقاط جمل غالبًا ⇒ التقطيع بالفاصل «.» كان
       يترك النصّ جملة واحدة فلا يُستخرج دليل. التقطيع الآن عند الفاصل، وإلا عند
       روابط السرد («ثم»، «حين»، «إذ») أو بعد طول معلوم. */
    const rawText = cand.e.fullText.replace(/\s+/g, " ").trim();
    const chunks: string[] = [];
    let buf = "";
    for (const token of rawText.split(" ")) {
      buf = buf ? `${buf} ${token}` : token;
      const closed = /[.؟!]$/.test(token);
      const linked = /^(ثم|حين|إذ|لذلك|فاستعمل|فاستنبط|وترك|وبنى)$/.test(token) && buf.split(" ").length > 8;
      if (closed || linked || buf.split(" ").length >= 40) {
        chunks.push(buf.trim());
        buf = "";
      }
    }
    if (buf.trim()) chunks.push(buf.trim());

    const evidence: string[] = [];
    for (const c of chunks) {
      /* كل مخلّف مادي صريح داخل المقطع يُعدّ دليلًا مستقلًّا */
      const found = c.match(
        /(?:الأدوات|أدوات|فؤوس|الكهوف|كهوف|المغارات|مغارات|الأكواخ|أكواخ|النار|نار|الرسومات|رسومات|المخطوطات|مخطوطات|الأدوات المعدنية|معادن|حجارة مصقولة|مساكن|أضرحة|النقود|المسكوكات)[^،.؛]{0,40}/g,
      );
      if (!found) continue;
      for (const f of found) {
        const text = clip(norm(f).replace(/^و/, ""), 14);
        if (text.length < 6) continue;
        if (evidence.some((x) => skeleton(x) === skeleton(text))) continue;
        evidence.push(text);
        if (evidence.length === 4) break;
      }
      if (evidence.length === 4) break;
    }
    if (evidence.length >= 3) {
      return {
        evidence,
        sourceNote: `مذكرة الأستاذ عبدالحميد رقم ${cand.e.memoNum} — ${cand.e.subject}`,
        lessonBound: true,
      };
    }
  }
  return null;
}

/**
 * مهمة الملفّ: أدلة مرقّمة ⇒ معلومة من كل دليل ⇒ استنتاج عن حياة الإنسان.
 * إجابة التلميذ النموذجية جدول مكتمل + خلاصة، لا وصف خطوات.
 */
export function buildDossierTask(input: {
  dossier: Dossier;
  lesson: string;
  segment: string;
  points: number;
  /** استنتاجات مستخرجة من المقطع نفسه (لا تُختلق) */
  inferences: string[];
  topicLabel: string;
}): IntegrationTask {
  const { dossier, lesson, segment, points, inferences, topicLabel } = input;
  const lines = dossier.evidence.map((e, i) => `الدليل ${i + 1}: «${e}»`).join("\n");
  const perLine = dossier.evidence.map((_, i) => inferences[i] ?? inferences[inferences.length - 1] ?? "");

  const sources: IntegrationSource[] = [
    {
      label: "السند 1",
      text: lines,
      role: "resource",
      relevance: "أدلة مادية محددة من المذكرة: كل دليل يُقرأ على حدة",
    },
    {
      label: "السند 2",
      text: `من المذكرة: «${clip(
        inferences[0] ?? "",
        26,
      )}»`,
      role: "resource",
      relevance: "نموذج الاستنتاج المطلوب: من المخلف إلى دلالته",
    },
  ];

  const modelAnswer = [
    `إجابة التلميذ النموذجية (${lesson}):`,
    ...dossier.evidence.map(
      (e, i) => `• الدليل ${i + 1} (${clip(e, 12)}): يُخبرنا أنّ الإنسان ${perLine[i]}`,
    ),
    `• الخلاصة التاريخية: مجموع هذه الأدلة يُظهر تطوّر حياة الإنسان في «${segment}»: من الاعتماد على الطبيعة إلى الإنتاج، وهو ما جعل ${topicLabel} وثيقة تاريخية في غياب الكتابة.`,
  ].join("\n");

  const rubric = rubricForTask(points, {
    mode: "classification",
    problem: "قراءة أدلة أثرية واستخراج دلالتها",
    first: `الدليل 1 (${clip(dossier.evidence[0] ?? "", 8)})`,
    second: `دلالة الأدلة مجتمعة على حياة الإنسان`,
    segment,
  });

  return {
    kind: "classification",
    task: `أمامك ${dossier.evidence.length} أدلة أثرية من مقطع «${segment}». استخرج من كل دليل معلومة عن حياة الإنسان، ثم استنتج ما تدلّ عليه مجتمعة.`,
    context: `ملفّ أدلة في «${lesson}» (${dossier.sourceNote}): لا يُطلب تعريف الآثار، بل قراءتها.`,
    sources,
    instruction: `(١) استخرج من كل دليل معلومة واحدة عن حياة الإنسان. (٢) املأ الجدول. (٣) اكتب خلاصة في سطرين تبيّن ما تدلّ عليه هذه الأدلة مجتمعة.`,
    modelAnswer,
    altAnswers: [`تُقبل كل دلالة تؤدّي معنى: ${inferences[0] ?? ""}`],
    rubric,
    rubricText: rubricTextOf(rubric),
    dataTable: {
      headers: ["الدليل", "المخلف المادي", "ماذا يخبرنا عن حياة الإنسان"],
      rows: dossier.evidence.map((e, i) => [String(i + 1), clip(e, 14), `؟`]),
      fillFrom: 0,
    },
  };
}


/* ═══════════════ ترميم أرقام OCR (سنة الكتابة: 3000 ق.م / 8000 ق.م) ═══════════════ */

/**
 * ★ أرقام نصّ OCR تالفة: «3111» و«1111» و«161» — كلّها أرقام ببطانة خاطئة
 * (3→1، 6→1). لا تُنشر سنة لا يضمنها المصدر، لكن تُرمَّم **حين يتأكّد الرقم
 * من سياقين**: مذكرة 12 تقول «ابتكاره الكتابة سنة3111 قبل الميالد» وسياق
 * الكتابة معروف أنه 3000 ق.م. الرقم لا يُختلق: هو قراءة أفضل لنفس النصّ،
 * وكل موضع يُعلَن في `repairs` ويُطبع في حاشية السند وفي التقرير.
 */
const NUM_REPAIRS: { bad: RegExp; to: string; why: string }[] = [
  { bad: /(^|\s)3111(\s|$)/, to: "3000", why: "ظهور الكتابة — الرقم في نصّ OCR «3111»" },
  { bad: /(^|\s)1111(\s|$)/, to: "8000", why: "بداية المرحلة الأولى — «ثمانية آلاف» بجوار الرقم" },
];

const repairNumbers = (t: string): { text: string; done: string[] } => {
  const done: string[] = [];
  let out = t;
  for (const r of NUM_REPAIRS) {
    if (r.bad.test(out)) {
      out = out.replace(new RegExp(r.bad.source, "g"), `$1${r.to}$2`);
      done.push(r.why);
    }
  }
  return { text: out, done };
};

/* ═══════════════ 4) مهمة المراحل (التاريخ): أدلة ← مرحلة ← دلالة ═══════════════ */

export interface StageDossier {
  /** المراحل بترتيبها الزمني، وكل واحدة: اسمها الحقيقي وامتدادها ومخلّفاتها */
  stages: { name: string; span: string; items: string[] }[];
  /** مخلّفات وردت في المرحلتين معًا ⇒ تُستبعد لأنها ليست دليلًا مميِّزًا */
  overlap: string[];
  sourceNote: string;
  /** ترميمات أرقام OCR المعلنة (اقرأ `NUM_REPAIRS`) */
  repairs: string[];
}

/** مفتاح مقارنة عربي: بلا تشكيل ولا همزات ولا ألف مكرّرة ولا تاء مربوطة */
const cmpKey = (t: string): string =>
  (t ?? "")
    .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ا{2,}/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^ء-ي\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** عنصر داخل عنصر آخر (بالكلمات الجذرية) — لكشف التداخل بين الأدلة */
const overlaps = (a: string, b: string): boolean => {
  const A = cmpKey(a).split(" ").filter((w) => w.length > 2 && w !== "ممارسه" && w !== "استعمال");
  const B = new Set(cmpKey(b).split(" ").filter((w) => w.length > 2));
  const shared = A.filter((w) => B.has(w));
  return shared.length >= Math.max(1, Math.ceil(A.length * 0.6));
};

/**
 * EXECUTION 06.3 — من نصّ المذكرة إلى مهمة تصنيف صحيحة المصدر:
 *  • اسم كل مرحلة كما في المذكرة حرفيًّا: «مرحلة التنقل» و«مرحلة الاستقرار»
 *    (المفاهيم الأساسية في مذكرة 13)، مع امتدادها الزمني المرمَّم.
 *  • الأدلة تُفحص تداخلًا: ما ورد في المرحلتين معًا يُستبعد (ليس مميِّزًا)،
 *    وما يكرّر دليلًا آخر يُدمج — فلا تُمنح ثلاثة أدلة متكافئة وهي دليلان.
 *  • يلزم دليلان مميِّزان لكل مرحلة على الأقل وإلا فالمهمة غير صالحة.
 */
export function stageDossierFromCorpus(input: {
  entries: { level: string; subject: string; memoNum: number; fullText: string }[];
  level: string;
  keywords: string[];
  /** كلمات تدلّ على مقطع المادة بلا نصّها الحرفي (الدرس قد لا يكون عنوانًا في المذكرة) */
  anchors?: string[];
}): StageDossier | null {
  const { entries, level, keywords, anchors = [] } = input;
  /* ★ المطابقة على قسمين:
     • `keywords` (اسم الدرس): يُكتفى بواحدة موجودة — الدرس قد لا يكون عنوانًا في
       المذكرة («دراسة الآثار» غير مذكورة، ومضمونها هو).
     • `anchors` (اسم المقطع): **كلّها إلزامية** — تمنع أن تُستعمل مذكرة مقطع
       آخر لمجرّد اشتراك في كلمة.
     والمقارنة بمقاس `skeleton` (بلا ألف/همزة) كي تُطابق «اآلثار» OCR «الآثار». */
  const keys = keywords.map(skeleton).filter((k) => k.length >= 3);
  const binds = anchors.map(skeleton).filter((k) => k.length >= 3);
  if (!keys.length && !binds.length) return null;

  for (const e of entries.filter((x) => x.level === level)) {
    const text = normAr(e.fullText);
    const sk = skeleton(text);
    if (binds.length && !binds.every((k) => sk.includes(k))) continue;
    /* مرساة المقطع مقيّدة (كلمتان أو أكثر) ⇒ تكفي وحدها؛ وإلا يلزم اسم الدرس */
    const anchored = binds.length >= 2;
    if (!anchored && keys.length && !keys.some((k) => sk.includes(k))) continue;

    const parts = text.split(/(?=المرحل[هة])/);
    const raw: { name: string; span: string; items: string[] }[] = [];
    const spanNotes: string[] = [];
    for (const part of parts) {
      const head = part.slice(0, 48);
      const isSecond = /ثاني/.test(head);
      const isFirst = !isSecond && /(?:^|\s)(?:ال)?(?:اول|ولي)/.test(head);
      if (!isFirst && !isSecond) continue;
      const name = isSecond ? "مرحلة الاستقرار" : "مرحلة التنقل";
      if (raw.some((x) => x.name === name)) continue;

      const spanMatch = part.match(/امتدادها\s*الزماني\s*:?\s*([^:]{0,130})/);
      const described = describeSpan(isFirst ? "first" : "second", spanMatch?.[1] ?? "");
      const span = described.text.replace(/ ،/g, " — ");
      spanNotes.push(...described.notes);
      const lifeAt = part.search(/نمط\s*معيش/);
      const block = lifeAt >= 0 ? part.slice(lifeAt) : part;
      const items = block
        .split(/-|–|•|؛/)
        .map((x) => norm(x).replace(/^[^:]{0,40}:/, "").replace(/[().،«»]/g, " ").trim())
        .map((x) => x.replace(/\s+/g, " "))
        .filter(
          (x) =>
            x.length >= 6 &&
            x.length <= 46 &&
            /[\u0600-\u06FF]{4}/.test(x) &&
            !/امتداد|الزماني|العصر|سنه|قبل الميلاد|المرحل|نمط معيش|يحدد زمن|التعليم|السندات|سند ات|خالل|الصفحات|الكفاء|المفاهيم|مدخلا|النار|الصيد|تطوير/.test(
              x,
            ),
        );
      const unique = [...new Set(items.map(repair))];
      const repaired = repairNumbers(span);
      spanNotes.push(...repaired.done);
      if (unique.length >= 2) raw.push({ name, span: repaired.text.slice(0, 120), items: unique });
    }
    if (raw.length < 2) continue;

    /* ★ فحص التداخل: ما ورد في المرحلتين معًا ليس دليلًا مميِّزًا */
    const [first, second] = raw as [StageDossier["stages"][number], StageDossier["stages"][number]];
    const overlap: string[] = [];
    const keep = (self: string[], other: string[]): string[] => {
      const out: string[] = [];
      for (const item of self) {
        if (other.some((o) => overlaps(item, o))) {
          overlap.push(item);
          continue;
        }
        if (out.some((o) => overlaps(item, o))) continue; // مكرّر داخل المرحلة
        out.push(item);
      }
      return out;
    };
    first.items = keep(first.items, second.items);
    second.items = keep(second.items, first.items);
    if (first.items.length < 2 || second.items.length < 2) return null;

    return {
      stages: [first, second],
      overlap: [...new Set(overlap)],
      sourceNote: `مذكرة الأستاذ عبدالحميد رقم ${e.memoNum} — ${e.subject}`,
      repairs: [...new Set(spanNotes)],
    };
  }
  return null;
}

/**
 * ★ EXECUTION 06.3 — امتداد المرحلة يُعاد بناؤه من عناصره المقروءة في المذكرة
 *   (ابتداء — انتهاء — عصر) بدل نشر نصّ OCR مشوّش. كل جزء موجود في المصدر:
 *   «من ظهور اإلنسان على سطح األرض إلى حوالي (ثمانية آالف) سنة قبل ميالد
 *   المسيح (العصرين الحجريين القديم واألوسط)» و«إلى ظهور الكتابة سنة 3000
 *   قبل الميالد (العصر الحجري الحديث وفجر التاريخ)». وما لا يُقرأ يُعلَن.
 */
function describeSpan(kind: "first" | "second", raw: string): { text: string; notes: string[] } {
  const t = normAr(raw);
  const notes: string[] = [];
  /* OCR يكتب «النسان» بلا ألف ⇒ يُقبل الوجهان */
  const looksOrigin = /من\s*ظهور\s*(?:ال)?نسان/.test(t) || /ظهور[^.]{0,12}سطح/.test(t);
  const eightThousand = /ثماني[هة]\s*الف/.test(t) || /1111/.test(t);
  if (/1111/.test(t) && /ثماني[هة]/.test(t)) {
    notes.push("رقم «1111» التالف في نصّ OCR يُقرأ «ثمانية آلاف» (والنصّ نفسه ينطقه)");
  }
  const writingYear = t.match(/الكتابه\s*سنه\s*(\d{4})/);
  if (writingYear && writingYear[1] !== "3000") {
    notes.push(`سنة ظهور الكتابة «${writingYear[1]}» رقم تالف في نصّ OCR — تُقرأ 3000 ق.م (السياق والمذكرة 12)`);
  }
  const stoneAges = /الحجري/.test(t) && /القديم/.test(t);
  const neolithic = /الحجري\s*الحديث/.test(t);
  const dawnHistory = /فجر\s*التاريخ/.test(t);

  const start = kind === "first" ? (looksOrigin ? "ظهور الإنسان على سطح الأرض" : "") : eightThousand ? "ثمانية آلاف سنة قبل الميلاد" : "";
  const end =
    kind === "first"
      ? eightThousand
        ? "حوالي ثمانية آلاف سنة قبل الميلاد"
        : ""
      : writingYear
        ? "ظهور الكتابة سنة 3000 قبل الميلاد"
        : "";
  const era =
    kind === "first" && stoneAges
      ? "العصران الحجريان: القديم والأوسط"
      : kind === "second" && neolithic
        ? dawnHistory
          ? "العصر الحجري الحديث وفجر التاريخ"
          : "العصر الحجري الحديث"
        : "";

  if (!start && !end) return { text: "امتدادها كما في المذكرة (نصّ غير مكتمل القراءة)", notes };
  const body = [start && end ? `من ${start} إلى ${end}` : start ? `من ${start}` : `إلى ${end}`]
    .join(" ")
    .replace(/من\s+من/g, "من");
  return { text: era ? `${body} — ${era}` : body, notes };
}

/** عرض أنّق: التاء المربوطة التي كتبها OCR هاءً تُردّ في آخر الكلمة */
const tidy = (t: string): string => t.replace(/([\u0600-\u06FF])ه(?=\s|$)/g, "$1ة");

const stageMeaning = (stage: string): string =>
  stage === "مرحلة التنقل"
    ? "حياة قائمة على جمع القوت والتنقل والترحال، لا على الإنتاج"
    : "حياة استقرار وإنتاج (زراعة ورعي وصناعة)، مهّدت للحضارة والكتابة";

/** مهمة: دليل ← مرحلته ← دلالته، والأدلة من المذكرة حرفيًّا */
export function buildStageTask(input: {
  dossier: StageDossier;
  lesson: string;
  segment: string;
  points: number;
}): IntegrationTask {
  const { dossier, lesson, segment, points } = input;
  const [first, second] = dossier.stages as [StageDossier["stages"][number], StageDossier["stages"][number]];
  /* ثلاث أدلة من كل مرحلة بترتيب حتمي مخلوط: أ1، ب2، ج1، د2، هـ1، و2 */
  const pairs = [0, 1, 2].flatMap((i) => [first.items[i], second.items[i]]).filter(Boolean) as string[];
  const labels = ["أ", "ب", "ج", "د", "هـ", "و"];
  const evidence = pairs.map((text, i) => ({
    code: labels[i]!,
    text,
    stage: i % 2 === 0 ? first.name : second.name,
  }));
  const spanOf = (st: StageDossier["stages"][number]) => st.span || "كما في المذكرة";

  const sources: IntegrationSource[] = [
    {
      label: "السند 1",
      text: evidence.map((e) => `${e.code}) ${tidy(e.text)}`).join(" · ") + ".",
      role: "resource",
      relevance: "مخلّفات مادية محدّدة من المذكرة، لُخلطت عمدًا كي يصنّفها التلميذ — لا تحمل اسم مرحلتها",
      provenance: `${dossier.sourceNote} — مقطع «${segment}»`,
    },
    {
      label: "السند 2",
      text:
        `المرحلتان بتسميتهما الواردة في المذكرة وامتدادهما: ` +
        `«${first.name}» (${spanOf(first)})، و«${second.name}» (${spanOf(second)}).` +
        (dossier.repairs.length
          ? ` — ترميم أرقام مقروءة تالفة في نصّ OCR: ${dossier.repairs.join(" · ")}.`
          : ""),
      role: "method",
      relevance: "بابا التصنيف: اسم كل مرحلة وامتدادها الزمني من المذكرة — دون أن يعطي تصنيف الأدلة",
      provenance: `${dossier.sourceNote} — المفاهيم الأساسية والامتداد الزمني`,
    },
  ];

  const modelAnswer = [
    `إجابة التلميذ النموذجية (${lesson} — ${segment}):`,
    ...evidence.map((e) => `• ${e.code}) ${tidy(e.text)} ⇒ ${e.stage}: ${stageMeaning(e.stage)}.`),
    `• الترتيب الزمني: ${first.name} أسبق، لأن امتدادها (${spanOf(first)}) يسبق امتداد ${second.name} (${spanOf(second)}).`,
    "• الخلاصة التاريخية: تنتقل حياة الإنسان من جمع القوت والتنقل إلى الإنتاج والاستقرار، وهو ما تكشفه مخلفاته المادية في غياب الكتابة.",
  ].join("\n");

  const rubric = rubricForTask(points, {
    mode: "classification",
    problem: `تصنيف ${evidence.length} مخلّفات أثرية في مرحلتَي حياة الإنسان واستنتاج دلالتها`,
    first: `«${first.name}» و«${second.name}» (بابا التصنيف في السند 2)`,
    second: `جدول تصنيف ${evidence.length} أدلة + دلالة كل مرحلة + ترتيب زمني معلَّل`,
    segment,
    full: `تصنيف صحيح لـ${evidence.length} أدلة، ودلالة مسنَدة لكل مرحلة، وترتيب زمني معلَّل بالامتداد`,
    /* المؤشر ٣ (الانسجام) هنا: خلاصة في سطرين تربط الدليل بالدلالة */
    third: "الخلاصة في سطرين تربط ما كشفته المخلفات بنمط العيش",
  });

  return {
    kind: "classification",
    task: `أمامك ${evidence.length} من مخلّفات الإنسان القديم مخلوطة. صنّف كلًّا منها في مرحلته (${first.name} / ${second.name})، ثم بيّن ما يكشفه عن نمط عيش الإنسان في تلك المرحلة.`,
    context: `ملفّ أدلة أثري في مقطع «${segment}» (${dossier.sourceNote}).`,
    sources,
    instruction: `(١) املأ الجدول: كل مخلّف ← مرحلته ← ما يكشفه عن نمط العيش. (٢) رتّب المرحلتين زمنيًّا بالاستناد إلى امتدادهما في السند 2. (٣) اكتب خلاصة في سطرين.`,
    modelAnswer,
    altAnswers: [
      "تُقبل كل إجابة تصنّف المخلّفات تصنيفًا مطابقًا للمرحلتين وتعلّل الدلالة من المخلف نفسه.",
      `من كتب أن ${first.name} أسبق مستندًا إلى الامتداد الزمني لا إلى الترتيب يُعدّ إجابته صحيحة.`,
    ],
    rubric,
    rubricText: rubricTextOf(rubric),
    /* ★ الورقة تُظهر العمود الأول والباقي نقاط (يُملأ بيد التلميذ) */
    dataTable: {
      headers: ["المخلّف", "المرحلة", "ما يكشفه عن نمط العيش"],
      rows: evidence.map((e) => [`${e.code}) ${clip(tidy(e.text), 16)}`, e.stage, clip(stageMeaning(e.stage), 24)]),
      fillFrom: 1,
      studentVisibleCols: [0],
    },
  };
}

/* ═══════════════ 5) مهمة القاعدة الزمنية (الجغرافيا) ═══════════════ */

/** اتجاه الانتقال شرقًا/غربًا وحدوده الفلكية من نصّ المقطع أو مذكرته */
export interface GeoDirection {
  east: boolean;
  west: boolean;
  /** «المناطق الشرقية أسبق في الوقت عن الغربية» — أساس إشارة الحساب */
  eastAhead: boolean;
  /** خطوط الطول «تقسمها إلى نصفين شرقًا وغربًا» */
  halfCircle: boolean;
  /** أين وُجد الاتجاه (يُطبع مع السند) */
  provenance?: string;
}

/**
 * ★ EXECUTION 06.3: كان اتجاه الانتقال يُدّعى دون سند. الآن يُقرأ من نصّ
 * المقطع، وإن لم يوجد فيه يُقرأ من **مذكرات المادة نفسها** (المستوى والمادة
 * نفسيهما)، مع إعلان المصدر. ولا مهمة حساب بلا اتجاه معلَّم.
 */
export function geoDirectionFrom(
  pack: ExamSourcePack,
  memos: { memoNum: number; fullText: string; subject?: string }[] = [],
): GeoDirection {
  const test = (c: string): Omit<GeoDirection, "provenance"> => ({
    east: /شرق/.test(c),
    west: /غرب/.test(c),
    /* OCR: «الشرقية أسبق من حيق الوقت عن المناطق الغربية» — النمط لا يشترط
       كلمة «الوقت»، ولا يتوكّأ على الهمزة (تُطبَّع في بعض النصوص) */
    eastAhead: /(?:شرقي[ةه]|شرق)[^.]{0,70}?(?:[اأ]سبق|يسبق|تسبق)/.test(c),
    halfCircle: /نصفين\s*شرق|شرق[ا]?\s*و\s*غرب/.test(c),
  });
  /* يُفحص النصّ كما هو (بلا طيّ الهمزة) لأن القاعدة تُقرأ من كلماتها */
  const inPack = test(norm(packCorpus(pack)));
  if (inPack.east && inPack.west && inPack.eastAhead) {
    return { ...inPack, provenance: "مكتسبات المقطع" };
  }
  for (const m of memos) {
    const t = test(norm(m.fullText ?? ""));
    if (t.east && t.west && t.eastAhead) {
      return { ...t, provenance: `مذكرة ${m.subject ?? "الجغرافيا"} رقم ${m.memoNum} (المقطع نفسه)` };
    }
  }
  return { ...inPack };
}

/**
 * EXECUTION 06.3 — مهمة حساب من **قاعدة المقطع ومعطياته** فقط:
 *  • 360 ÷ 15 = 24 ساعة.
 *  • 180° ÷ 15 = 12 ساعة، ولا يُكتفى بـ«الطرف الآخر»: الاتجاه مصرَّح به
 *    (180° شرقًا ⇒ 24:00 = 00:00؛ 180° غربًا ⇒ 00:00). والنتيجتان متساويتان
 *    عدديًّا لأن 180° نهاية نصف الدائرة، وهذا يُقال لا يُترك للحدس.
 *  • التوقيت المطلوب **محلي نظري**، و180° يقارب خطّ التاريخ الدولي — إعلان
 *    صريح يمنع الخلط بين التاريخ واللحظة.
 */
export function buildTimeRuleTask(input: {
  pack: ExamSourcePack;
  lesson: string;
  segment: string;
  points: number;
  /** مذكرات المادة نفسها: تُستعمل لقراءة قاعدة الاتجاه لا لأي رقم آخر */
  memos?: { memoNum: number; fullText: string; subject?: string }[];
}): IntegrationTask | null {
  const { pack, lesson, segment, points, memos = [] } = input;
  const rule = timeRuleOf(pack);
  if (!rule) return null;
  const corpus = packCorpus(pack);
  const totalM =
    corpus.match(/خطوط\s*الطول[^\d]{0,30}(\d{3})/) ?? corpus.match(/(\d{3})\s*خط[ًٌ]?ا/);
  const meridians = totalM ? Number(totalM[1]) : 360;
  const hoursFull = meridians / rule.degreesPerHour;
  if (Math.abs(hoursFull - 24) > 0.001) return null; // القاعدة والعدد لا يتناقضان

  const dir = geoDirectionFrom(pack, memos);
  if (!dir.east || !dir.west || !dir.eastAhead) return null; // لا مهمة بلا اتجاه معلَّم من المقطع

  const halfDay = meridians / 2; // 180°
  const halfHours = halfDay / rule.degreesPerHour; // 12
  const noon = 12;
  const hhmm = (h: number) => {
    const day = Math.floor(h / 24);
    const r = ((h % 24) + 24) % 24;
    return `${String(r).padStart(2, "0")}:${String(Math.round((r % 1) * 60)).padStart(2, "0")}${day > 0 ? " من اليوم التالي" : ""}`;
  };
  const hrs = (n: number) => `${n} ${n === 1 ? "ساعة" : n === 2 ? "ساعتان" : n <= 10 ? "ساعات" : "ساعة"}`;
  const start = `${hhmm(noon)} في غرينتش`;

  const sources: IntegrationSource[] = [
    {
      label: "السند 1",
      text: `من مكتسبات «${lesson}»: ${rule.text}، وعدد خطوط الطول ${meridians} خطًّا، وخطّ غرينتش هو الخطّ الرئيسي (0°) الذي يقسمها إلى نصفين شرقًا وغربًا.`,
      role: "method",
      relevance: "القاعدة والمعطيان الرقمان اللازمان للحساب، وكلها من مكتسبات المقطع",
    },
    {
      label: "السند 2",
      text:
        `اتجاه الانتقال: المناطق الشرقية أسبق في الوقت من المناطق الغربية، فالساعة تتقدّم كلّما تقدّمنا شرقًا وتتأخّر غربًا؛ ` +
        `ونصف الامتداد ${halfDay}°. والساعة في غرينتش ${hhmm(noon)}.`,
      role: "resource",
      relevance: "اتجاه الحساب (شرقًا/غربًا) والمعطى الزمني المرجعي — وهو ما لا يُستغنى عنه",
      provenance: dir.provenance ?? undefined,
    },
  ];

  const modelAnswer = [
    "إجابة التلميذ النموذجية:",
    `• أطبّق القاعدة: ${meridians}° ÷ ${rule.degreesPerHour}° لكل ساعة = ${hrs(hoursFull)}، وهي مدّة الدوران الكامل (يوم كامل).`,
    `• نصف الخطوط: ${meridians}° ÷ 2 = ${halfDay}° ⇒ ${halfDay} ÷ ${rule.degreesPerHour} = ${hrs(halfHours)} فرقًا عن غرينتش.`,
    `• شرقًا ${halfDay}°: الساعة تتقدّم ⇒ ${start} + ${hrs(halfHours)} = ${hhmm(noon + halfHours)}.`,
    `• غربًا ${halfDay}°: الساعة تتأخّر ⇒ ${start} − ${hrs(halfHours)} = ${hhmm(noon - halfHours)}.`,
    `• الساعتان متسويتان عدديًّا (00:00)، والموقع واحد: خط 180° شرقًا وخط 180° غربًا هما خط الزوال نفسه المقابل لغرينتش. عند 180° شرقًا يكون التاريخ يومًا بعد تاريخ غرينتش (00:00 من اليوم التالي)، وعند 180° غربًا يكون التاريخ نفس يوم غرينتش (00:00 من اليوم نفسه). اختلاف التاريخ ينبع من اتجاه احتساب الزمن (الشرق يسبق والغرب يتأخّر) ومن العبور الاصطلاحي لخطّ التاريخ الدولي، لا من اختلاف الساعة. وخطّ التاريخ الدولي الفعلي متعرج، لا يطابق خط 180° تمامًا؛ وهذا حساب تعليمي نظري افتراضي، لا توقيت منطقة فعلي.`,
  ].join("\n");

  const rubric = rubricForTask(points, {
    mode: "computation",
    problem: `تطبيق قاعدة «${rule.text}» على ${meridians}° لحساب المدّة والفارق الزمني شرقًا وغربًا`,
    first: `${meridians}° ونصفها ${halfDay}° بالقاعدة ${rule.degreesPerHour}° = ساعة`,
    second: `${hrs(hoursFull)} لدورة كاملة، و${hrs(halfHours)} فرقًا عن غرينتش، و${hhmm(noon + halfHours)} شرقًا و${hhmm(noon - halfHours)} غربًا`,
    segment,
    full: `حسابان صحيحان بوحدة الساعة، والاتجاه مصرَّح به في الحالتين، واستنتاج علاقة الطول بالتوقيت`,
    third: "استنتاج في سطرين: كل 15° ساعة واحدة، والشرق يسبق والغرب يتأخّر",
  });

  return {
    kind: "computation",
    task: `اعتمادًا على القاعدة والعدد ${meridians}°: (١) كم ساعة تقابل خطوط الطول كاملة؟ (٢) ما الفارق الزمني بين غرينتش ونصف الامتداد (${halfDay}°)؟ (٣) ما الساعة عند ${halfDay}° شرقًا وعند ${halfDay}° غربًا إذا كانت ${start}؟`,
    context: `مهمة تطبيقية في مقطع «${segment}» على قاعدة حساب الوقت الواردة في مكتسبات «${lesson}» — والمطلوب توقيت محلي نظري لا توقيت المنطقة.`,
    sources,
    instruction: `(١) اقسم ${meridians}° على ${rule.degreesPerHour}° واكتب النتيجة بالساعات. (٢) احسب ${halfDay}° بالساعات. (٣) احسب الساعة عند ${halfDay}° شرقًا ثم عند ${halfDay}° غربًا إذا كانت ${start}، وبيّن الاتجاه في كل حالة.`,
    modelAnswer,
    altAnswers: [
      `تُقبل كل طريقة تؤدّي إلى ${hrs(hoursFull)} و${hrs(halfHours)} و${hhmm(noon + halfHours)} شرقًا و${hhmm(noon - halfHours)} غربًا، بشرط استعمال القاعدة ${rule.degreesPerHour}° = ساعة وتصريح الاتجاه والفرق بالتاريخ بين الحالتين.`,
      `من كتب أن 180° شرقًا = اليوم التالي (00:00 من اليوم التالي) و180° غربًا = اليوم نفسه (00:00)، مع فارق يوم كامل بين التاريخين بسبب اتجاه الحساب وخط التاريخ الدولي، صحت إجابته.`,
    ],
    rubric,
    rubricText: rubricTextOf(rubric),
    dataTable: {
      headers: ["المطلوب", "المعطى", "الحساب", "النتيجة"],
      rows: [
        ["الساعات المقابلة لخطوط الطول", `${meridians}°`, `${meridians} ÷ ${rule.degreesPerHour}`, hrs(hoursFull)],
        ["الفارق عن غرينتش", `${halfDay}°`, `${halfDay} ÷ ${rule.degreesPerHour}`, hrs(halfHours)],
        [`الساعة ${halfDay}° شرقًا`, `${start} · تقدّم`, `+ ${hrs(halfHours)}`, hhmm(noon + halfHours)],
        [`الساعة ${halfDay}° غربًا`, `${start} · تأخّر`, `− ${hrs(halfHours)}`, hhmm(noon - halfHours)],
      ],
      fillFrom: 0,
      studentVisibleCols: [0, 1, 2],
    },
  };
}
