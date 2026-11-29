/**
 * ═══════════════════════════════════════════════════════════
 * محرك القواعد الوطنية للتقويم التحصيلي (منقول من Nibras_dz)
 *
 * المصادر الرسمية:
 * - دليل بناء اختبارات مادة التاريخ والجغرافيا في امتحان شهادة
 *   التعليم المتوسط (ديسمبر 2018): بنية الاختبار، تدرج بلوم،
 *   الإجابة النموذجية وشبكة التقويم.
 * - المخططات السنوية لبناء التعلمات (المرجع المنهاجي).
 *
 * التوزيع الرسمي:
 * - 1AM/2AM/3AM: تاريخ 10 + جغرافيا 10 (اختبار واحد ساعة ونصف)
 *   إدماج التاريخ 4ن + إدماج الجغرافيا 4ن (البسيط 6+6)
 * - 4AM/BEM: تاريخ 13 + جغرافيا 7 — إدماج التاريخ 4ن + الجغرافيا 3ن
 * - التربية المدنية: اختبار مستقل 20 نقطة، ساعة واحدة — إدماج 8ن
 * ═══════════════════════════════════════════════════════════
 */

export interface QuestionBlueprint {
  part1Points: number;
  part1MinQuestions: number;
  part1MaxQuestions: number;
  part2Points: number;
  part2IntegrationQuestion: 1;
}

export interface AssessmentRule {
  totalPoints: number;
  durationMin: number;
  durationLabel: string;
  subjectPoints: number;
  blueprint: QuestionBlueprint;
  description: string;
}

/** القواعد الرسمية حسب المستوى والمادة (المادة الواحدة داخل الاختبار) */
const RULES: Record<string, AssessmentRule> = {
  "1AM:التاريخ": { totalPoints: 20, subjectPoints: 10, durationMin: 90, durationLabel: "ساعة ونصف", blueprint: { part1Points: 6, part1MinQuestions: 2, part1MaxQuestions: 3, part2Points: 4, part2IntegrationQuestion: 1 }, description: "التاريخ 10 نقاط داخل اختبار مشترك — إدماج 4ن" },
  "2AM:التاريخ": { totalPoints: 20, subjectPoints: 10, durationMin: 90, durationLabel: "ساعة ونصف", blueprint: { part1Points: 6, part1MinQuestions: 2, part1MaxQuestions: 3, part2Points: 4, part2IntegrationQuestion: 1 }, description: "التاريخ 10 نقاط داخل اختبار مشترك — إدماج 4ن" },
  "3AM:التاريخ": { totalPoints: 20, subjectPoints: 10, durationMin: 90, durationLabel: "ساعة ونصف", blueprint: { part1Points: 6, part1MinQuestions: 2, part1MaxQuestions: 3, part2Points: 4, part2IntegrationQuestion: 1 }, description: "التاريخ 10 نقاط داخل اختبار مشترك — إدماج 4ن" },
  "4AM:التاريخ": { totalPoints: 20, subjectPoints: 13, durationMin: 90, durationLabel: "ساعة ونصف", blueprint: { part1Points: 9, part1MinQuestions: 3, part1MaxQuestions: 4, part2Points: 4, part2IntegrationQuestion: 1 }, description: "التاريخ 13 نقطة (نمط BEM)" },
  "1AM:الجغرافيا": { totalPoints: 20, subjectPoints: 10, durationMin: 90, durationLabel: "ساعة ونصف", blueprint: { part1Points: 6, part1MinQuestions: 2, part1MaxQuestions: 3, part2Points: 4, part2IntegrationQuestion: 1 }, description: "الجغرافيا 10 نقاط داخل اختبار مشترك — إدماج 4ن" },
  "2AM:الجغرافيا": { totalPoints: 20, subjectPoints: 10, durationMin: 90, durationLabel: "ساعة ونصف", blueprint: { part1Points: 6, part1MinQuestions: 2, part1MaxQuestions: 3, part2Points: 4, part2IntegrationQuestion: 1 }, description: "الجغرافيا 10 نقاط داخل اختبار مشترك — إدماج 4ن" },
  "3AM:الجغرافيا": { totalPoints: 20, subjectPoints: 10, durationMin: 90, durationLabel: "ساعة ونصف", blueprint: { part1Points: 6, part1MinQuestions: 2, part1MaxQuestions: 3, part2Points: 4, part2IntegrationQuestion: 1 }, description: "الجغرافيا 10 نقاط داخل اختبار مشترك — إدماج 4ن" },
  "4AM:الجغرافيا": { totalPoints: 20, subjectPoints: 7, durationMin: 90, durationLabel: "ساعة ونصف", blueprint: { part1Points: 4, part1MinQuestions: 2, part1MaxQuestions: 3, part2Points: 3, part2IntegrationQuestion: 1 }, description: "الجغرافيا 7 نقاط (نمط BEM)" },
};

const CIVICS_RULE: AssessmentRule = {
  totalPoints: 20,
  subjectPoints: 20,
  durationMin: 60,
  durationLabel: "ساعة واحدة",
  blueprint: { part1Points: 12, part1MinQuestions: 3, part1MaxQuestions: 5, part2Points: 8, part2IntegrationQuestion: 1 },
  description: "اختبار مستقل 20 نقطة، ساعة واحدة",
};

export function levelShort(level: string | undefined | null): string {
  if (!level) return "";
  /* الصيغة القصيرة أولًا. العيب المرصود (2026-10-17): الدالة كانت تعرف
     الصيغة العربية وحدها، فتمرير "4AM" يُسقطها إلى "" ثم تعود
     getAssessmentRule إلى القاعدة الافتراضية (المدنية 12+8) بدل قاعدة
     4AM (التاريخ 9+4). فتظهر أعطال وهميّة في كل استدعاء يمرّر الصيغة
     القصيرة — وقعتُ فيه بنفسي في اختبار، فأعلنت أربعة أعطال غير موجودة. */
  const short = level.trim().toUpperCase();
  if (/^1AM$/.test(short)) return "1AM";
  if (/^2AM$/.test(short)) return "2AM";
  if (/^3AM$/.test(short)) return "3AM";
  if (/^4AM$/.test(short)) return "4AM";
  if (/الأولى|الاولى/.test(level)) return "1AM";
  if (/الثانية/.test(level)) return "2AM";
  if (/الثالثة/.test(level)) return "3AM";
  if (/الرابعة/.test(level)) return "4AM";
  return "";
}

/** جلب القاعدة الرسمية لمستوى + مادة */
export function getAssessmentRule(level: string, subject: string): AssessmentRule {
  if (/مدني/.test(subject)) return CIVICS_RULE;
  const key = `${levelShort(level)}:${/جغراف/.test(subject) ? "الجغرافيا" : "التاريخ"}`;
  return RULES[key] ?? CIVICS_RULE;
}

/** أنماط الوضعيات البسيطة الرسمية (متكررة في موضوعات BEM — أنماط بنيوية فقط) */
export const SIMPLE_QUESTION_PATTERNS: Record<string, { name: string; description: string; bloom: string }[]> = {
  التاريخ: [
    { name: "تحديد تواريخ", description: "تسمية أحداث بتواريخها (سنة أو تاريخ دقيق)", bloom: "remember" },
    { name: "تعريف مصطلحات", description: "تعريف مصطلحات تاريخية مباشرة بلا سياق", bloom: "remember" },
    { name: "دراسة وثيقة تاريخية", description: "وثيقة تُحلَّل وفق جدول رباعي: طبيعتها، صاحبها، إطارها الزماني والمكاني، مضمونها", bloom: "understand" },
    { name: "تعليل أو موقف", description: "سؤال تعليلي قصير أو إبراز موقف من قضية", bloom: "analyze" },
  ],
  الجغرافيا: [
    { name: "تعريف أو شرح مصطلحات", description: "شرح مصطلحين جغرافيين أو التفريق بينهما", bloom: "understand" },
    { name: "إعداد أو تصنيف", description: "إعداد عناصر أو تصنيفها في فئات", bloom: "apply" },
    { name: "تعليل سببي", description: "إبراز أسباب ظاهرة جغرافية", bloom: "analyze" },
  ],
  "التربية المدنية": [
    { name: "تعريف مصطلحات", description: "تعريف مصطلحات مدنية مباشرة", bloom: "remember" },
    { name: "تصنيف أو مطابقة", description: "وضع عناصر في الخانة المناسبة ضمن جدول", bloom: "understand" },
    { name: "تطبيق قصير بتعليل", description: "وضعية تطبيقية موجزة مع تعليلين", bloom: "apply" },
  ],
};

/** مواصفات صياغة السند الرسمي في الوضعية الإدماجية (دليل 2018) */
export const DOCUMENT_SPECS: Record<string, { type: string; format: string }[]> = {
  التاريخ: [
    { type: "وثيقة تاريخية مكتوبة", format: "نص بأسلوب وثيقة أصلية (رسالة، معاهدة، بلاغ، مذكرات) مع إشارة مصادرية موجزة (الكاتب، التاريخ، المصدر)، 60-120 كلمة" },
    { type: "مقتطف من الكتاب المدرسي", format: "فقرة قصيرة بأسلوب الكتب المدرسية الرسمية مع الإشارة إلى الكتاب" },
    { type: "تواريخ وأحداث معلمية", format: "قائمة تواريخ بأحداث صحيحة من المنهاج مع ما يُطلب إكماله أو ترتيبه" },
  ],
  الجغرافيا: [
    { type: "جدول إحصائي", format: "جدول بأعمدة مرقمة وقيم صحيحة متناسقة من الواقع الجزائري، مع عنوان" },
    { type: "معطيات خريطة", format: "وصف نصي دقيق لمعطيات الخريطة (المفتاح، المناطق) بصيغة «انطلق من الخريطة...»" },
    { type: "نص قانوني", format: "مقتطف بصيغة تشريعية رسمية (اسم القانون، المادة، التاريخ) يعكس مضمونًا جغرافيًا" },
  ],
  "التربية المدنية": [
    { type: "مادة من الدستور", format: "نص بصيغة دستورية رسمية (المادة + مضمونها) بأمانة المضمون دون نسخ حرفي" },
    { type: "نص قانوني", format: "مقتطف من قانون رسمي (الانتخابات، البلدية...) مع رقم القانون وسنته" },
    { type: "تصريح أو موقف", format: "اقتباس قصير منسوب لشخصية وطنية أو هيأة حول موضوع مدني" },
  ],
};

/** شبكة التقويم الرسمية لوضعية الإدماج (كما في مفاتيح BEM) */
export const INTEGRATION_RUBRIC: { name: string; indicators: string }[] = [
  { name: "الملاءمة مع الوضعية", indicators: "فهم التعليمة واحترام مضمونها، الكتابة في حدود عدد الأسطر المطلوب" },
  { name: "استعمال أدوات المادة ومفاهيمها", indicators: "توظيف المصطلحات والمفاهيم المحددة" },
  { name: "الانسجام", indicators: "مقدمة، عرض، خاتمة؛ تسلسل وتراتب الأفكار" },
  { name: "الإتقان والتمييز", indicators: "نظافة الورقة، سلامة اللغة، مقروئية الخط، تجنب التشطيب" },
];

/** بنية الاختبار المشترك (التاريخ والجغرافيا في ورقة واحدة) */
export interface CombinedExamStructure {
  isCombined: boolean;
  subjects: { name: string; rule: AssessmentRule }[];
  totalPoints: number;
  durationMin: number;
  durationLabel: string;
}

/** اختبار التاريخ والجغرافيا مشترك دائمًا (إلا المدنية فمستقلة) */
/**
 * مواد اختبار الفصل: التاريخ أو الجغرافيا → ورقة واحدة تجمع المادتين
 * (مذكرات المادتين معًا مصدر الأسئلة)؛ التربية المدنية ورقة مستقلة.
 */
export function combinedExamSubjects(subject: string): string[] {
  if (/مدني/.test(subject)) return ["التربية المدنية"];
  if (/تاريخ/.test(subject)) return ["التاريخ", "الجغرافيا"];
  if (/جغراف/.test(subject)) return ["الجغرافيا", "التاريخ"];
  return [subject];
}

export function getCombinedExamStructure(level: string, subject: string): CombinedExamStructure {
  if (/مدني/.test(subject)) {
    return {
      isCombined: false,
      subjects: [{ name: "التربية المدنية", rule: CIVICS_RULE }],
      totalPoints: 20,
      durationMin: 60,
      durationLabel: "ساعة واحدة",
    };
  }
  const hist = getAssessmentRule(level, "التاريخ");
  const geo = getAssessmentRule(level, "الجغرافيا");
  return {
    isCombined: true,
    subjects: [
      { name: "التاريخ", rule: hist },
      { name: "الجغرافيا", rule: geo },
    ],
    totalPoints: hist.subjectPoints + geo.subjectPoints,
    durationMin: hist.durationMin,
    durationLabel: hist.durationLabel,
  };
}

/** بناء مواصفة الاختبار التحصيلي الرسمي كنص للمطالبة */
export function buildOfficialExamSpec(input: {
  level: string;
  subject: string;
  segment?: string;
  situations?: string;
}): string {
  const subjectKey = /جغراف/.test(input.subject) ? "الجغرافيا" : /مدني/.test(input.subject) ? "التربية المدنية" : "التاريخ";
  const rule = getAssessmentRule(input.level, input.subject);
  const bp = rule.blueprint;
  const patterns = SIMPLE_QUESTION_PATTERNS[subjectKey] ?? [];
  const docs = DOCUMENT_SPECS[subjectKey] ?? [];

  const combined = getCombinedExamStructure(input.level, input.subject);

  if (combined.isCombined) {
    const hist = combined.subjects[0]!;
    const geo = combined.subjects[1]!;
    const histBp = hist.rule.blueprint;
    const geoBp = geo.rule.blueprint;
    return `## مواصفة الاختبار الرسمي المشترك (دليل 2018) — التاريخ والجغرافيا في ورقة واحدة

### البنية الإلزامية (اختبار واحد يجمع المادتين — المدة: ${combined.durationLabel} — المجموع: ${combined.totalPoints} نقطة):

**الجزء الأول — التاريخ (${hist.rule.subjectPoints} نقاط):**
- وضعيات بسيطة مستقلة (${histBp.part1Points} ن): من ${histBp.part1MinQuestions} إلى ${histBp.part1MaxQuestions} وضعيات متدرجة من الأسهل إلى الأصعب.
- وضعية الإدماج (${histBp.part2Points} ن): وضعية واحدة بسياق + سند + تعليمة + شكل.

**الجزء الثاني — الجغرافيا (${geo.rule.subjectPoints} نقاط):**
- وضعيات بسيطة مستقلة (${geoBp.part1Points} ن): من ${geoBp.part1MinQuestions} إلى ${geoBp.part1MaxQuestions} وضعيات.
- وضعية الإدماج (${geoBp.part2Points} ن): وضعية واحدة بسند.

${input.segment ? `المقطع المستهدف: ${input.segment}` : ""}
${input.situations ? `الوضعيات المنجزة: ${input.situations}` : ""}

### أنماط الوضعيات البسيطة لكل مادة (من موضوعات BEM):
**التاريخ:** ${SIMPLE_QUESTION_PATTERNS["التاريخ"]!.map((p) => p.name).join("، ")}
**الجغرافيا:** ${SIMPLE_QUESTION_PATTERNS["الجغرافيا"]!.map((p) => p.name).join("، ")}

### صياغة السند في الوضعية الإدماجية:
**التاريخ:** ${DOCUMENT_SPECS["التاريخ"]!.map((d) => d.type).join("، ")}
**الجغرافيا:** ${DOCUMENT_SPECS["الجغرافيا"]!.map((d) => d.type).join("، ")}

### شبكة تقويم الوضعية الإدماجية (لكل مادة في مفتاح التصحيح):
${INTEGRATION_RUBRIC.map((r) => `- **${r.name}**: ${r.indicators}`).join("\n")}

### قواعد صارمة:
1. الورقة واحدة تجمع المادتين: أسئلة التاريخ أولًا ثم أسئلة الجغرافيا.
2. لكل سؤال ضع "subject": "التاريخ" أو "الجغرافيا"، و"part": 1 للوضعيات البسيطة و2 لوضعية الإدماج (داخل كل مادة).
3. الوضعيات البسيطة مستقلة تمامًا ومتدرجة الصعوبة.
4. كل وضعية إدماج توظف موارد مقطعها كله بسند رسمي.
5. مجموع نقاط التاريخ ${hist.rule.subjectPoints} بالضبط ومجموع الجغرافيا ${geo.rule.subjectPoints} بالضبط.
6. سؤال «الاختيار من متعدد» (type: "mcq") خياراته كائنات حصرًا: "options": [{"text": "...", "isCorrect": true}, {"text": "...", "isCorrect": false}] — خيار صحيح واحد فقط؛ ممنوع إرسال الخيارات نصوصًا مجردة.
7. سؤال «المطابقة» أزواجه كائنات: "pairs": [{"left": "...", "right": "..."}].`
  }

  return `## مواصفة التقويم التحصيلي الرسمي (دليل 2018) — ${subjectKey}

### البنية الإلزامية:
- **الجزء الأول (${bp.part1Points} نقاط):** من ${bp.part1MinQuestions} إلى ${bp.part1MaxQuestions} وضعيات بسيطة مستقلة بلا سياق سردي، متدرجة من الأسهل إلى الأصعب، مجموع نقاطها ${bp.part1Points} بالضبط.
- **الجزء الثاني — الوضعية الإدماجية (${bp.part2Points} نقاط):** وضعية إدماج واحدة تتضمن: السياق + السند + التعليمة + الشكل (عدد الأسطر).
- مجموع نقاط المادة: ${rule.subjectPoints} — المدة الرسمية للاختبار كاملًا: ${rule.durationLabel}.
${input.segment ? `- المقطع المستهدف: ${input.segment}` : ""}
${input.situations ? `- الوضعيات المنجزة التي يقيسها الاختبار: ${input.situations}` : ""}

### أنماط الوضعيات البسيطة المعتمدة (من موضوعات BEM الرسمية):
${patterns.map((p) => `- **${p.name}**: ${p.description} (بلوم: ${p.bloom})`).join("\n")}

### صياغة السند في الوضعية الإدماجية (اختر نوعًا واحدًا):
${docs.map((d) => `- **${d.type}**: ${d.format}`).join("\n")}

### شبكة تقويم الوضعية الإدماجية (تُدرج في مفتاح التصحيح):
${INTEGRATION_RUBRIC.map((r) => `- **${r.name}**: ${r.indicators}`).join("\n")}

### قواعد صارمة:
1. الوضعيات البسيطة مستقلة تمامًا — لا تجمعها في نص واحد ولا تربطها ببعضها.
2. تدرج الصعوبة إلزامي: ابدأ بالتذكر/الفهم وانتهِ بالتحليل.
3. الوضعية الإدماجية توظف موارد المقطع كله (لا الدرس الأخير فقط).
4. لكل سؤال ضع الحقل "part": 1 للجزء الأول و2 للجزء الثاني.
5. سؤال «الاختيار من متعدد» (type: "mcq") خياراته كائنات حصرًا: "options": [{"text": "...", "isCorrect": true}, {"text": "...", "isCorrect": false}] — خيار صحيح واحد فقط؛ ممنوع إرسال الخيارات نصوصًا مجردة.
6. سؤال «المطابقة» أزواجه كائنات: "pairs": [{"left": "...", "right": "..."}].
5. لا تخرج عن محتوى المقطع/الوضعيات المحددة أعلاه.`;
}

/** الفصل ← المقطع (كل فصل يقابله مقطع واحد) */
export function semesterToSegment(semester: 1 | 2 | 3): number {
  return semester;
}

/** تسميات الفصول */
export const semesterLabels: Record<1 | 2 | 3, string> = {
  1: "الفصل الأول",
  2: "الفصل الثاني",
  3: "الفصل الثالث",
};

/** عنوان ورقة التلميذ كما في النماذج الميدانية: التقويم التحصيلي الثاني في مادة: … */
export function officialExamDisplayTitle(
  subject: string,
  semesterLabel?: string,
  fallback = "",
  opts?: { kind?: "semester" | "quiz"; multi?: boolean },
): string {
  const subj = subject.replace(/^مادة\s*:?\s*/, "").trim();
  if (opts?.kind === "quiz") return subj ? `فرض في مادة: ${subj}` : "فرض في مادة: ........";
  if (opts?.multi && subj) return `التقويم التحصيلي في مادة: ${subj}`;
  const blob = `${semesterLabel ?? ""} ${fallback}`;
  const ord = /الثالث|الفصل الثالث/.test(blob)
    ? "الثالث"
    : /الثاني|الفصل الثاني/.test(blob)
      ? "الثاني"
      : /الأول|الفصل الأول/.test(blob)
        ? "الأول"
        : "........";
  if (subj) return `التقويم التحصيلي ${ord} في مادة: ${subj}`;
  return `التقويم التحصيلي ${ord} في مادة: ........`;
}

/** ترتيب الفصل مكتوبًا — للتوليد من أرقام الفصول (1/2/3) في المحفوظات الحديثة. */
export const semesterOrdinals: Record<1 | 2 | 3, string> = {
  1: "الأول",
  2: "الثاني",
  3: "الثالث",
};

/**
 * عنوان الترويسة المطبوع لورقة التقويم.
 *
 * الخلل الذي يعالجه (ورقة المستخدم 2026-11-25): قالب الطباعة كان يعيد اشتقاق
 * العنوان من `meta.sequence` (اسم الوضعية) بدل العنوان الرسمي المحفوظ، فلا يجد
 * «الأول/الثاني/الثالث» فيهبط إلى نقاط فارغة: «التقويم التحصيلي ........ في مادة».
 *
 * القاعدة: ما حفظه المولّد رسميًّا هو الأصل؛ ولا نعيد الاشتقاق إلا إذا كان
 * المحفوظ اسم وضعية/مقطع (نص بلا رتبة ولا عنوان تقويم). والمصدر الوسط في القالب
 * (`meta.sequence`) لا يُستعمل هنا إطلاقًا لأنه وصف محتوى لا عنوان ورقة.
 */
export function resolvePaperTitle(opts: {
  /** العنوان الرسمي المحفوظ (examMeta.title / paperSettings.examTitle / content.title) */
  officialTitle?: string;
  /** عنوان الورقة المنطوق (للفرود) */
  contentTitle?: string;
  /** وصف الوضعية — لا يصلح عنوانًا، يُستعمل استدلالًا للفصل فقط عند الضرورة */
  sequence?: string;
  /** مقطع/وحدة */
  unit?: string;
  subject?: string;
  /** رقم الفصل إن عُرف (1/2/3) */
  semesterNumber?: number;
  kind?: "semester" | "quiz";
  /** متعدد المقاطع — يُسقط رتبة الفصل */
  multi?: boolean;
}): string {
  const official = (opts.officialTitle ?? "").trim();
  /* المحفوظ يصلح عنوانًا إذا كان عنوان تقويم/فرض، لا اسم وضعية */
  const officialUsable = /تقويم|اختبار|فرض/.test(official) && !/\.\.\.\.\.\.\.\./.test(official);
  if (officialUsable) return official;

  const subject = (opts.subject ?? "").replace(/^مادة\s*:?\s*/, "").trim();
  const subjectPart = subject || "........";
  if (opts.kind === "quiz") return `فرض في مادة: ${subjectPart}`;
  if (opts.multi) return `التقويم التحصيلي في مادة: ${subjectPart}`;

  const blob = `${official} ${opts.contentTitle ?? ""} ${opts.sequence ?? ""} ${opts.unit ?? ""}`;
  const ord =
    (opts.semesterNumber && semesterOrdinals[opts.semesterNumber as 1 | 2 | 3]) ||
    (/الثالث|الفصل الثالث/.test(blob)
      ? "الثالث"
      : /الثاني|الفصل الثاني/.test(blob)
        ? "الثاني"
        : /الأول|الفصل الأول/.test(blob)
          ? "الأول"
          : "");
  /* لا رتبة معروفة: تبقى نقاط الملء مطابقة للنموذج الميداني بدل تلفيق رتبة */
  return ord
    ? `التقويم التحصيلي ${ord} في مادة: ${subjectPart}`
    : `التقويم التحصيلي في مادة: ${subjectPart}`;
}

/**
 * هل يكتب التلميذ إجابته **على الورقة نفسها**؟
 *
 * قرار الأستاذ (tgm158): السنوات الأولى والثانية متوسط تُجيب على نفس ورقة
 * الأسئلة، فتُطبع لها أسطر منقّطة تحت كل وضعية. أما الثالثة والرابعة فتبقيان
 * على ورقة أسئلة + ورقة إجابة/مفتاح منفصلة كما هما.
 *
 * سبب وجودها كدالة واحدة: المسار المطبوع `ExamPaperDocument` كان **يُسقط
 * `answerLines` كليًا** بينما مسار DOCX يطبعه — فيظهر الحقل في المحرّر
 * («أسطر الإجابة») ولا أثر له على الورقة المعروضة أو المطبوعة.
 */
export function answersOnSameSheet(level: string | undefined | null): boolean {
  const short = levelShort(level);
  return short === "1AM" || short === "2AM";
}

/** عدد أسطر الكتابة لسؤال — القاعدة نفسها المعمول بها في DOCX، بلا اختلاف بين المسارين. */
export function answerLineCount(question: {
  type?: string;
  points?: number;
  answerLines?: number;
}): number {
  if (typeof question.answerLines === "number") return Math.max(0, Math.min(20, question.answerLines));
  const points = Number(question.points) || 0;
  if (question.type === "integration") return Math.max(4, Math.min(10, Math.ceil(points * 1.5)));
  return Math.max(1, Math.min(5, Math.ceil(points)));
}

/** هل يحتاج السؤال أسطرًا إضافية؟ (المطابقة والاختيار من متعدد والجداول لها مساحتها) */
export function needsWritingLines(question: {
  type?: string;
  answerTable?: { headers?: unknown[] };
}): boolean {
  if (question.type === "mcq" || question.type === "matching" || question.type === "ordering") return false;
  if (question.answerTable?.headers?.length) return false;
  return true;
}
