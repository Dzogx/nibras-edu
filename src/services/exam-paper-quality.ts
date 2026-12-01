/**
 * طبقة تدقيق جودة أوراق التقويم التحصيلي — المرحلة 1 (رصد فقط).
 *
 * قواعد التصميم الملزمة:
 * 1) **لا استدعاء من أي مسار إنتاج.** هذه الوحدة نقية ولا تُستورد في route.ts.
 *    (اختبار ذاتي يثبت ذلك: exam-paper-quality.wiring.test.ts)
 * 2) **حتمي ≠ تقديري.** الحتمية تعتمد حقولًا منظمة أو مطابقة نصية تامة فقط.
 *    التقديرية تُصدر `review` مع ثقة، ولا تُحتسب في «الرصد الحتمي».
 * 3) **لا كتابة على الورقة.** الدالة تُرجع نتائج ولا تعدّل مدخلاتها.
 * 4) غياب حقل منظم (مثل rubric) **ليس مخالفة** بذاته.
 */
import { evalVerb, BLOOM_LEVEL_NUM, normalizeAr } from "@/services/verb-taxonomy";
import { perRowSplit, withScoringGrid } from "@/services/exam-rubric";
import { combinedExamSubjects, getAssessmentRule } from "@/data/assessment-rules";

export type RuleId =
  | "VE-01"
  | "VE-02"
  | "VE-03"
  | "VE-04"
  | "VE-05"
  | "VE-06"
  | "VE-07"
  | "VE-08"
  | "VE-10"
  | "VE-11"
  | "VE-12"
  | "VE-13";
export type Severity = "blocker" | "high" | "medium" | "low";

export interface PaperSource {
  label?: string;
  text?: string;
  origin?: string;
}

export interface PaperQuestion {
  id?: string;
  subject?: string;
  part?: number;
  type?: string;
  points?: number;
  bloom?: string;
  text?: string;
  instruction?: string;
  context?: string;
  answer?: string;
  document?: string | null;
  sources?: PaperSource[] | null;
  /** معرّف العنصر/الوضعية المصدر — يُستعمل في VE-01 (مطابقة تامة فقط) */
  sourcePackId?: string;
  /** أزواج سؤال التصنيف (VE-13: البنية لا الوسم) */
  pairs?: { left?: string; right?: string }[] | null;
  /** إسناد السؤال إلى عنصر/حقيقة من المذكرة — يُقرأ في VE-02 (معطى نصّي) */
  grounding?: { element?: string; fact?: string; origin?: string } | null;
  meta?: { grounding?: { element?: string; fact?: string; origin?: string } } | null;
}

export interface SegmentRef {
  semester: number;
  subject: string;
  segment: string;
  concepts: string[];
}

export interface SituationRef {
  semester: number;
  subject: string;
  segment: string;
  title: string;
}

export interface PaperContext {
  level?: string;
  subject?: string;
  /** الفصول المطلوبة في طلب التوليد */
  semesters: number[];
  /** المقاطع الرسمية للمستوى/المادة */
  segments?: SegmentRef[];
  /** الوضعيات التي اختارها المولّد فعليًا */
  situations?: SituationRef[];
  /**
   * with-context: الطلب متاح ⇒ فحوص الاتساق حتمية.
   * paper-only: أرشفة ورقة مفردة ⇒ التعدد غير معروف ⇒ تقديرية.
   */
  mode?: "with-context" | "paper-only";
  /**
   * VE-13 (الأدوار البنيوية 4م) اختيارية: لا تُفعَّل إلا حين يكون الطلب
   * نفسه يفرض الأدوار (مسار التوليد `semester-exam`). الافتراضي صامت حتى
   * لا تُحاكم أوراق مُؤرشفة قديمة أو أوراق اختبارات بنقودها الخاصة.
   */
  expectStructuralRoles?: boolean;
  /**
   * VE-05 (شبكة التصحيح): القاعدة اختيارية. حين يفرض مسار التوليد شبكة
   * رقمية (`exam-rubric`) تُقاس الشبكة المولَّدة، وغيابها يُرصد كـ«لا سلم
   * في الورقة»؛ وبلا هذا العلم يبقى الغياب تحسينًا مقترحًا لا مخالفة.
   */
  expectScoringGrid?: boolean;
  /**
   * VE-04 (المهمة المعرفية): تختار القياس الدقيق — أفعال الكلمة الأولى في
   * التعليمة لا الرموز المطابقة داخل الكلمات. مسار التوليد يفوّضها، فيسكت
   * عن الأسئلة السليمة (كانت تُنذَر بفارق 5 في «عرّف المصطلحين بدقة»).
   * الافتراضي `false` كي لا تتغيّر أحكام الأوراق المؤرشفة.
   */
  verbLevelFromText?: boolean;
}

export interface Paper {
  kind?: string;
  title?: string;
  questions: PaperQuestion[];
  durationMin?: number;
  totalPoints?: number;
  examMeta?: {
    level?: string;
    subject?: string;
    unit?: string;
    sequence?: string;
    semesterNumber?: number | null;
    durationMin?: number;
  };
  blueprint?: {
    concepts?: string[];
    rule?: {
      part1Points?: number;
      part2Points?: number;
      blueprint?: { part1Points?: number; part2Points?: number };
    };
  };
  provenance?: {
    matchingStatus?: string;
    sourceTitle?: string;
    sourceLocation?: string;
    confidence?: number;
  };
  sourceNote?: string;
  paperSettings?: { examTitle?: string };
}

export interface PaperFinding {
  ruleId: RuleId;
  kind: "issue" | "review";
  severity: Severity;
  confidence: number;
  questionIndex?: number;
  message: string;
  evidence: string;
  humanReview: boolean;
}

export interface RuleCheck {
  ruleId: RuleId;
  deterministic: boolean;
  pass: boolean | null;
  note: string;
}

export interface QualityReport {
  findings: PaperFinding[];
  checks: RuleCheck[];
  /**
   * مراجعة بشرية واجبة — تُضبط حين يوجد عيب جوهري (severity=high)
   * أو حين يتعذّر الفحص الحتمي. الغرض: ألا يمرّ عيبٌ جوهري بوصفه
   * «درجة 100»، وهو ما حدث فعلًا قبل 2026-10-17.
   * لا تُضبط لأعطال التحسين (low) — تلك اقتراحات لا توقف الاعتماد.
   */
  requiresHumanReview: boolean;
  /** أعطال جوهرية بعينها أوجبت المراجعة */
  blockingFindings: string[];
}

const AR_DIGITS = /[٠-٩]/g;
function toLatinDigits(s: string): string {
  return s.replace(AR_DIGITS, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

function isIntegration(q: PaperQuestion): boolean {
  return q.type === "integration" || q.part === 2;
}

function pointsOf(q: PaperQuestion): number {
  const n = Number(q.points);
  return Number.isFinite(n) ? n : 0;
}

/**
 * اختصار نص لرسالة تشخيصية.
 * العيب (2026-10-17): كان يقصّ في وسط الكلمة، فينتج «…مادة: الت…» —
 * وهو أصل الصورة المشوّهة «الت التربية المدنية». رسالة تحقق مشوّهة
 * تُضلّل الأستاذ بقدر ما يُضلّله عيب في الورقة.
 * القاعدة: ننسحب إلى آخر حدّ كلمة، ولا نقطع كلمة أبدًا.
 */
export function clip(s: string | undefined, max = 160): string {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const room = max - 1; // مكان علامة القطع
  const cut = t.slice(0, room);
  const lastSpace = cut.lastIndexOf(" ");
  /* كلمة كاملة قبل السقف. إن لم توجد مسافة أصلًا فلا كلمة كاملة ممكنة،
     ولا نُخرج جزء كلمة: نعطي الكلمة الأولى وحدها. */
  const whole = lastSpace > 0 ? cut.slice(0, lastSpace) : (t.split(" ")[0] ?? cut);
  const base = whole;
  return `${base.trimEnd().replace(/[،؛:\-–—]+$/, "").trim()}…`;
}

function sumBy<T>(items: T[], pick: (item: T) => number): number {
  return items.reduce((n, item) => n + pick(item), 0);
}

/* ============================================================
 * VE-11 — مواد الطلب مقابل مواد الورقة (حتمية)
 * العيب المرصود (ورقة 45656c46): طُلب «التاريخ والجغرافيا» فجاءت الورقة
 * تاريخًا محضًا، ولم يرصد التدقيق غياب الجغرافيا أصلًا لأن VE-06أ يفحص
 * المواد **الحاضرة** فقط. المادة الغائبة تمامًا لا يراها فحصُ الكتل.
 * ============================================================ */
function ve11(paper: Paper, ctx: PaperContext): { check: RuleCheck; findings: PaperFinding[] } {
  const level = ctx.level ?? paper.examMeta?.level ?? "";
  const requested = ctx.subject ? combinedExamSubjects(ctx.subject) : [];
  if (!ctx.subject || requested.length < 2) {
    return {
      check: { ruleId: "VE-11", deterministic: true, pass: null, note: "مادة واحدة — لا فحص تعدد" },
      findings: [],
    };
  }
  const present = new Set(paper.questions.map((q) => (q.subject ?? "").trim()).filter(Boolean));
  const missing = requested.filter((r) => !present.has(r));
  const findings: PaperFinding[] = missing.map((m) => ({
    ruleId: "VE-11" as const,
    kind: "issue" as const,
    severity: "high" as const,
    confidence: 1,
    message: `المادة «${m}» مطلوبة في الورقة ولا سؤال لها — الورقة أحادية المادة`,
    evidence: `ctx.subject = "${ctx.subject}" ⇒ المطلوب [${requested.join(", ")}] · موجود [${[...present].join(", ")}]${level ? ` · level = ${level}` : ""}`,
    humanReview: true,
  }));
  return {
    check: {
      ruleId: "VE-11",
      deterministic: true,
      pass: findings.length === 0,
      note:
        findings.length === 0
          ? `كل مواد الطلب حاضرة (${requested.join(" · ")})`
          : `مواد غائبة: ${missing.join(" · ")}`,
    },
    findings,
  };
}

/* ============================================================
 * VE-12 — مجموع النقاط المعلن في الترويسة (حتمية)
 * الورقة تعلن «المجموع: 20» وتوزّع في أسئلتها 17 ⇒ تناقض يراه التلميذ
 * قبل الأستاذ. لم يكن مفحوصًا.
 * ============================================================ */
function ve12(paper: Paper): { check: RuleCheck; findings: PaperFinding[] } {
  const declared = paper.totalPoints;
  if (typeof declared !== "number" || !Number.isFinite(declared)) {
    return {
      check: { ruleId: "VE-12", deterministic: true, pass: null, note: "لا مجموع معلن — لا فحص" },
      findings: [],
    };
  }
  const actual = sumBy(paper.questions, pointsOf);
  if (Math.abs(actual - declared) < 1e-9) {
    return {
      check: { ruleId: "VE-12", deterministic: true, pass: true, note: `المجموع مطابق (${actual})` },
      findings: [],
    };
  }
  return {
    check: { ruleId: "VE-12", deterministic: true, pass: false, note: `المعلن ${declared} · الموزَّع ${actual}` },
    findings: [
      {
        ruleId: "VE-12",
        kind: "issue",
        severity: "high",
        confidence: 1,
        message: `مجموع النقاط الموزَّعة ${actual} لا يطابق المعلن ${declared} في الترويسة`,
        evidence: `sum(questions.points) = ${actual} · paper.totalPoints = ${declared}`,
        humanReview: true,
      },
    ],
  };
}

/* ============================================================
 * VE-06أ — كتلة العلامات لكل مادة على حدة (حتمية)
 * القاعدة الرسمية تُقرأ من getAssessmentRule(level, subject) لكل مادة،
 * لا من blueprint.rule الذي يحمل قاعدة مادة واحدة فقط.
 * ============================================================ */
function ve06a(paper: Paper, ctx: PaperContext): { check: RuleCheck; findings: PaperFinding[] } {
  const level = ctx.level ?? paper.examMeta?.level ?? "";
  if (!level) {
    return { check: { ruleId: "VE-06", deterministic: true, pass: null, note: "لا مستوى — لا فحص" }, findings: [] };
  }
  const subjects = [...new Set(paper.questions.map((q) => q.subject ?? ""))].filter(Boolean);
  const findings: PaperFinding[] = [];
  const rows: string[] = [];
  for (const subject of subjects) {
    const rule = getAssessmentRule(level, subject);
    const want1 = rule.blueprint.part1Points;
    const want2 = rule.blueprint.part2Points;
    const mine = paper.questions.filter((q) => (q.subject ?? "") === subject);
    const simple = sumBy(mine.filter((q) => !isIntegration(q)), pointsOf);
    const integ = sumBy(mine.filter(isIntegration), pointsOf);
    rows.push(`${subject}: بسيط ${simple}/${want1} · إدماج ${integ}/${want2}`);
    if (simple !== want1) {
      findings.push({
        ruleId: "VE-06",
        kind: "issue",
        severity: "high",
        confidence: 1,
        message: `«${subject}»: مجموع الوضعيات البسيطة ${simple} والمقرر ${want1}`,
        evidence: `questions(${subject}, part=1).points = ${simple} · getAssessmentRule(${level}, ${subject}).blueprint.part1Points = ${want1}`,
        humanReview: false,
      });
    }
    if (integ !== want2) {
      findings.push({
        ruleId: "VE-06",
        kind: "issue",
        severity: "high",
        confidence: 1,
        message: `«${subject}»: مجموع الوضعيات الإدماجية ${integ} والمقرر ${want2}`,
        evidence: `questions(${subject}, part=2).points = ${integ} · part2Points = ${want2}`,
        humanReview: false,
      });
    }
  }
  const pass = findings.length === 0;
  return {
    check: {
      ruleId: "VE-06",
      deterministic: true,
      pass,
      note: pass ? `كتلة النقاط سليمة — ${rows.join(" | ")}` : `اختلال كتلة النقاط — ${rows.join(" | ")}`,
    },
    findings,
  };
}

/* ============================================================
 * VE-07أ — اتساق الترويسة مع طلب التوليد (حتمية بوضع with-context)
 * دلالة semesterNumber: رقم الفصل الأحادي؛ غيابه عند التعدد صحيح.
 * ============================================================ */
function ve07a(paper: Paper, ctx: PaperContext): { check: RuleCheck; findings: PaperFinding[] } {
  const findings: PaperFinding[] = [];
  const multi = (ctx.semesters?.length ?? 0) > 1;
  const mode = ctx.mode ?? "with-context";
  const unit = paper.examMeta?.unit ?? "";
  const title = paper.paperSettings?.examTitle ?? paper.title ?? "";
  const hasSingleSegmentClaim = /^مقطع\s+.+$/.test(unit.trim());
  const hasOrdinalTitle = /(الأول|الثاني|الثالث)/.test(title) && /تقويم|اختبار|فرض/.test(title);

  if (mode === "paper-only") {
    if (hasSingleSegmentClaim && hasOrdinalTitle === false) {
      return {
        check: { ruleId: "VE-07", deterministic: false, pass: null, note: "أرشفة: التعدد غير معروف — كشف تقديري" },
        findings: [],
      };
    }
    return { check: { ruleId: "VE-07", deterministic: false, pass: null, note: "أرشفة: لا فحص حتمي" }, findings: [] };
  }

  if (multi && hasSingleSegmentClaim) {
    findings.push({
      ruleId: "VE-07",
      kind: "issue",
      severity: "medium",
      confidence: 1,
      message: `الطلب متعدد المقاطع و«examMeta.unit» يعلن مقطعًا واحدًا: «${unit}»`,
      evidence: `examMeta.unit = "${unit}"`,
      humanReview: false,
    });
  }
  if (multi && paper.examMeta?.semesterNumber !== undefined && paper.examMeta?.semesterNumber !== null) {
    findings.push({
      ruleId: "VE-07",
      kind: "issue",
      severity: "low",
      confidence: 1,
      message: `الطلب متعدد المقاطع و«semesterNumber» حاضر (${paper.examMeta.semesterNumber}) — يجب أن يغيب`,
      evidence: `examMeta.semesterNumber = ${paper.examMeta.semesterNumber}`,
      humanReview: false,
    });
  }
  if (multi && hasOrdinalTitle) {
    findings.push({
      ruleId: "VE-07",
      kind: "issue",
      severity: "medium",
      confidence: 1,
      message: `عنوان الورقة يحمل رتبة فصل مع طلب متعدد المقاطع: «${clip(title)}»`,
      evidence: `paperSettings.examTitle = "${clip(title)}"`,
      humanReview: false,
    });
  }
  const pass = findings.length === 0;
  return {
    check: {
      ruleId: "VE-07",
      deterministic: true,
      pass,
      note: pass ? "ترويسة متسقة مع طلب التوليد" : `${findings.length} اختلال في الترويسة`,
    },
    findings,
  };
}

/* ============================================================
 * VE-07ب — اتساق المخطط مع المقاطع المطلوبة (حتمية: مطابقة تامة)
 * ============================================================ */
function ve07b(paper: Paper, ctx: PaperContext): { check: RuleCheck; findings: PaperFinding[] } {
  const segments = ctx.segments ?? [];
  const required = segments.filter((s) => (ctx.semesters ?? []).includes(s.semester));
  if (required.length === 0) {
    return { check: { ruleId: "VE-07", deterministic: true, pass: null, note: "لا مقاطع مرجعية — لا فحص" }, findings: [] };
  }
  /* غياب blueprint تمامًا ≠ blueprint بلا مفاهيم: لا حكم على ما لم يولّده المولّد */
  if (!paper.blueprint || !Array.isArray(paper.blueprint.concepts)) {
    return { check: { ruleId: "VE-07", deterministic: true, pass: null, note: "لا مخطط (blueprint) — لا فحص" }, findings: [] };
  }
  const concepts = new Set(paper.blueprint.concepts.map((c) => c.trim()));
  const missing = required.filter((seg) => !seg.concepts.some((c) => concepts.has(c.trim())));
  const findings: PaperFinding[] = missing.map((seg) => ({
    ruleId: "VE-07" as const,
    kind: "issue" as const,
    severity: "high" as const,
    confidence: 1,
    message: `المخطط (blueprint.concepts) لا يحوي أي مفهوم من المقطع المطلوب «${seg.segment}» (${seg.subject})`,
    evidence: `blueprint.concepts = [${[...concepts].join(" · ")}]`,
    humanReview: false,
  }));
  return {
    check: {
      ruleId: "VE-07",
      deterministic: true,
      pass: findings.length === 0,
      note: findings.length === 0 ? "المخطط يغطي كل مقطع مطلوب" : `مقاطع غائبة: ${missing.map((m) => m.segment).join(" · ")}`,
    },
    findings,
  };
}

/* ============================================================
 * VE-07ج — اتساق sourceNote / sourceLocation مع المقاطع (حتمية)
 * ============================================================ */
function ve07c(paper: Paper, ctx: PaperContext): { check: RuleCheck; findings: PaperFinding[] } {
  const multi = (ctx.semesters?.length ?? 0) > 1;
  if (!multi || (ctx.mode ?? "with-context") === "paper-only") {
    return { check: { ruleId: "VE-07", deterministic: true, pass: null, note: "غير متعدد — لا فحص" }, findings: [] };
  }
  const segmentNames = [...new Set((ctx.segments ?? []).map((s) => s.segment))].filter(Boolean);
  const fields: { name: string; value: string }[] = [
    { name: "sourceNote", value: paper.sourceNote ?? "" },
    { name: "provenance.sourceLocation", value: paper.provenance?.sourceLocation ?? "" },
  ];
  const findings: PaperFinding[] = [];
  for (const field of fields) {
    const hit = segmentNames.find((name) => name && field.value.includes(name));
    if (hit) {
      findings.push({
        ruleId: "VE-07",
        kind: "issue",
        severity: "medium",
        confidence: 1,
        message: `«${field.name}» يعلن مقطعًا واحدًا («${hit}») لورقة من مقاطع متعددة — وهذا يُطبع في Word`,
        evidence: `${field.name} = "${clip(field.value)}"`,
        humanReview: false,
      });
    }
  }
  return {
    check: {
      ruleId: "VE-07",
      deterministic: true,
      pass: findings.length === 0,
      note: findings.length === 0 ? "sourceNote متسق" : "sourceNote يعلن مقطعًا واحدًا",
    },
    findings,
  };
}

/* ============================================================
 * VE-08أ — ادعاء مصدر عند unmatched (حتمية: حقول منظمة)
 * ============================================================ */
function ve08a(paper: Paper): { check: RuleCheck; findings: PaperFinding[] } {
  const status = (paper.provenance?.matchingStatus ?? "").trim();
  const title = (paper.provenance?.sourceTitle ?? "").trim();
  if (!status) {
    return { check: { ruleId: "VE-08", deterministic: true, pass: null, note: "لا حالة مطابقة — لا فحص" }, findings: [] };
  }
  if (status === "unmatched" && title) {
    return {
      check: { ruleId: "VE-08", deterministic: true, pass: false, note: "sourceTitle حاضر مع unmatched" },
      findings: [
        {
          ruleId: "VE-08",
          kind: "issue",
          severity: "medium",
          confidence: 1,
          message: "حقل مصدر محدد محفوظ مع حالة «غير مطابق» — يُفرَّغ أو يُوسم كاقتراح غير متحقق",
          evidence: `provenance = { matchingStatus: "unmatched", sourceTitle: "${clip(title)}" }`,
          humanReview: false,
        },
      ],
    };
  }
  return { check: { ruleId: "VE-08", deterministic: true, pass: true, note: `حالة المصدر: ${status}` }, findings: [] };
}

/* ============================================================
 * VE-01أ — تغطية المقاطع في اختيار الوضعيات (حتمية: حقول منظمة)
 * ============================================================ */
function ve01a(ctx: PaperContext): { check: RuleCheck; findings: PaperFinding[] } {
  const situations = ctx.situations ?? [];
  const wanted = ctx.semesters ?? [];
  if (!situations.length || wanted.length < 2) {
    return { check: { ruleId: "VE-01", deterministic: true, pass: null, note: "لا وضعيات مرجعية — لا فحص" }, findings: [] };
  }
  const missing = wanted.filter((n) => !situations.some((s) => s.semester === n));
  const findings: PaperFinding[] = missing.map((n) => ({
    ruleId: "VE-01" as const,
    kind: "issue" as const,
    severity: "high" as const,
    confidence: 1,
    message: `لا وضعية مختارة من المقطع المطلوب رقم ${n} — الطلب متعدد المقاطع`,
    evidence: `situations.semester = [${[...new Set(situations.map((s) => s.semester))].join(",")}] مقابل المطلوب [${wanted.join(",")}]`,
    humanReview: false,
  }));
  return {
    check: {
      ruleId: "VE-01",
      deterministic: true,
      pass: findings.length === 0,
      note: findings.length === 0 ? "الوضعيات تغطي كل مقطع مطلوب" : `مقاطع بلا وضعيات: ${missing.join(", ")}`,
    },
    findings,
  };
}

/* ============================================================
 * VE-01ج — تغطية الأسئلة للمقاطع (مطابقة تامة؛ تقديرية في الغموض)
 * ============================================================ */
function ve01c(paper: Paper, ctx: PaperContext): { check: RuleCheck; findings: PaperFinding[] } {
  const segments = ctx.segments ?? [];
  const wanted = ctx.semesters ?? [];
  if (!segments.length || wanted.length < 2) {
    return { check: { ruleId: "VE-01", deterministic: false, pass: null, note: "لا مقاطع — لا فحص" }, findings: [] };
  }
  /* خريطة: sourcePackId → مقطع (مطابقة تامة مع اسم المقطع أو أحد مفاهيمه) */
  const segmentOfQuestion = new Map<number, string>();
  paper.questions.forEach((q, index) => {
    const key = (q.sourcePackId ?? "").trim();
    if (!key) return;
    const seg = segments.find((s) => s.segment.trim() === key || s.concepts.some((c) => c.trim() === key));
    if (seg) segmentOfQuestion.set(index, seg.segment);
  });
  const coveredSegments = new Set(segmentOfQuestion.values());
  const requiredSegments = segments.filter((s) => wanted.includes(s.semester));
  const uncovered = requiredSegments.filter((s) => !coveredSegments.has(s.segment));
  if (uncovered.length === 0) {
    return { check: { ruleId: "VE-01", deterministic: false, pass: true, note: "كل مقطع مطلوب يمثله سؤال" }, findings: [] };
  }
  /* لا نُصدر «مانعًا»: الطلبات الإدماجية قد تخدم مقطعين بمفهوم مشترك */
  return {
    check: {
      ruleId: "VE-01",
      deterministic: false,
      pass: false,
      note: `مقاطع بلا سؤال مباشر: ${uncovered.map((u) => u.segment).join(" · ")}`,
    },
    findings: [
      {
        ruleId: "VE-01",
        kind: "review",
        severity: "medium",
        confidence: 0.6,
        message: `المقاطع التالية لم تُطابق أي سؤال مباشرة: ${uncovered.map((u) => `«${u.segment}»`).join("، ")} — قد يخدمها الإدماجي أو قد تكون غائبة (مراجعة بشرية)`,
        evidence: `sourcePackId للأسئلة = [${paper.questions.map((q) => q.sourcePackId ?? "—").join(", ")}]`,
        humanReview: true,
      },
    ],
  };
}

/* ============================================================
 * VE-02 — إحالة إلى سند غير مرفق (تقديرية: تصنيف لغوي + حارس منظم)
 * ============================================================ */
const REFERENCE_NOUN =
  /(مضمون|مقتطف|نص الوثيقه|نص الرساله|السند|الجدول|الخريطه|البيان|الرساله)/;
/** رابط إحالة صريح إلى مضمون مادة (لا مجرّد ذكر) */
const CONTENT_LINK = /(انطلاقا من|اعتمادا على|وفق|من مضمون|من نص|اقرا|حلل|استخرج|ادرس)/;
/* «من مضمون الدرس» استدعاء مكتسب لا إحالة إلى وثيقة مرفقة (قِيس: إنذار
   VE-02 كاذب على «اذكر ثلاثة عناصر من مضمون الدرس كما وردت»). */
const RECALL_MARKER = /(مكتسباتك|درست|تذكر|تذكّر|تعلمت|حفظت|مما درسته|من مضمون الدرس|من الدرس)/;
/** ملفوظ يحدد وثيقة بعينها أو نوعها */
const MATERIAL_INSTANCE = /(رساله|بيان|معاهده|خطبه|مقتطف|وثيقه|السند\s*\d)/;

function ve02(paper: Paper): { findings: PaperFinding[] } {
  const findings: PaperFinding[] = [];
  paper.questions.forEach((q, index) => {
    const instruction = q.instruction ?? "";
    const flat = normalizeAr(`${instruction} ${q.text ?? ""}`);
    if (!instruction.trim()) return;
    if (RECALL_MARKER.test(flat)) return;
    const hasMaterial = REFERENCE_NOUN.test(flat) && MATERIAL_INSTANCE.test(flat);
    if (!hasMaterial) return;
    const hasAttachment = (q.sources?.length ?? 0) > 0 || Boolean((q.document ?? "").trim());
    if (hasAttachment) return;
    /* ═══ استثناء «الاقتباس من المذكرة» ═══
       سؤال صح/خطأ أو اختيار يحمل **عبارة واردة نصًّا** من مذكرات الأستاذ
       («…والسندات صنف الوثائق…») لا يُطالب بسند مرفق: المادة نفسها هي
       المعطى. كان يُنذَر VE-02 «غير قابل للحل» على سؤال قابل للحل تمامًا.
       الشرط موضوعي: وجود معطى مسنَد في السؤال (`grounding.fact`) يطابق
       نصًّا موثّقًا، والسؤال من نمط «حكم على عبارة» لا «حلّل وثيقة». */
    const grounded = Boolean(q.grounding?.fact ?? q.meta?.grounding?.fact);
    const judgeOnly = !CONTENT_LINK.test(normalizeAr(instruction));
    if (grounded && judgeOnly) return;
    /* درجة أولى: رابط صريح إلى المضمون ⇒ السؤال غير قابل للحل بلا مرفق */
    const explicit = CONTENT_LINK.test(normalizeAr(instruction));
    const hit = flat.match(MATERIAL_INSTANCE)?.[0] ?? "";
    findings.push({
      ruleId: "VE-02",
      kind: "review",
      severity: explicit ? "blocker" : "medium",
      confidence: explicit ? 0.8 : 0.5,
      questionIndex: index,
      message: explicit
        ? `سؤال ${index + 1}: التعليمة تُحيل صراحةً إلى مضمون «${hit}» ولا سند مرفق — غير قابل للحل كما هو`
        : `سؤال ${index + 1}: ذكر «${hit}» مع متطلب قائم عليه بلا سند مرفق — قد يكون مكتسبًا سابقًا (مراجعة بشرية)`,
      evidence: `instruction = "${clip(instruction)}" · sources = ${q.sources?.length ?? 0} · document = ${q.document ? "موجود" : "غائب"}`,
      humanReview: true,
    });
  });
  return { findings };
}

/* ============================================================
 * VE-03 — كفاية المعطى/السند (تقديرية صريحة)
 * ============================================================ */
/**
 * VE-03 — كفاية السند: **لا تُقيَّم آليًا.**
 * قرار تصميمي (بناءً على تصحيح الأستاذ): التداخل المعجمي أو الدلالي لا يُثبت
 * الكفاية ولا نقيضها. تُعرض للمراجعة البشرية كمعاينة، بلا أي نتيجة.
 */
function ve03(paper: Paper): { check: RuleCheck; findings: PaperFinding[] } {
  const integ = paper.questions.filter(isIntegration);
  return {
    check: {
      ruleId: "VE-03",
      deterministic: false,
      pass: null,
      note: `كفاية السند لا تُقيَّم آليًا — ${integ.length} وضعية إدماجية معروضة للمراجعة البشرية`,
    },
    findings: [],
  };
}

/* ============================================================
 * VE-04 — المهمة المعرفية (تقديرية؛ الفعل قرينة لا حكم)
 * ============================================================ */
function ve04(paper: Paper, ctx: PaperContext): { findings: PaperFinding[] } {
  const findings: PaperFinding[] = [];
  paper.questions.forEach((q, index) => {
    const declared = BLOOM_LEVEL_NUM[q.bloom ?? ""];
    if (!declared) return;
    const verdict = evalVerb(q.instruction ?? "");
    if (!verdict.level) return;
    /* ═══ إصلاح tgm155: مستوى المطلب من التعليمة نفسها، لا من الرموز ═══
       كان الجمع يمرّر كل رمز مكتشَف إلى `evalVerb` من جديد، وهي تقارن
       بالبداية (`startsWith`) ⇒ أي ثلاثي عربي يطابق فعلًا:
         «فقرة» → «فق» → التركيب · «علّل» → «عل» → التحليل ·
         (حق/واجب/قيمة) → «قيمة» → التقويم · «بأسلوبك» → «رح» → التقويم.
       فأُبلغ عن أسئلة سليمة أن وسمها «أدنى من المطلب بفارق 5» — إنذار كاذب
       يُفقد ورقة المراجعة قيمتها. الآن `verdict.level` (أول فعل إجرائي
       مطابق، من مسح التعليمة نفسها) وهو المصدر ذاته في `verbBloomSpan`.
       ولا يُبلَّغ إلا بفارق مستويين أو أكثر، والوسم الأعلى ليس خطأً. */
    /* مساران:
       • الافتراضي (كما كان): أعلى رمز مكتشَف — يبقى لأحكام الأرشيف والاختبارات
         القائمة، وفيه إنذارات كاذبة معروفة (التعليق أعلاه).
       • الدقيق (بتفويض صريح `verbLevelFromText`): أفعال الكلمة الأولى وحدها،
         وهو ما يستعمله مسار التوليد. */
    let highest = verdict.level;
    if (ctx.verbLevelFromText === true) {
      highest = verdict.strictLevel ?? verdict.level;
    } else {
      const levels = verdict.verbs
        .map((v) => BLOOM_LEVEL_NUM[evalVerb(v).family ?? ""] ?? 0)
        .filter((n) => n > 0);
      highest = Math.max(verdict.level, ...levels);
    }
    if (highest - declared < 2) return;
    findings.push({
      ruleId: "VE-04",
      kind: "review",
      severity: "medium",
      confidence: 0.55,
      questionIndex: index,
      /* الصياغة القديمة محفوظة حرفيًا: ورقة مراجعة الأستاذ واختبار الميدان
         (exam-paper-quality.field-civics-1am) تبحث عن «فارق 4». */
      message: `سؤال ${index + 1}: الوسم «${q.bloom}» أدنى من مطلب التعليمة بفارق ${highest - declared} — راجع الوسم أو الصياغة`,
      evidence: `${verdict.note} · مطلب التعليمة = ${highest} · bloom المعلن = ${declared}`,
      humanReview: true,
    });
  });
  return { findings };
}

/* ============================================================
 * VE-05 — سلم التنقيط (تقديرية؛ الغياب تحسين لا مخالفة)
 * ============================================================ */
function rubricPoints(answer: string): number[] {
  const out: number[] = [];
  const latin = toLatinDigits(answer);
  /* بلا \b: حدود الكلمة في JS لا ترتبط بالحروف العربية */
  const re = /(\d+(?:[.,]\d+)?)\s*(?:نقطة|نقطه|ن)(?![\u0621-\u064A])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(latin)) !== null) {
    const v = Number(m[1]!.replace(",", "."));
    if (Number.isFinite(v) && v > 0 && v <= 20) out.push(v);
  }
  return out;
}

/* شبكة التصحيح صارت وحدة مستقلة (tgm155): `exam-rubric` — يقرأها المولّد
   ليطبعها، ويقرأها هذا المدقّق ليتحقق من مجموعها. لا نسختين للتوزيع. */

function ve05(paper: Paper, ctx: PaperContext): { findings: PaperFinding[] } {
  const findings: PaperFinding[] = [];
  const withoutRubric: number[] = [];
  paper.questions.forEach((q, index) => {
    /* ═══ قاعدة «السلم المحسوب» (tgm155) — اختيارية بطلب صريح ═══
       `ctx.expectScoringGrid`: طلب التوليد يفرض شبكة تصحيح رقمية (مسار
       `demo-engine`/الاختبار)، فتُقاس الشبكة التي يولّدها المحرّك لا غياب
       الكتابة اليدوية. بلا هذا العلم تبقى القاعدة كما كانت: الغياب تحسين
       مقترح — أوراق الأستاذ الحرة لا تُحاكم على سلم لم يكتبه. */
    /* سؤال المطابقة: شبكته **سطر الصفوف** لا معايير التصحيح العامة. كان
       المدقّق يقيس الشبكة العامة (وهي لا تُطبع في الجدول)، فيرى «0.67» أوّلًا
       ويُعلن خللًا في 25 جدولًا سليمًا. الشبكة تُبنى من العلامة وعدد الصفوف
       بنفس دالة المولّد، ولا نسخة ثانية للتوزيع. */
    const rows = (q.pairs ?? []).filter((p) => (p.left ?? "").trim() && (p.right ?? "").trim()).length;
    const answer =
      q.type === "matching" && rows >= 3 && (q.points ?? 0) > 0
        ? perRowSplit(Number(q.points), rows) ?? withScoringGrid(q.answer ?? "", q)
        : ctx.expectScoringGrid
          ? withScoringGrid(q.answer ?? "", q)
          : (q.answer ?? "");
    const nums = rubricPoints(answer);
    if (nums.length === 0) {
      withoutRubric.push(index);
      return;
    }
    const pts = pointsOf(q);
    /* ═══ سلم المطابقة: قيمة **الصفّ** لا مجموع القيم ═══
       الجدول يُسند لكل صفّ قيمة، فمجموع الأرقام المكتوبة (القيمة + المجموع)
       ليس هو السلم. تُقاس القاعدة الصحيحة: قيمة الصفّ × عدد الصفوف = العلامة.
       قبل ذلك كان المدقّق يجمع [0.67 + 2] فيُعلن خللًا في جدول سليم. */
    const perRow = answer.match(/([\d.,]+)\s*ن لكل مطابقة/);
    const rowCount = (q.pairs ?? []).filter((p) => (p.left ?? "").trim() && (p.right ?? "").trim()).length;
    if (perRow && rowCount >= 3) {
      const unit = Number(perRow[1]!.replace(",", "."));
      const target = Number(answer.match(/مجموعها ([\d.,]+)/)?.[1]?.replace(",", ".") ?? pts);
      const computed = Math.round(unit * rowCount * 100) / 100;
      if (pts > 0 && Math.abs(computed - Math.min(target, pts)) > 0.011) {
        findings.push({
          ruleId: "VE-05",
          kind: "issue",
          severity: "high",
          confidence: 0.9,
          questionIndex: index,
          message: `سؤال ${index + 1}: سلم المطابقة ${unit} × ${rowCount} صفًّا = ${computed} لا يساوي علامة السؤال ${pts}`,
          evidence: `answer: «${perRow[0]}» مقابل points = ${pts}`,
          humanReview: true,
        });
      }
      return;
    }
    const total = nums.reduce((a, b) => a + b, 0);
    /* الخطأ الحسابي فقط هو الحتمي؛ ويُبلَّغ لكل سؤال */
    if (pts > 0 && Math.abs(total - pts) > 0.001) {
      findings.push({
        ruleId: "VE-05",
        kind: "issue",
        severity: "high",
        confidence: 0.9,
        questionIndex: index,
        message: `سؤال ${index + 1}: مجموع سلم التنقيط ${total} لا يساوي علامة السؤال ${pts}`,
        evidence: `answer يحتوي [${nums.join(" + ")}] = ${total} مقابل points = ${pts}`,
        humanReview: true,
      });
    }
  });
  /* غياب السلم = تحسين مقترح، ويُجمَّع في نتيجة واحدة (لا ضجيج لكل سؤال) */
  if (withoutRubric.length > 0) {
    findings.push({
      ruleId: "VE-05",
      kind: "review",
      severity: "low",
      confidence: 0.5,
      message: `${withoutRubric.length} سؤالًا بلا سلم تنقيط رقمي — تحسين مقترح لا مخالفة`,
      evidence: `الأسئلة: ${withoutRubric.map((i) => i + 1).join(", ")}`,
      humanReview: true,
    });
  }
  return { findings };
}

/* ============================================================
 * VE-10 — تعليمة مفقودة (حتمية: حقل منظم فارغ)
 * كشفها توليد 2026-11-26: المزوّد الاحتياطي وضع نص السؤال في text
 * وترك instruction فارغة، فطُبعت ثلاثة أسئلة بلا تعليمة وتقييمها 100.
 * ============================================================ */
function ve10(paper: Paper): { check: RuleCheck; findings: PaperFinding[] } {
  /* قرار (2026-11-30): «نص السؤال هو التعليمة» **ليس** عيبًا.
     عرف ورقة الميدان: «الوضعية الأولى: عرّف المصطلحين…» نصٌّ يحمل مطلبه،
     ومعه حقل تعليمة فارغ. القاعدة القديمة كانت تعدّه blocker فتحجب أوراقًا
     سليمة. الفحص الآن يقيس **وجود مطلب** لا وجود حقل:
       - تعليمة صريحة، أو
       - نص سؤال يحمل فعل مطلب (أرّخ/عرّف/صنّف/رتب/علّل/اشرح…).
     السؤال الذي لا تعليمة له ولا فعل مطلب يبقى blocker (VE-10) — وهو
     العيب الحقيقي المرصود في 2026-11-26 (ثلاثة أسئلة طُبعت بلا مطلب). */
  const TASK_VERB = /(?:أرّخ|حدّد|أكمل|املأ|قارن|صنّف|رتب|رتّب|ضع\s*(?:علامة)?|اذكر|عدّد|استخرج|استنتج|فسّر|علّل|بيّن|وضّح|اشرح|عرّف|احسب|حرّر|اكتب|أنتج|صمّم|ميّز|طبّق|وظّف|أبدِ|قيّم|خذ\s*موقف)/;
  const taskOf = (q: PaperQuestion): { instruction: string; text: string; hasTask: boolean } => {
    const instruction = (q.instruction ?? "").trim();
    const text = (q.text ?? "").trim();
    return { instruction, text, hasTask: instruction.length > 0 || (text.length >= 8 && TASK_VERB.test(text)) };
  };
  const missing = paper.questions.map((q, index) => ({ index, ...taskOf(q) })).filter((x) => !x.hasTask);
  if (missing.length === 0) {
    return { check: { ruleId: "VE-10", deterministic: true, pass: true, note: "كل سؤال يحمل مطلبًا (تعليمة صريحة أو نص سؤال بمطلب)" }, findings: [] };
  }
  return {
    check: {
      ruleId: "VE-10",
      deterministic: true,
      pass: false,
      note: `${missing.length} سؤالًا بلا مطلب: لا تعليمة ولا فعل مطلب في النص`,
    },
    findings: missing.map((m) => ({
      ruleId: "VE-10" as const,
      kind: "issue" as const,
      severity: "blocker" as const,
      confidence: 1,
      questionIndex: m.index,
      message: `سؤال ${m.index + 1}: لا تعليمة صريحة ولا فعل مطلب في النص — السؤال مطبوع بلا مطلب`,
      evidence: `instruction = "${m.instruction}" · text = "${clip(m.text, 90)}"`,
      humanReview: false,
    })),
  };
}

/* ============================================================
 * VE-13 — الأدوار البنيوية للورقة المشتركة (حتمية على الحقول المنظمة)
 *
 * العيب الذي وُلدت القاعدة لأجله (ورقة الإنتاج 31095332): ورقة 4م بخمسين
 * سؤال «اذكر/عرّف» صُدِّقت `score:100, state:"validated"` — **صفر جدول
 * تصنيف، صفر موقف قيمي**. ومعيار الاتساق القديم يقيس الوسوم المتوقعة لا
 * البنية، فمرّت الورقة بلا اعتراض.
 *
 * هنا نقيس البنية نفسها لا الوسوم: وجود سؤال تصنيف بجدول حقيقي (pairs +
 * answerTable)، ووجود وضعية قيميـة واحدة في ورقة 4م، وأن كل سؤال يحمل
 * مطلبًا (تعليمة أو سؤال تام). كلها حقول منظمة ⇒ حتمية بلا تقدير.
 * ============================================================ */
/* «أبدِ موقفك» صيغة المولّد المسنَد — وكانت غائبة فسقطت ورقة سليمة في
   التدقيق (VE-13) رغم أن التعليمة تطلب موقفًا معلَّلًا صراحةً. */
const VALUES_VERB =
  /(?:قيّم|قيم\s+موقف|أبدِ\s+رأيك|أبد\s+رأيك|أبدِ\s+موقفك|أبد\s+موقفك|خذ\s+موقف|اتخذ\s+موقف|هل\s+توافق|برّر\s+موقفك|موقفك|موقف\s*معلَّل|موقفًا\s+معلَّلًا)/;

function ve13(paper: Paper, ctx: PaperContext): { check: RuleCheck; findings: PaperFinding[] } {
  const level = ctx.level ?? paper.examMeta?.level ?? "";
  const isBem = /الرابعة|4AM/i.test(level);
  const questions = paper.questions;
  if (ctx.expectStructuralRoles !== true) {
    return {
      check: { ruleId: "VE-13", deterministic: true, pass: null, note: "الأدوار البنيوية غير مطلوبة في هذا السياق — لا فحص" },
      findings: [],
    };
  }
  if (!isBem || questions.length === 0) {
    return {
      check: { ruleId: "VE-13", deterministic: true, pass: null, note: "قاعدة الأدوار مقيَّدة بورقة السنة الرابعة — لا فحص" },
      findings: [],
    };
  }
  const findings: PaperFinding[] = [];
  const out: string[] = [];

  /* (أ) جدول تصنيف حقيقي: نوع matching مع أزواج مُعبَّأة فعليًا */
  const tables = questions.filter((q) => q.type === "matching" && (q.pairs ?? []).filter((p) => (p.left ?? "").trim() && (p.right ?? "").trim()).length >= 3);
  if (tables.length === 0) {
    findings.push({
      ruleId: "VE-13",
      kind: "issue",
      severity: "high",
      confidence: 1,
      message: "لا وضعية تصنيف في جدول في ورقة السنة الرابعة — أحد الأدوار البنيوية غائب",
      evidence: `questions.type = ${JSON.stringify([...new Set(questions.map((q) => q.type ?? ""))])} · دور «فهم/تصنيف» مطلوب في كل مادة`,
      humanReview: false,
    });
  }
  out.push(`جداول تصنيف: ${tables.length}`);

  /* (ب) الدرور القيمي: وضعية واحدة على الأقل تطلب موقفًا معلَّلًا */
  const values = questions.filter((q) =>
    q.bloom === "evaluate" ||
    /analytical/i.test(String(q.type ?? "")) ||
    VALUES_VERB.test(`${q.text ?? ""} ${q.instruction ?? ""}`),
  );
  if (values.length === 0) {
    findings.push({
      ruleId: "VE-13",
      kind: "issue",
      severity: "high",
      confidence: 1,
      message: "لا وضعية قيمية (موقف معلَّل) في ورقة السنة الرابعة — الدور القيمي غائب",
      evidence: "لا سؤال بوسم evaluate ولا فعل موقف (قيّم/أبدِ رأيك/خذ موقفًا) في text/instruction",
      humanReview: false,
    });
  }
  out.push(`وضعيات قيمية: ${values.length}`);

  /* (ج) كل سؤال يحمل مطلبًا: تعليمة غير فارغة أو نصّ سؤال تام */
  const noTask = questions
    .map((q, index) => ({ index, instruction: (q.instruction ?? "").trim(), text: (q.text ?? "").trim() }))
    .filter((x) => x.instruction.length === 0 && x.text.length < 12);
  if (noTask.length > 0) {
    findings.push({
      ruleId: "VE-13",
      kind: "issue",
      severity: "high",
      confidence: 1,
      message: `${noTask.length} وضعية بلا مطلب: لا تعليمة ولا نص سؤال`,
      evidence: `الوضعيات: ${noTask.map((x) => x.index + 1).join(", ")}`,
      humanReview: false,
    });
  }
  out.push(`بلا مطلب: ${noTask.length}`);

  const pass = findings.length === 0;
  return {
    check: { ruleId: "VE-13", deterministic: true, pass, note: pass ? `الأدوار البنيوية حاضرة — ${out.join(" | ")}` : `أدوار غائبة — ${out.join(" | ")}` },
    findings,
  };
}

/* ============================================================
 * الواجهة العامة
 * ============================================================ */
export function auditPaperQuality(paper: Paper, ctx: PaperContext): QualityReport {
  const findings: PaperFinding[] = [];
  const checks: RuleCheck[] = [];

  const a = ve01a(ctx);
  findings.push(...a.findings);
  checks.push(a.check);

  const c = ve01c(paper, ctx);
  findings.push(...c.findings);
  checks.push(c.check);

  findings.push(...ve02(paper).findings);
  const three = ve03(paper);
  findings.push(...three.findings);
  checks.push(three.check);
  findings.push(...ve04(paper, ctx).findings);
  findings.push(...ve05(paper, ctx).findings);

  const six = ve06a(paper, ctx);
  findings.push(...six.findings);
  checks.push(six.check);

  const sevenA = ve07a(paper, ctx);
  findings.push(...sevenA.findings);
  checks.push(sevenA.check);

  const sevenB = ve07b(paper, ctx);
  findings.push(...sevenB.findings);
  checks.push(sevenB.check);

  const sevenC = ve07c(paper, ctx);
  findings.push(...sevenC.findings);
  checks.push(sevenC.check);

  const ten = ve10(paper);
  findings.push(...ten.findings);
  checks.push(ten.check);

  const eight = ve08a(paper);
  findings.push(...eight.findings);
  checks.push(eight.check);

  const eleven = ve11(paper, ctx);
  findings.push(...eleven.findings);
  checks.push(eleven.check);

  const twelve = ve12(paper);
  findings.push(...twelve.findings);
  checks.push(twelve.check);

  const thirteen = ve13(paper, ctx);
  findings.push(...thirteen.findings);
  checks.push(thirteen.check);

  /* علامة المراجعة: أي عيب جوهري (high) يمنع اعتبار الورقة «جاهزة».
     قاعدة المستخدم: score=100 ليس دليل جودة ما لم تجتز الورقة كل الفحوص. */
  /* الجوهري وحده يوقف الاعتماد: blocker أو high.
     أعطال التحسين (low/medium) اقتراحات — تُعرض ولا تُمنع.
     (كان أي humanReview يرفع العلامة، فصار اقتراحُ سلم تنقيطٍ يمنع
     اعتماد ورقة سليمة — وهذا تضييق مفرط لا يخدم الأستاذ.) */
  const blocking = findings.filter((f) => f.severity === "high" || f.severity === "blocker");
  return {
    findings,
    checks,
    requiresHumanReview: blocking.length > 0,
    blockingFindings: [...new Set(blocking.map((f) => f.ruleId))],
  };
}

/** الثابت المستعمل في الاختبارات: الحتمية = ثقة 1 وليست بحاجة لمراجعة بشرية */
export function isDeterministicFinding(f: PaperFinding): boolean {
  return f.confidence === 1 && f.humanReview === false;
}
