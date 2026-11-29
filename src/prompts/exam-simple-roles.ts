/**
 * أدوار الوضعيات البسيطة في اختبار الاجتماعيات — وحدة مشتركة.
 *
 * ═══ لماذا وُجدت (2026-10-17) ═══
 * كان للمولّد مساران منفصلان يبنيان اختبار الاجتماعيات:
 *   ١) `semester-exam.ts`  — مولّد الفصل (مقطعين أو أكثر).
 *   ٢) `resources.ts`      — مولّد الدرس/المقطع (يُستدعى من `generation.ts`).
 * أُصلح الأول وحده، فخرجت الورقة 31095332 من الثاني بالبنية القديمة حرفيًا
 * (تاريخ 4+3+2 · جغرافيا 3+1 · صفر جدول · صفر دور قيمي) — وأُعلنت «متحقَّقة 100».
 * فالدرس: أي إصلاح في مولّد واحد لا يعبر إلى الآخر. الآن المصدر واحد.
 *
 * ═══ القيد الملزم (الأستاذ، 2026-10-17) ═══
 * نسبة 60/40 لا تُمسّ (12 دنيا / 8 عليا على عشرين)، ونقاط الإدماج ثابتة
 * (التاريخ 4 · الجغرافيا 3 = 7 عليا). فيتبقى للجزء الأول نقطة عليا واحدة
 * في 4م — وهي وحدها تحمل الدور القيمي. وفي 1–3م الإدماجان 4+4 = 8 عليا
 * كاملة، فلا مجال لدور قيمي في الجزء الأول بلا كسر النسبة.
 */

export type SimpleRole = {
  /** تصنيف الدور في شبكة العمل: معرفي / فهم / قيمي */
  kind: "knowledge" | "understanding" | "values";
  bloom: string;
  /** نوع السؤال كما يقبله schema — التصنيف جدول حقيقي عبر matching */
  type: string;
  points: number;
  /** وصف الدور كما سيُحقن في الهيكل */
  label: string;
  instruction: string;
  /** حقول خاصة بالنوع تُحقن في الهيكل ليملأها المولّد */
  shape?: Record<string, unknown>;
};

/** شبكة سؤال التصنيف: ثلاثة أزواج على الأقل + جدول تصحيح بعمودين */
const MATCHING_SHAPE: Record<string, unknown> = {
  pairs: [
    { left: "[عنصر من المكتسبات المقررة]", right: "[خانته الصحيحة: تصنيف/فئة]" },
    { left: "[عنصر ثانٍ من نفس المكتسبات]", right: "[خانته الصحيحة]" },
    { left: "[عنصر ثالث]", right: "[خانته الصحيحة]" },
  ],
  answerTable: {
    headers: ["الفئة", "العناصر المصنَّفة"],
    rows: [
      ["[الفئة 1]", "[العناصر التي تنتمي إليها]"],
      ["[الفئة 2]", "[العناصر التي تنتمي إليها]"],
    ],
  },
};

const isBemLevel = (level: string) => /الرابعة|4AM/.test(level);

/**
 * أدوار الوضعيات البسيطة لمادة داخل ورقة الاختبار.
 * النقاط هنا هي نقاط الجزء الأول (بلا إدماج)، ومجموعها يطابق القاعدة الرسمية.
 */
export function rolesFor(level: string, name: string): SimpleRole[] {
  const isBem = isBemLevel(level);
  const isGeo = /جغراف/.test(name);
  const isCiv = /مدني/.test(name);

  if (isCiv) {
    return [
      { kind: "knowledge", bloom: "remember", type: "short", points: 4,
        label: "معرفي",
        instruction: "عرّف المصطلح/المفهوم المسمّى في المعطى تعريفًا مباشرًا." },
      { kind: "understanding", bloom: "understand", type: "matching", points: 5,
        label: "فهم — تصنيف في جدول",
        instruction: "صنّف العناصر المسمّاة في المعطى داخل الخانة المناسبة من الجدول (حق/واجب/قيمة أو الفئات المطلوبة).",
        shape: MATCHING_SHAPE },
      { kind: "understanding", bloom: "apply", type: "short", points: 3,
        label: "تطبيق",
        instruction: "وظّف المفهوم المسمّى في وضعية من محيطك مع تعليلين." },
    ];
  }

  if (!isBem) {
    if (isGeo) {
      return [
        { kind: "knowledge", bloom: "remember", type: "short", points: 2,
          label: "معرفي",
          instruction: "عرّف المصطلح الجغرافي المسمّى في المعطى." },
        { kind: "understanding", bloom: "understand", type: "matching", points: 3,
          label: "فهم — تصنيف في جدول",
          instruction: "صنّف العناصر المسمّاة في المعطى (تضاريس/أقاليم مناخية/موارد) داخل الخانة المناسبة من الجدول.",
          shape: MATCHING_SHAPE },
        { kind: "understanding", bloom: "apply", type: "short", points: 1,
          label: "تطبيق",
          instruction: "وظّف العنصر المسمّى في مثال من محيطك." },
      ];
    }
    return [
      { kind: "knowledge", bloom: "remember", type: "short", points: 2,
        label: "معرفي",
        instruction: "سمِّ الحدث التاريخي المرتبط بالتاريخ المذكور في المعطى." },
      { kind: "understanding", bloom: "understand", type: "matching", points: 2,
        label: "فهم — تصنيف في جدول",
        instruction: "صنّف الأحداث/المفاهيم المسمّاة في المعطى داخل الجدول وفق الفئة المطلوبة (زمني/سياسي/اقتصادي).",
        shape: MATCHING_SHAPE },
      /* لا دور قيمي هنا: الإدماجان 4+4 = 8ن عليا كاملة، فأي تقويم يكسر 60/40. */
      { kind: "understanding", bloom: "apply", type: "short", points: 2,
        label: "تطبيق",
        instruction: "وظّف المفهوم المسمّى في المعطى في مثال من محيطك مع تعليل." },
    ];
  }

  if (isGeo) {
    /* الجغرافيا 4AM — 4ن: معرفي 3 + تصنيف في جدول 1 (دور فهم = دنيا).
       التصنيف دور «فهم» فيبقى 12/8 صحيحًا، والقيمي وحده يحمل النقطة العليا. */
    return [
      { kind: "knowledge", bloom: "remember", type: "short", points: 3,
        label: "معرفي",
        instruction: "عرّف المصطلح الجغرافي المسمّى في المعطى (أو حدّد الموقع/الظاهرة المطلوبة)." },
      { kind: "understanding", bloom: "understand", type: "matching", points: 1,
        label: "فهم — تصنيف في جدول",
        instruction: "صنّف العناصر المسمّاة في المعطى (تضاريس/أقاليم مناخية/أحواض) داخل الخانة المناسبة من الجدول.",
        shape: MATCHING_SHAPE },
    ];
  }

  /* التاريخ 4AM — 9ن: معرفي 4 + تصنيف في جدول 4 + قيمي 1. */
  return [
    { kind: "knowledge", bloom: "remember", type: "short", points: 4,
      label: "معرفي — تواريخ ومصطلحات",
      instruction: "حدّد التواريخ/المفاهيم المسمّاة في المعطى واربط كل تاريخ بحدثه." },
    { kind: "understanding", bloom: "understand", type: "matching", points: 4,
      label: "فهم — تصنيف في جدول",
      instruction: "صنّف العناصر المسمّاة في المعطى داخل الجدول (مثال: أحداث/مفاهيم/شخصيات، أو مراحل زمنية).",
      shape: MATCHING_SHAPE },
    { kind: "values", bloom: "evaluate", type: "analytical", points: 1,
      label: "قيمي — موقف معلَّل",
      instruction: "خذ موقفًا من القضية المطروحة في المعطى في سطرين، مُعلَّلًا بمورد واحد من مكتسباتك.",
      shape: { answerTable: {
        headers: ["عنصر الإجابة", "النقطة"],
        rows: [["موقف صريح + تعليل بمورد واحد من الدرس", "1"]],
      } } },
  ];
}

/** مجموع نقاط الأدوار — للتحقق من مطابقة القاعدة الرسمية */
export function simpleRolePoints(level: string, name: string): number {
  return rolesFor(level, name).reduce((n, r) => n + r.points, 0);
}

/** مواصفة سؤال وضعية بسيطة في هيكل JSON الذي يُمرَّر للمولّد */
export function simpleSituationSpec(role: SimpleRole, name: string): Record<string, unknown> {
  return {
    subject: name,
    part: 1,
    points: role.points,
    bloom: role.bloom,
    type: role.type,
    text: "[معطى واحد من المكتسبات المقررة: مورد مسمّى (مفهوم/مصطلح/واقعة/تعريف/تاريخ) — لا عنوان الوضعية ولا نقاط فارغة]",
    instruction: `تعليمة واحدة: ${role.instruction}`,
    answer: role.kind === "values"
      ? "[موقف معلَّل: الموقف + موردان من مكتسبات الدرس — لا رأي مجرّد]"
      : "[عناصر الإجابة من المورد المسمّى فقط]",
    ...(role.shape ?? {}),
  };
}

/** وسم بلوم لوضعية الإدماج — الجغرافيا 4م تقويم، وغيرها تركيب/تحليل */
export function integrationBloom(level: string, name: string): string {
  if (/جغراف/.test(name)) return isBemLevel(level) ? "evaluate" : "analyze";
  return "synthesize";
}

/** فاعل تعليمة الإدماج في صيغة واحدة، يُستعمل في المسارين */
export const INTEGRATION_INSTRUCTION =
  "اعتمادًا على السندين ومكتسباتك القبلية، حرر فقرة من 6 إلى 8 أسطر.";

/**
 * نص بنية الأدوار كما يُحقن في أي موجّه — يمنع المولّد من الاجتهاد في النقاط
 * أو استبدال الجدول بسؤال نصي.
 */
export function rolesPromptBlock(level: string, subjects: string[]): string {
  const lines: string[] = [
    "### الأدوار التعليمية للوضعيات البسيطة (إلزامية — لا تُستبدل ولا يُغيّر ترتيبها ولا نقاطها):",
  ];
  for (const name of subjects) {
    const roles = rolesFor(level, name);
    lines.push(`**${name}** (${roles.reduce((n, r) => n + r.points, 0)} نقاط):`);
    roles.forEach((r, i) => {
      lines.push(`  ${i + 1}. ${r.label} — ${r.points} نقاط · type: "${r.type}" · bloom: "${r.bloom}"`);
      lines.push(`     التعليمة المطلوبة: ${r.instruction}`);
      if (r.type === "matching") {
        lines.push(`     ★ جدول تصنيف حقيقي: املأ "pairs" بثلاثة أزواج على الأقل (يسار: عنصر من المكتسبات · يمين: فئته)، و"answerTable" بأسماء الفئات والعناصر. "pairs": [] مرفوض.`);
      }
      if (r.kind === "values") {
        lines.push(`     ★ موقف لا شرح: التعليمة تطلب رأيًا معلَّلًا، والإجابة تفصل الموقف + المورد. سؤال قيمي بصيغة «اذكر/عدّد» مرفوض.`);
      }
    });
  }
  lines.push(
    `**قيد النسبة:** مجموع الجزء الأول في هذه الورقة مع الإدماجين = 20 نقطة، منها 12 دنيا (تذكر/فهم/تطبيق) و8 عليا (تحليل/تقويم/تركيب). أي إبدال بين دورين يفسد النسبة ويُعلَّم المخرَج للمراجعة.`,
  );
  return lines.join("\n");
}
