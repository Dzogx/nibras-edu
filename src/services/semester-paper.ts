/**
 * ═══════════════════════════════════════════════════════════════════════════
 * التقويم التحصيلي — بناء الورقة على **بنيتها الرسمية** لا على قالب واحد
 *
 * ═══ لماذا وُجد هذا الملف (2026-10-17) ═══
 * المسار الفعلي للتقويم التحصيلي كان يقع على `examQuestions` (قالب واحد
 * للتاريخ والجغرافيا والمدنية معًا). قِيس على 4 تركيبات فخرج:
 *   • ورقة مشتركة **أحادية المادة** (VE-11): خمسة أسئلة كلها `«التاريخ
 *     والجغرافيا»`، فلا جزء تاريخ ولا جزء جغرافيا.
 *   • كتلة نقاط واحدة 12/8 بدل 6+4 لكل مادة (4 أعطال VE-06).
 *   • التاريخ نفسه في كل فصل: ف3 («النهضة الأوروبية») سأل عن «مؤتمر الصومام».
 *   • «المصطلحان» في المدنية بعنوان مكرَّر مرتين.
 *   • صفر `apply`، وسؤال `evaluate` بوزن 1 نقطة لا يُصحَّح.
 *
 * ═══ ما تفعله ═══
 *  1. تقرأ **المواصفة الرسمية** (`getAssessmentRule` + نمط الموضوع): لكل مادة
 *     `part1Points` و`part2Points` و`part1Min/MaxQuestions`.
 *  2. تختار **وضعيات المقطع** المطلوب من الخريطة الرسمية، لكل مادة على حدة،
 *     وتتحقق أن عنوان الدرس **من المقطع فعلًا** (لا يُسأل درسُ فصلٍ آخر).
 *  3. تبني أسئلة **مسنَدة** من مضامين مذكرة كل وضعية عبر
 *     `buildGroundedQuestions` (العنصر + الحقيقة + أساس التصحيح).
 *  4. تُكمل النقص من **الأنماط الرسمية** للمادة (`SIMPLE_QUESTION_PATTERNS`)
 *     معطياتٍ حقيقية من الحزمة — لا قوالب مفتوحة.
 *  5. تضبط النقاط على كتلة المادة بالضبط، وتُبقي الإدماج في الجزء الثاني.
 *
 * ═══ القيود التي تحكمها ═══
 *  • لا اختلاق: لا سؤال إلا عن عنصر/حقيقة في مذكرة الوضعية.
 *  • المذكرات الحقيقية إن وُجدت تُقدَّم على الرسمية (`memos`).
 *  • التعذّر يُعلَن: مقطع بلا عناصر ⇒ `blocked` برسالة عمل، لا ورقة هزيلة.
 *  • لا نُضخّم سؤالًا لملء عدد: النقاط تُعاد على الأسئلة الموجودة، وإن نقص
 *    العدد عن الحدّ الأدنى الرسمي أُعلن النقص في `notes`.
 * ========================================================================
 */

import { SITUATIONS } from "@/data/situations";
import {
  combinedExamSubjects,
  getAssessmentRule,
  getCombinedExamStructure,
  SIMPLE_QUESTION_PATTERNS,
  type AssessmentRule,
} from "@/data/assessment-rules";
import { buildExamSourcePack, type ExamSourcePack } from "@/services/exam-source-pack";
import { cleanTitle, factContent, isRowWorthy, nameWords, NOT_A_CELL, splitParen } from "@/lib/ai/element-text";
import { parseElements, buildGroundedQuestions, buildGroundedIntegration, type BuiltQuestion } from "@/lib/ai/demo-questions";
import { levelShort, levelShort as levelIdOf } from "@/data/assessment-rules";
import { rewriteMatchingSplit, withScoringGrid } from "@/services/exam-rubric";
import { lessonAnchored } from "@/lib/ai/demo-questions";

/* ─────────────────────────── الأنواع ─────────────────────────── */

export interface SemesterQuestion {
  id: string;
  type: BuiltQuestion["type"];
  part: 1 | 2;
  subject: string;
  text: string;
  instruction?: string;
  context?: string;
  answer: string;
  points: number;
  bloom: string;
  options?: { text: string; isCorrect: boolean }[];
  pairs?: { left: string; right: string }[];
  sources?: { label: string; text: string; origin?: string }[];
  meta?: Record<string, unknown>;
  /** وظيفة السؤال (تعريف/تنقيح) — تُطلب في الترتيب التعليمي وتُقاس في النسخ */
  functional?: "definition" | "discrimination";
}

export interface SemesterPaper {
  title: string;
  level: string;
  subject: string;
  segment: string;
  semester: 1 | 2 | 3;
  totalPoints: number;
  durationMin: number;
  /** الوضعيات التي بُنيت منها الورقة، لكل مادة */
  situationsUsed: { subject: string; segment: string; title: string; source: "taught" | "official" }[];
  questions: SemesterQuestion[];
  /** تنبيهات تُعرض للأستاذ: نقص عدد، تكميل من نمط، درس خارج المقطع */
  notes: string[];
  blocked?: string;
  examMeta: Record<string, unknown>;
}

export interface SemesterInput {
  level: string;
  subject: string;
  semester: 1 | 2 | 3;
  /** «semester» = تقويم تحصيلي بإدماج · «quiz» = فرض بلا إدماج */
  examKind?: "semester" | "quiz";
  /** مذكرات الأستاذ إن وُجدت: تُقدَّم على الوضعيات الرسمية */
  memos?: { title: string; segment: string; subject: string; pack: ExamSourcePack }[];
  /** عناوين الوضعيات التي اختارها الأستاذ (تُحترم إن كانت في المقطع) */
  pickedTitles?: string[];
}

/* ─────────────────────────── أدوات ─────────────────────────── */

const subjectIdOf = (s: string): "sub-geo" | "sub-civ" | "sub-hist" =>
  /جغراف/.test(s) ? "sub-geo" : /مدني/.test(s) ? "sub-civ" : "sub-hist";

const clean = (s: string): string =>
  (s ?? "")
    .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();

/** مقاطع مادة في مستوى، بترتيبها الرسمي */
function segmentsOf(level: string, subject: string): string[] {
  const lv = levelShort(level);
  const keys = Object.keys(
    (SITUATIONS as Record<string, Record<string, Record<string, unknown>>>)[lv]?.[subjectIdOf(subject)] ?? {},
  );
  return keys.length ? keys : ["الأول", "الثاني", "الثالث"];
}

/** سجلّ الوضعيات المارة خلال بناء الورقة: يمنع «افتراض» الوضعيات ويوفّر
 *  مصدرًا لجدول التصنيف حين لا تحمل المذكرة عنوان الوضعية الرسمي. */
/* حالة بناء واحدة: تُصفَّر في بداية كل ورقة — كانت تتراكم بين الأوراق فتظهر
 * وضعيات من مادة/فصل آخر في جدول التصنيف (رُصد: «أبعاد الصراع» في ورقة
 * جغرافيا 4م/ف3). */
let situationsSeen: { title: string; segment: string; subject?: string }[] = [];
function resetSituationsSeen(): void {
  situationsSeen = [];
}
function registerSituation(s: { title: string; segment: string; subject?: string }): void {
  if (!s.title) return;
  if (!situationsSeen.some((x) => x.title === s.title && x.segment === s.segment)) situationsSeen.push(s);
}

/** غنى المذكرة: عدد العناصر المسمّاة التي تحمل حقيقتين فأكثر */
function richness(s: { pack: ExamSourcePack }): number {
  return parseElements(s.pack.learningElements ?? []).filter((e) => e.named && (e.facts ?? []).length >= 2).length;
}

function situationsOf(level: string, subject: string, segment: string): { title: string; integration?: boolean }[] {
  const lv = levelShort(level);
  const all = (SITUATIONS as Record<string, Record<string, Record<string, { title: string; integration?: boolean }[]>>>)[lv]?.[
    subjectIdOf(subject)
  ] ?? {};
  const exact = all[segment];
  if (exact) return exact;
  const wanted = clean(segment);
  const key = Object.keys(all).find((k) => clean(k) === wanted || clean(k).includes(wanted) || wanted.includes(clean(k)));
  return key ? all[key]! : [];
}

/** رتبة المقطع: «المقطع الأول» ← 1 · واسم المقطع الرسمي ← رتبته في خريطته.
 *  الترتيب يُقرأ من `SITUATIONS` نفسها (لا قائمة مكتوبة بيد) — وإلا خرجت
 *  مقاطع الجغرافيا والمدنية بلا رتبة فلم تُطابَق مع مذكراتها. */
function segmentIndex(segment: string, level: string, subject: string): number {
  const t = clean(segment);
  if (!t) return 0;
  if (/^المقطع/.test(t)) {
    if (/الاول/.test(t)) return 1;
    if (/الثاني/.test(t)) return 2;
    if (/الثالث/.test(t)) return 3;
    if (/الرابع/.test(t)) return 4;
  }
  const names = segmentsOf(level, subject).map(clean);
  const i = names.findIndex((x) => x === t || x.includes(t) || t.includes(x));
  return i >= 0 ? i + 1 : 0;
}

/** «الإدماج الجزئي/الكلي» مذكرة تقويم لا مذكرة درس. */
/* يُطابق بعد التطبيع (إ→ا) لأن `clean` تُسقط الهمزات: «الإدماج» ← «الادماج» */
const isIntegrationMemo = (title: string): boolean => /الادماج\s*(الجزئي|الكلي|الكلى|الجزئى)/.test(clean(title));

let seq = 0;
const rid = (): string => `sq-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/* ─────────────────────────── البناء ─────────────────────────── */

export function buildSemesterPaper(input: SemesterInput): SemesterPaper {
  resetSituationsSeen();
  const { level, subject, semester } = input;
  const includeIntegration = input.examKind !== "quiz";
  const subjects = combinedExamSubjects(subject);
  const combined = getCombinedExamStructure(level, subject);
  const segs = segmentsOf(level, subject);
  /* ═══ مقطع الورقة المشتركة: من مذكراتها لا من الشرطة ═══
     `segmentsOf(level, "التاريخ والجغرافيا")` يقع على مفتاح مادة واحدة
     (الجغرافيا) لأنه يقرأ أول مفتاح مطابق — فتُعلن الترويسة «المجال
     الجغرافي» وأسئلة التاريخ كلها من «الوثائق التاريخية». قِيس في 12 ورقة
     من 12 مشتركة. المقطع الآن من الوضعيات المتاحة فعلًا لكل مادة،
     والترويسة تُسمّي الاثنين حين يختلفان. */
  const segmentOfSubject = (subj: string): string => {
    const list = segmentsOf(level, subj);
    return list[semester - 1] ?? list[0] ?? "الأول";
  };
  const segmentBySubject = new Map<string, string>(
    combinedExamSubjects(subject).map((s) => [s, segmentOfSubject(s)]),
  );
  const segmentValues = [...new Set(segmentBySubject.values())];
  const segment =
    segmentValues.length === 1
      ? segmentValues[0]!
      : segmentValues.join(" · ");
  const baseSegment = segmentBySubject.get(combinedExamSubjects(subject)[0]!) ?? segs[semester - 1] ?? segs[0] ?? "الأول";
  const notes: string[] = [];

  /* ═══ 1) حزم المصادر لكل مادة: مذكرات الأستاذ أولًا، ثم الوضعيات الرسمية ═══ */
  interface Sit {
    subject: string;
    segment: string;
    title: string;
    source: "taught" | "official";
    pack: ExamSourcePack;
  }
  const sits: Sit[] = [];
  /* جذوع مطبوعة في الورقة كلها: تكرارها بين مادتَيها سؤال واحد بصيغتين */
  const paperSeenStems = new Set<string>();
  for (const subj of subjects) {
    /* المقطع الموازي في المادة الأخرى: مقاطع التاريخ والجغرافيا متوازية بالمعنى */
    const subjSegs = segmentsOf(level, subj);
    const subjSegment = segmentBySubject.get(subj) ?? subjSegs[semester - 1] ?? segs[semester - 1] ?? baseSegment;
    /* المقطع **الفعلي** لهذه المادة: كان المرشّح يُختار باسم مقطع الورقة
       (مقطع التاريخ) ثم تُفلتر به مذكرات الجغرافيا فلا يبقى إلا ما يوافقه
       بالرتبة — فدخلت مذكرة التاريخ في ورقة الجغرافيا (رُصد في 4م/ف3:
       «أبعاد الصراع» في جغرافيا «السكان والبيئة»). */
    /* مقطع المادة من **مذكراتها** إن وُجدت: تسمية المقطع الرسمية قد تكون
       لمادة أخرى («السكان والبيئة» للتاريخ خطأ نسخ في بيانات المنهاج)،
       ومذكرة الجغرافيا تحمل «المقطع الثالث» رتبةً — فالمطابِق بالرتبة. */
    const memoLvl = { level, subject: subj } as const;
    const ownSeg = segmentsOf(memoLvl.level, memoLvl.subject)[semester - 1] ?? subjSegment;
    /* ═══ مطابقة المقطع بالاسم أو بالرتبة ═══
       حزم المذكرات الواردة من الاستيراد تحمل «المقطع الأول/الثاني/الثالث»
       (رتبةً)، وحزم الوضعيات تحمل اسم المقطع («الوثائق التاريخية»).
       المطابقة بالنصّ وحده كانت تُسقط كل مذكرات الأستاذ صامتةً (قِيس:
       0 ورقة من 24 بُنيت من مذكرات). فتُطابق بالاسم إن تشابه، وبالرتبة إن
       كان أحد الطرفين رتبيًّا. */
    const taught = (input.memos ?? []).filter((m) => {
      if (m.subject !== subj) return false;
      const nameMatch = clean(m.segment).includes(clean(ownSeg)) || clean(ownSeg).includes(clean(m.segment));
      if (nameMatch) return true;
      const ownIdx = segmentIndex(ownSeg, level, subj);
      const mIdx = segmentIndex(m.segment, level, subj);
      return Boolean(mIdx && ownIdx && mIdx === ownIdx);
    });
    /* مذكرة «الإدماج الجزئي/الكلي» ليست درسًا: عنوانها يقول ذلك صراحةً.
       كانت تدخل قائمة الوضعيات فتُصبح درسًا يُسأل عنه ويُنسَب إليه سياق. */
    const lessons = taught.filter((m) => !isIntegrationMemo(m.title));
    if (lessons.length) {
      for (const m of lessons) {
        if (input.pickedTitles?.length && !input.pickedTitles.some((t) => clean(t) === clean(m.title))) continue;
        sits.push({ subject: subj, segment: subjSegment, title: m.title, source: "taught", pack: m.pack });
      }
      /* إن أسقطت قائمة الأستاذ كل مذكرات المقطع، لا تُترك المادة بلا وضعية:
         يعود المسار إلى الوضعيات الرسمية للمقطع نفسه. */
      if (sits.some((x) => x.subject === subj)) continue;
    }
    const list = situationsOf(level, subj, subjSegment).filter((s) => !s.integration);
    const picked = input.pickedTitles?.length
      ? list.filter((s) => input.pickedTitles!.some((t) => clean(t) === clean(s.title)))
      : list;
    const chosen = picked.length ? picked : list;
    for (const s of chosen) {
      sits.push({
        subject: subj,
        segment: subjSegment,
        title: s.title,
        source: "official",
        pack: buildExamSourcePack({ level, subject: subj, unit: subjSegment, title: s.title, sequence: s.title }),
      });
    }
  }

  /* قائمة الوضعيات في ترويسة الورقة تُقصَر: كانت تُطبع ثمانية عناوين مذكرات
     في سطر واحد (ومنها عناوين مشوّشة) فيطول الترويس أكثر من الأسئلة. */
  const usedForHeader = sits.filter((s) => s.source === "taught").slice(0, 3);
  const situationsUsed = (usedForHeader.length ? usedForHeader : sits.slice(0, 3)).map((s) => ({
    subject: s.subject,
    segment: s.segment,
    title: s.title,
    source: s.source,
  }));
  /* ومصدر الورقة يُعلَن وحدَه: كل الوضعيات من مذكرات الأستاذ أم بعضها.
     لا تُكرَّر الملاحظة: الحجب المبكّر (`!sits.length`) والمسار الكامل
     (`usedInQuestions`) يمرّان على السطر نفسه، فكانت تُطبع مرتين في الورقة
     الواحدة (رُصدت في 10 أوراق). */
  const pushNote = (note: string): void => {
    if (!notes.includes(note)) notes.push(note);
  };
  if (sits.length > situationsUsed.length) {
    pushNote(`الترويسة تذكر ${situationsUsed.length} وضعيات من ${sits.length} — الباقي في مذكرة الأستاذ.`);
  }
  const basePaper = {
    level,
    subject: combined.isCombined ? "التاريخ والجغرافيا" : subjects[0]!,
    segment,
    semester,
    totalPoints: combined.totalPoints,
    durationMin: combined.durationMin,
    situationsUsed,
    notes,
  };

  if (!sits.length) {
    return {
      ...basePaper,
      title: paperTitleOf(level, combined.isCombined ? "التاريخ والجغرافيا" : subjects[0]!, semester),
      questions: [],
      blocked: `لا وضعيات في مقطع «${segment}» لـ${subjects.join(" و")} في ${level}. تحقّق من الخريطة الرسمية أو من مذكراتك.`,
      examMeta: {},
    };
  }

  /* ═══ 2) بناء أسئلة كل مادة على كتلتها الرسمية ═══ */
  const questions: SemesterQuestion[] = [];
  for (const subj of subjects) {
    const rule: AssessmentRule = getAssessmentRule(level, subj);
    const mine = sits.filter((s) => s.subject === subj);
    if (!mine.length) {
      notes.push(`لا وضعية لـ«${subj}» في مقطع «${segment}» — الورقة ناقصة مادةً (VE-11).`);
      continue;
    }
    /* كتلة الجزء الأول وحدها هنا؛ الإدماج يُبنى أدناه بنقطته الرسمية كاملة */
    const part1 = rule.blueprint.part1Points;
    const built = buildQuestionsForSubject({ level, subject: subj, rule, sits: mine, part1, notes, seenStems: paperSeenStems });
    /* مادة كل سؤال تُثبَّت على مادته: مدقّق التنويع يبحث دور تاريخ 4م القيمي
       في `question.subject`، وكان يُترك بلا مادة (undefined) فيُبلَّغ
       «تاريخ السنة الرابعة بلا وضعية قيمية» ووضعيتها موجودة. */
    /* الوسم الوظيفي يُنقل صريحًا: `BuiltQuestion` لا يعرّفه، فالنسخ السطحي
       (`{...q}`) يُسقطه فيصير التعريف والتنقيح «short» عاديًّا — ومنه سقوط
       سؤال التعريف من القطع والاستبدال (قِيس مرتين قبل التصحيح). */
    questions.push(
      ...built.map((q) => ({
        ...q,
        subject: q.subject || subj,
        ...((q as { functional?: SemesterQuestion["functional"] }).functional
          ? { functional: (q as { functional?: SemesterQuestion["functional"] }).functional }
          : {}),
      })),
    );
  }

  /* ═══ 2.5) الترتيب التعليمي داخل الجزء الأول ═══
     الورقة المدرسية الحقيقية تتدرّج: تعريف ← حكم/تمييز ← تصنيف ← تطبيق ←
     موقف. كان الترتيب يتبع ترتيب البناء (جدول ثم اختيار ثم تذييل)، فيبدأ
     التلميذ بورقة «صنّف» قبل أن يُسأل «عرّف» (قِيس على ورقة المدنية). */
  const teachingRank = (q: SemesterQuestion): number => {
    const f = (q as { functional?: string }).functional;
    if (f === "definition") return 0;
    if (q.type === "true_false" || f === "discrimination") return 1;
    if (q.type === "matching") return 2;
    if (q.type === "mcq") return q.bloom === "apply" ? 3 : 4;
    if (q.bloom === "evaluate") return 5;
    return 6;
  };
  questions.sort((a, b) => (a.part !== b.part ? a.part - b.part : teachingRank(a) - teachingRank(b)));

  /* ═══ 3) ضبط النقاط على كتلة كل مادة بالضبط ═══ */
  rebalance(questions, level, subjects, includeIntegration, notes);

  /* ═══ 4) الإدماج: واحد لكل مادة، مسنَد بسياقها ومعاييرها ═══ */
  if (includeIntegration) {
    for (const subj of subjects) {
      const rule = getAssessmentRule(level, subj);
      const mine = sits.filter((s) => s.subject === subj);
      /* الإدماج يُسنَد إلى **أغنى** مذكرة المادة لا إلى أولها: الأولى قد تكون
         مذكرة إدماج/تقويم بلا سياق (قِيس: 4م/ف1 حمل إدماج الورقة سياق درس
         «الوثيقة التاريخية» بينما الدرس الأغنى «رسالة بولينياك»). */
      const first = [...mine].sort((a, b) => richness(b) - richness(a))[0] ?? mine[0];
      if (!first) continue;
      const facts = parseElements(first.pack.learningElements ?? []);
      /* سياق الإدماج: مشكلة الحزمة إن كانت للدرس نفسه، وإلا مشكلة مشتقة من عناصره */
      const intg = buildGroundedIntegration({
        lessonTitle: first.title,
        segment: first.segment,
        subject: subj,
        points: rule.blueprint.part2Points,
        elements: facts,
        pack: first.pack,
        civics: /مدني/.test(subj),
      });
      if (intg) {
        /* سند نصّي للإدماج إن لم تحمله الحزمة: سطور الدرس، ثم المصادر
           المعتمدة في المذكرة (كتاب/وثيقة) — لا وضعية إدماج بلا سند. */
        if (!(intg.sources ?? []).length) {
          intg.sources = sourcesFor(first.pack, facts);
          /* القطع يُعلَن في الورقة لا يُخفى في النصّ */
          if (intg.sources.some((s) => /^السند 1 \(مقتطف\)/.test(s.label))) {
            notes.push(`«${subj}»: مذكرة «${first.title}» لا تحوي نصًّا تامًّا — السند مقتطف منها بإعلان القطع.`);
          }
        }
        const integQ = toSemesterQuestion(intg, subj, first, 2, rule.blueprint.part2Points);
        /* الإدماج ركنه سندان: سندٌ واحد يُعلَن ولا يُسكَت عنه (8 نقاط على سند
           ناقص عيب يُراجع قبل الطبع، لا يُكتشف عند التصحيح). */
        if ((integQ.sources ?? []).length < 2) {
          notes.push(`«${subj}»: الإدماج بسند واحد — المذكرة لا تحمل السند الثاني. يُراجَع قبل الطبع.`);
        }
        questions.push(integQ);
      } else {
        notes.push(`تعذّر بناء وضعية إدماج لـ«${subj}»: لا عناصر كافية في «${first.title}».`);
      }
    }
  }

  /* ═══ 4ب) سلم المطابقة بالعلامة **النهائية** ═══
     العلامات تُعاد توزيعًا عند ضغط الكتلة إلى سعتها، وسطر السلم كان يُكتب
     قبل ذلك فيحمل قيمة صفّ لا مجموعها مجموعَ العلامة المطبوعة (قِيس: 26
     جدولًا من 31). هنا تُكتب بعد أن تستقرّ. */
  for (const q of questions) {
    if (q.type !== "matching" || !q.pairs?.length) continue;
    q.answer = rewriteMatchingSplit(q.answer ?? "", Number(q.points) || 0, q.pairs.length);
  }

  /* ═══ 5) الشبكة الرقمية: مجموعها = علامة السؤال (VE-05) ═══ */
  for (const q of questions) q.answer = withScoringGrid(q.answer ?? "", q as never);

  /* ═══ وضعيات الترويسة: ما ورد فعلًا في الأسئلة أولًا ═══
     `lessonTitle` في meta يحمل درس كل سؤال؛ فتُقدَّم وضعياته، ثم البقية —
     وبهذا لا يُذكر درس لم يُسأل عنه ويغيب درس الأسئلة (رُصد في 4م/ت.ج ف3). */
  const usedInQuestions = new Set(
    questions.map((q) => (q.meta as { lessonTitle?: string } | undefined)?.lessonTitle).filter(Boolean),
  );
  const orderedSits = [...sits].sort(
    (a, b) => Number(usedInQuestions.has(b.title)) - Number(usedInQuestions.has(a.title)),
  );
  const taughtFirst = orderedSits.filter((x) => x.source === "taught").slice(0, 3);
  const headerSits = taughtFirst.length ? taughtFirst : orderedSits.slice(0, 3);
  basePaper.situationsUsed = headerSits.map((x) => ({
    subject: x.subject,
    segment: x.segment,
    title: x.title,
    source: x.source,
  }));
  if (sits.length > basePaper.situationsUsed.length) {
    pushNote(`الترويسة تذكر ${basePaper.situationsUsed.length} وضعيات من ${sits.length} — الباقي في مذكرة الأستاذ.`);
  }

  const title = paperTitleOf(level, basePaper.subject, semester, sits.some((x) => x.source === "taught"));
  return {
    ...basePaper,
    title,
    questions,
    examMeta: {
      country: "الجزائر",
      cycle: "التعليم المتوسط",
      level,
      subject: basePaper.subject,
      unit: `مقطع ${segment}`,
      sequence: sits[0]!.title,
      domain: "",
      title: sits[0]!.title,
      semesterNumber: semester,
      durationMin: combined.durationMin,
      learnerCount: 32,
      situationType: includeIntegration ? "integration" : "learning",
    },
  };
}

/* ─────────────────────────── أسئلة مادة ─────────────────────────── */

function buildQuestionsForSubject(args: {
  level: string;
  subject: string;
  rule: AssessmentRule;
  sits: { title: string; segment: string; pack: ExamSourcePack }[];
  part1: number;
  notes: string[];
  /** جذوع مطبوعة سابقًا في الورقة (المادة الأخرى) */
  seenStems?: Set<string>;
}): SemesterQuestion[] {
  const { level, subject, rule, sits, part1, notes } = args;
  const maxQ = Math.max(rule.blueprint.part1MinQuestions, Math.min(rule.blueprint.part1MaxQuestions, 5));
  const out: SemesterQuestion[] = [];

  /* ═══ كل مذكرة مادة = وضعية في الخريطة الرسمية ═══
     التسجيل هنا يوفّر على الحارس الأخير (جدول التصنيف) البحث في `sits`
     المبنية من «الوضعيات» الرسمية — وقد لا تحمل المذكرة عنوانها، فيبقى
     الجدول بلا مصدر فيسقط (قِيس: 4م/ف3 بلا جدول). */
  /* لا يُسجَّل إلا ما هو من مقطع الورقة ومادتها: كان سجلّ الوضعيات يختلط
     بين مواد الورقة الواحدة فتظهر مذكرة تاريخ في جدول جغرافيا (رُصد في
     4م/ف3: «أبعاد الصراع» في ورقة جغرافيا). */
  for (const s of sits) {
    if (s.segment !== sits[0]!.segment) continue;
    registerSituation({ title: s.title, segment: s.segment, subject });
  }

  /* ═══ اختيار الوضعية الغنية: بعناصرها المسمّاة لا بترتيبها ═══
     كان الشرط «أول وضعية تحمل عنصرين» فوقع على مذكرة عنوانها جملة تنتهي
     بنقطة، ففكّها `parseElements` عنصرًا غير مسمّى («عناصر من الدرس») وضاعت
     أسئلة التطبيق والدور القيمي بصمت (قِيس: ورقة 4م/ف2 بلا موقف قيمي).
     المعيار الآن: أكثر عناصر مسمّاة تحمل حقائق. */
  const richSit =
    [...sits].sort((a, b) => richness(b) - richness(a))[0] ?? sits[0]!;
  const others = sits.filter((s) => s !== richSit);
  /* ═══ عناصر الأسئلة: مقطع المادة كله لا الدرس الغني وحده ═══
     قِيس على مذكرات الأستاذ: مذكرة 3م/مدنية حملت عنصرًا واحدًا باسم بلا
     جملة، فلم يُولَّد سؤال واحد («الحوار» في المذكرة نفسها كان في العنصر
     لا في الاسم). فصارت العناصر **كل** عناصر مادة المقطع: مسمّاة أولًا ثم
     غير المسمّاة، مع الاحتفاظ بالعنوان للترويسة والسياق. */
  const memoElements = [...(richSit.pack.learningElements ?? []), ...others.flatMap((o) => o.pack.learningElements ?? [])];
  const elements = [...parseElements(memoElements)].sort((a, b) => Number(b.named) - Number(a.named));
  const wantsValues = /الرابعة|4AM/.test(level) && /تاريخ/.test(subject);
  const bankOptions = [
    ...(richSit.pack.resources ?? []),
    ...(richSit.pack.memoObjectives ?? []),
    ...others.flatMap((s) => s.pack.resources ?? []),
  ]
    .map((x) => x.replace(/\s+/g, " ").trim())
    .filter((x) => x.length >= 3 && x.length <= 60)
    .slice(0, 6);

  if (!elements.length) {
    notes.push(`«${subject}»: مذكرة «${richSit.title}» بلا مضامين — لا يمكن بناء أسئلة مسنَدة.`);
    return out;
  }

  /* مذكرات «الإدماج/التقويم» ليست عناصر مضمون: تُقصى من بناء الأسئلة (كانت
     تُسأل عنها «اذكر عنصرين من «الإدماج الكلي»» و«فرّق بين…» في أوراق
     حقيقية). ولا تُقصى إن كان المقطع كله إدماجًا. */
  const contentElements = elements.filter(
    (e) => !/(الادماج|الدماج|الردماج|الادماح|الاندماج|تقويم|مراجعة)/.test(
      (e.name ?? "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه"),
    ),
  );
  const built = buildGroundedQuestions(contentElements.length ? contentElements : elements, {
    lessonTitle: richSit.title,
    segment: richSit.segment,
    subject,
    points: part1,
    maxQuestions: maxQ,
    minQuestions: rule.blueprint.part1MinQuestions,
    bankOptions,
  });

  /* كل عناصر مادة المقطع: للتطبيق وللجدول — لا درس واحد (بعض الدروس عنصران) */
  const allElements = parseElements([
    ...(richSit.pack.learningElements ?? []),
    ...others.flatMap((o) => o.pack.learningElements ?? []),
  ]).map((e) => ({ ...e, subject }));

  /* ═══ سعة الأسئلة من **كتلة النقاط** لا من عدد مجرَّد ═══
     الكتلة الرسمية توزَّع بوحدات نصف نقطة، والسؤال الأصغر 1.5ن. فورقة
     المدنية (12ن) تحمل 8 أسئلة كأقصى، و«6+4» المشتركة تحمل 4 لكل مادة.
     الأسئلة الزائدة عن السعة تُسقَط من الذيل (لا تُوزَّع عليها نقاط كسرية). */
  /* ═══ السعة مزدوجة: ما تحمله النقاط × ما تحمله الدقائق ═══
     الكتلة وحدها تسمح بثمانية أسئلة في 12ن (1.5ن للسؤال)، لكن سؤالًا نصّيًّا
     يستهلك 3 دقائق و40 دقيقة لا تتّسع لثمانية — فيخرج التلميذ قبل نهاية
     الورقة. السعة = التقاطع بين ما تسمح به الكتلة وما تسمح به الدقائق، مرفوعًا
     إلى الحدّ الأدنى الرسمي. */
  const lessonsInSegment = Math.max(1, sits.length);
  const capacityByPoints = Math.max(rule.blueprint.part1MinQuestions, Math.min(maxQ, Math.floor(part1 / 1.5)));
  const capacityByTime = Math.max(rule.blueprint.part1MinQuestions, Math.floor((minutesFor(part1) - 3) / 3));
  const capacity = Math.min(
    Math.max(capacityByPoints, Math.min(lessonsInSegment, Math.floor(part1 / 1.5))),
    Math.max(capacityByTime, Math.min(lessonsInSegment, capacityByPoints)),
  );
  /* جدول تصنيف واحد لكل مادة كأقصى: ثلاثة جداول في ورقة واحدة رتابة لا تنويع
     (قِيس: 3 جداول في ورقة 4م/ف1). */
  let tableSeen = false;
  /* كل سؤال يحمل مادته: الورقة المشتركة تُبنى مادةً مادةً، وسقف الجدول
     يُطبَّق **لكل مادة** لا على الورقة كلها (وإلا سقط جدول الجغرافيا لأن
     التاريخ سبقها بجدوله). */
  /* ═══ رتبة اهتمام واحدة لكل مسارات الاختيار ═══
     كان لكل حارس ترتيبه، فتسقط الأسئلة الوظيفية: الجدول يسبق التعريف في
     القطع، ثم يأخذ سؤال التطبيق مكان النصّي، فتخرج 8 أوراق بلا «عرّف
     المصطلحين» رغم توفّره في المخزون. الرتبة: التعريف ← التنقيح ← الجدول ←
     التطبيق ← القيمي ← الفهم ← التذكّر. */
  const RANK = (q: BuiltQuestion): number => {
    const f = (q as { functional?: string }).functional;
    if (f === "definition") return 0;
    if (f === "discrimination") return 1;
    if (q.type === "matching") return 2;
    if (q.bloom === "apply") return 3;
    if (q.bloom === "evaluate") return 4;
    return q.type === "mcq" ? 5 : 6;
  };
  type Kept = BuiltQuestion & { subject?: string; lessonTitle?: string };
  const kept: Kept[] = built.questions
    .map((q) => ({ ...q, subject, lessonTitle: richSit.title }))
    .filter((q) => q.type === "mcq" || q.type === "matching" || q.type === "true_false" || q.type === "short")
    .filter((q) => {
      if (q.type !== "matching") return true;
      if (tableSeen) return false;
      tableSeen = true;
      return true;
    })
    /* ═══ القطع يبدأ بما يجب أن يبقى ═══
       كان القطع على ترتيب التوليد، والجدول (ركن الورقة) يُدمج آخرًا — فتضيع
       سعة الكتلة على أسئلة نصّية ويُقطع الجدول (قِيس: 4م/ف3 بلا جدول بعد أن
       وُجد). الترتيب: جدول ← تطبيق ← قيمي ← البقية كما هي. */
    .sort((a, b) => {
      /* ═══ الوظيفي قبل الشكلي في القطع ═══
         المدنية تفتتح ورقتها بـ«عرّف المصطلحين»، والتنقيح الوظيفي هو ما يفرّق
         بين ورقة تقيس وبين ورقة توافق. كانت المرتبة تعطي العنوان الشكلي
         (اختيار/صح-خطأ) تقدّمًا، فيُقطع سؤال التعريف عند سعة الكتلة (قِيس). */
      return RANK(a) - RANK(b);
    });
  /* ═══ التقويم التحصيلي يقيس **المقطع** لا الدرس الغني ═══
     قِيس على 24 ورقة: متوسط تغطية دروس المقطع 36% — ورقة 2م/ف1 خمسة أسئلة
     كلها عن درس «الحوار». التلميذ يُقاس على ثلث ما تعلّم. هنا سؤال واحد لكل
     درس آخر، من **نصّ ذلك الدرس** لا من غيره. ولا اختلاق: إن لم يحمل الدرس
     عنصرًا صالحًا يُعلَن النقص ولا يُلفَّق سؤال. */
  const coverage: Kept[] = [];
  for (const other of sits.filter((x) => x.title !== richSit.title)) {
    const els = parseElements(other.pack.learningElements ?? []);
    if (!els.length) continue;
    const sub = buildGroundedQuestions(els, {
      lessonTitle: other.title,
      segment: other.segment,
      subject,
      points: part1,
      maxQuestions: 2,
      minQuestions: 1,
      bankOptions,
    });
    /* سؤال التغطية بلا تعريف: «عرّف المصطلحين» مرة واحدة في الورقة، وتكرارها
       يقرأ سؤالين متشابهين. والتنقيح لا يتكرّر. */
    const seen = new Set(kept.map((q) => (q as { functional?: string }).functional ?? q.type));
    const pick = sub.questions
      .filter((q) => {
        const f = (q as { functional?: string }).functional;
        if (f === "definition") return false;
        if (f === "discrimination") return !seen.has("discrimination");
        return q.type === "mcq" || q.type === "true_false" || q.type === "short" || q.type === "matching";
      })
      .sort((a, b) => RANK(a) - RANK(b))[0];
    if (!pick) continue;
    coverage.push({ ...pick, subject, lessonTitle: other.title });
  }

  /* ═══ القطع بمرحلتين: «درسٌ درسٌ» ثم أهمّ ما تبقّى ═══
     كان القطع يأخذ أول `capacity` سؤالًا في ترتيب تعليمي لا مقطعي، فيتكدّس
     الدرس الغني وتغيب بقية الدروس. المرحلة (أ): ممثّل لكل درس. المرحلة (ب):
     تُملأ السعة المتبقية بأفضل ما تبقّى. */
  const perLesson = new Map<string, Kept[]>();
  for (const q of [...kept, ...coverage]) {
    const key = q.lessonTitle ?? richSit.title;
    perLesson.set(key, [...(perLesson.get(key) ?? []), q]);
  }
  const stageA: Kept[] = [];
  const stageB: Kept[] = [];
  for (const [, list] of perLesson) {
    const first = list[0];
    if (first) stageA.push(first);
    stageB.push(...list.slice(1));
  }
  /* ممثّل الدرس الأفضل رتبةً لا الأول: التعريف والجدول ركنان لا يُقدَّمان
     بترتيب المصادفة. */
  for (const [key, list] of perLesson) {
    const best = [...list].sort((a, b) => RANK(a) - RANK(b))[0];
    const at = stageA.findIndex((q) => (q.lessonTitle ?? richSit.title) === key);
    if (best && at >= 0) stageA[at] = best;
  }
  stageA.sort((a, b) => Number(b.lessonTitle === richSit.title) - Number(a.lessonTitle === richSit.title));
  const kept2: Kept[] = stageA.slice(0, capacity);
  /* التعريف والدور القيمي أولًا عند ضيق السعة، ثم الجدول، ثم التطبيق */
  if (kept2.length < capacity) {
    const rest = [...stageA.slice(capacity), ...stageB].sort((a, b) => RANK(a) - RANK(b));
    for (const q of rest) {
      if (kept2.length >= capacity) break;
      kept2.push(q);
    }
  }
  kept.length = 0;
  kept.push(...kept2);

  /* ═══ سؤال درسٍ وحيد لا يُستبدل ═══
     حرّاس «ضمان التطبيق» و«ركن الجدول» كانا يستبدلان آخر سؤال فهم — وهو في
     الفرض القصير سؤال تغطية درسٍ من المقطع فيسقط الدرس بصمت. */
  const isOnlyOfLesson = (title?: string): boolean =>
    Boolean(title) && kept.filter((q) => q.lessonTitle === title).length <= 1;

  /* ═══ ضمان «تطبيق» في ورقة الفصل ═══
     قِيس على 4 تركيبات: صفر سؤال تطبيق. سبب ذلك أن مولّد الأسئلة المسنَدة
     يُدرج التطبيق عند نضوب الحقيقة الغنية فقط، وكتلة الفصل (6 أو 12ن) تنفد
     قبلها. هنا يُبنى التطبيق **من معطى الدرس نفسه**: حقيقة من عنصر تُقدَّم
     معطًى، ويُسأل عن العنصر الذي ينطبق عليه، والخيارات أسماء عناصر الدرس.
     لا اختلاق: كل الأطراف من المذكرة. */
  if (!kept.some((q) => q.bloom === "apply")) {
    /* معطى التطبيق من **كل** عناصر مادة المقطع لا من الدرس الأول وحده:
       بعض الدروس عنصران مسمّيان فلا يكفيان لبناء أربعة خيارات. */
    const applied = applyQuestion(subject, allElements, richSit);
    if (applied) {
      /* لا نستبدل ركن الجدول: الأولوية لسؤال اختيار «فهم»، ثم أي سؤال
         غير الإدماج وغير الجدول، وإلا أُضيف إن بقيت سعة الكتلة. */
      /* السؤال الوظيفي (تعريف/تنقيح) لا يُستبدل بسؤال التطبيق: كان التطبيق
         يأخذ مكان التعريف لأن كليهما «درجة 1» ويسود آخر المصفوفة (قِيس: ورقة
         المدنية بلا تعريف رغم توفّره في المخزون). */
      /* الوظيفي والجدول لا يُزاحمان: التطبيق يأخذ من الفهم والتذكّر. */
      const score = (q: BuiltQuestion): number =>
        RANK(q) <= 2 ? -2 : q.bloom === "understand" && q.type === "mcq" ? 1 : q.type === "mcq" ? 2 : 3;
      let at = -1;
      kept.forEach((q, i) => {
        if (score(q) <= 0) return;
        if (isOnlyOfLesson(q.lessonTitle)) return;
        if (at < 0 || score(q) >= score(kept[at]!)) at = i;
      });
      if (at >= 0) kept[at] = { ...applied, lessonTitle: kept[at]!.lessonTitle };
      else if (kept.length < capacity) kept.push({ ...applied, lessonTitle: richSit.title });
    }
  }

  /* ═══ ركن الجدول لا يسقط بالتطبيق ═══
     قِيس: 5 أوراق من 36 بلا جدول تصنيف لأن سؤال التطبيق أخذ مكانه (أو لأن
     المولّد لم يُنتجه). الجدول ركن في نمط الاجتماعيات و4م يُدقَّق عليه (VE-13).
     الاستبدال يقع في **سؤال فهم نصّي** (short/true_false)، وإن لم يوجد يُضاف
     جدول من العناصر نفسها — بلا زيادة عن سعة الكتلة. */
  /* عناصر الجدول: مسمّاة بحقائق أولًا. وبعض المقاطع لا تحمل في مذكراتها إلا
     مفاهيم مسمّاة بلا جملة واحدة («القضايا العادلة:2» في 4م/ف3) — فيُبنى
     الجدول حينها من عنصر غير مسمّى (المضمون نفسه)، وإلا غاب ركن التصنيف
     (VE-13). الاسم «عناصر من الدرس» لا يُطبع في الورقة: تُطبع الحقائق. */
  const elsOf = (): ReturnType<typeof parseElements> => {
    /* عناصر **مادة الجدول**: لا يُقابَل مفهوم تاريخي بمؤسسة مدنية. وفي مقطع
       مشترك تُقدَّم عناصر المادة الغنية، ثم عناصر مادة الجدول نفسها — وإلا
       اختلطت موادّ الورقة الواحدة (رُصد في 4م/ف3: جدول من عناصر ثلاث مواد).
       ═══ وللعناوين الملتصقة مسارٌ ثانٍ ═══
       بعض مذكرات المصدر تُلصق عنوان الدرس **بأول جملة**: «مهام وصلاحيات
       المنظمات الإقليمية. العمل مع منظمات الأمم المتحدة…». فيُصير الاسم جملة
       كاملة — صفٌّ لا يصلح خانة، وسؤال «أيُّ ما يلي يندرج ضمن «<الجملة كلها>»»
       لا معنى له. فتُعرض العناصر **بعنوانها المستخلص** (أول جملة قبل النقطة
       إن كانت عنوانًا معقولًا)، والخانة تُطبع بالعنوان لا بالجملة. */
    const withTitles = (list: typeof allElements): typeof allElements =>
      list.map((e) => (e.named ? { ...e, name: cleanTitle(e.name) } : e));
    /* ═══ مطابقة مادة العنصر بمادة الورقة لا بنصّها ═══
       الورقة المشتركة تُبنى «التاريخ والجغرافيا»، وعناصرها موسومة «التاريخ»
       أو «الجغرافيا» — فالمقارنة الحرفية تُرجع صفرًا، ويُبنى جدول التاريخ من
       عناصر الجغرافيا أو لا يُبنى (قِيس: 4م/ف3). */
    const ownSubject = (v: string): string => {
      const t = v.trim();
      if (!t) return subject;
      if (/تاريخ/i.test(t) && !/جغراف/i.test(t)) return "التاريخ";
      if (/جغراف/i.test(t) && !/تاريخ/i.test(t)) return "الجغرافيا";
      if (/مدني/i.test(t)) return "التربية المدنية";
      return t;
    };
    const paperSubject = ownSubject(subject);
    const mine = withTitles(
      allElements.filter((e) => !e.subject || ownSubject(e.subject) === paperSubject || e.subject === subject),
    );
    const pick = (list: typeof allElements): ReturnType<typeof parseElements> => {
      /* الخانة عنوان مفهوم لا تصنيفًا مصدريًّا («عناصر من الدرس» ليست خانة):
         تُقدَّم المسمّاة، وتُقبل غير المسمّاة فقط إن كان في حقائقها عنوان
         صريح يُصلح خانة (يُستخرج في حارس الجدول). */
      const named = list.filter((e) => e.named && (e.facts ?? []).length > 0);
      return named.length ? named : list.filter((e) => (e.facts ?? []).length > 0);
    };
    const own = pick(mine);
    return own.length >= 3 ? own : pick(withTitles(allElements));
  };
  /* ═══ جدول من عناصر المقطع: صفوفه معطيات لا تعداد، وخاناته عناوين ═══
     مسارٌ واحد يُستعمل في الموضعين (إعادة بناء جدول بزوجين، وحارس الجدول
     الأخير) — كان لكل موضع نسخته، وكلاهما يأخذ `facts[0]` فيُدخل تعدادًا
     بين قوسين («الآثار- علم الآثار-…») صفًّا، ويُبقي اسمًا مُلتصقًا بجملة
     خانةً. */
  const elementTable = (list: ReturnType<typeof parseElements>): { pairs: { left: string; right: string }[]; answer: string } | null => {
    const pairs: { left: string; right: string }[] = [];
    for (const el of list) {
      if (pairs.length >= 3) break;
      const right = cleanTitle(el.name).replace(/[.،]$/, "").trim();
      if (right.length < 3 || NOT_A_CELL.test(right) || pairs.some((p) => p.right === right)) continue;
      const left = (el.facts ?? [])
        .map((f) => factContent(f, right))
        .map((f) => clipWords(f, 90))
        .find((f) => isRowWorthy(f) && f !== right && !pairs.some((p) => p.left === f));
      if (!left) continue;
      pairs.push({ left, right });
    }
    if (pairs.length < 3) return null;
    return { pairs, answer: pairs.map((p) => `«${p.left}» ← «${p.right}»`).join(" · ") };
  };
  /* ═══ معيار الصفّ السليم (يقرأه المحرّك والمدقّق) ═══
     المعطى يصنّف إذا كان **اسمًا معتبرًا**: كلمة واحدة مضمونة (بلد، مفهوم،
     بُعد) أو عبارة. الحشو وحده يُرفض: ضمير مفرد، أو معطى بلا معنى. رفض
     الكلمة الواحدة بإطلاقه كان يُسقط تعداد المذكرة الحقيقي («سياسي، عسكري،
     اقتصادي، ديني» في 4م/تاريخ) ويترك الورقة بلا جدول (قِيس في 4م/ف3). */
  const FILLER_WORD = /^(?:هو|هي|هما|هم|ذلك|هذا|هذه|تلك|كذا|مثل|نحو|إلى|من|في|على|عن|ثم|أو|و|أيضا|أيضًا)$/;
  const solidPair = (r: { left?: string; right?: string }): boolean => {
    const left = (r.left ?? "").trim();
    const right = (r.right ?? "").trim();
    if (!left || !right || NOT_A_CELL.test(right)) return false;
    const words = left.split(/\s+/).filter(Boolean);
    if (!words.length || words.length > 12) return false;
    return !words.every((w) => FILLER_WORD.test(w));
  };
  const tableOk = (q: BuiltQuestion): boolean =>
    q.type === "matching" &&
    (q.pairs ?? []).filter((p) => (p.left ?? "").trim() && (p.right ?? "").trim()).length >= 3;
  /* جدول واحد كأقصى: إن وُجد جدول أصلي سليم، أُسقِط أي جدول آخر من الحزمة
     (كانت الورقة الواحدة تُطبع بجدولين وثلاثة). */
  /* جدول واحد فقط: نُبقي أول جدول — سليمًا كان أو ناقص الأزواج — ونُسقط ما بعده،
     ثم يُكمَّل الناقص من عناصر المقطع. (جدولان في ورقة واحدة رتابة، لا تنويع.) */
  const firstTableIdx = kept.findIndex((q) => q.type === "matching");
  if (firstTableIdx >= 0) {
    for (let i = kept.length - 1; i >= 0; i--) {
      if (i !== firstTableIdx && kept[i]!.type === "matching") kept.splice(i, 1);
    }
    if (!tableOk(kept[firstTableIdx]!)) {
      /* جدول بزوجين أو أقل: يُستبدل بجدول من عناصر المقطع بثلاثة أزواج */
      const builtTable = elementTable(elsOf());
      if (builtTable) {
        kept[firstTableIdx] = {
          type: "matching",
          part: 1,
          bloom: "understand",
          text: "صنّف المعطيات الآتية في خانتها.",
          instruction: "رتّب كل عنصر من العمود الأول أمام خانته من العمود الثاني، ثم وضّح معيار ترتيبك.",
          pairs: builtTable.pairs,
          answer: builtTable.answer,
          grounding: { element: builtTable.pairs[0]!.right, fact: builtTable.pairs[0]!.left, origin: "element_fact" },
        };
        notes.push(`«${subject}»: جدول بزوجين استُبدل بجدول ثلاثة أزواج (التصنيف بالترتيب ليس تصنيفًا).`);
      }
    }
  }
  if (!kept.some(tableOk)) {
    const builtTable = elementTable(elsOf());
    /* ثلاثة أزواج شرطًا: جدول بزوجين ليس تصنيفًا (يُحلّ بالترتيب) */
    if (builtTable) {
      const table: BuiltQuestion = {
        type: "matching",
        part: 1,
        bloom: "understand",
        text: "صنّف المعطيات الآتية في خانتها.",
        instruction: "رتّب كل عنصر من العمود الأول أمام خانته من العمود الثاني، ثم وضّح معيار ترتيبك.",
        pairs: builtTable.pairs,
        answer: builtTable.answer,
        grounding: { element: builtTable.pairs[0]!.right, fact: builtTable.pairs[0]!.left, origin: "element_fact" },
      };
      let swap = -1;
      kept.forEach((q, i) => {
        if (RANK(q) <= 1) return;
        if (isOnlyOfLesson(q.lessonTitle)) return;
        if (q.type === "short" || q.type === "true_false") swap = i;
      });
      if (swap >= 0) {
        kept[swap] = { ...table, lessonTitle: kept[swap]!.lessonTitle };
        notes.push(`«${subject}»: أُعيد جدول التصنيف (ركن الورقة) بثلاثة أزواج مكان سؤال نصّي.`);
      } else if (kept.length < capacity) {
        kept.push({ ...table, lessonTitle: richSit.title });
        notes.push(`«${subject}»: أُضيف جدول التصنيف (ركن الورقة) بسعة الكتلة المتبقية.`);
      } else {
        /* كل درسٍ سؤالُه: الورقة القصيرة تختار تغطية المقطع على الركن */
        notes.push(`«${subject}»: الجدول ركن لكنه لم يجد موضعًا بلا إسقاط درسٍ من المقطع — تُقدَّم تغطية المقطع.`);
      }
    }
  }
  /* ═══ الدور التطبيقي يبقى حين يزحمه الجدول ═══
     ترتيب الكتل كان: تطبيق ← جدول (يُضاف عند غيابه) ← قيمي ← سقف. فالورقة
     التي أُعيد لها الجدول تفقد التطبيق (قِيس: 3م/ف3 بلا تطبيق وكتلتها 6ن
     تتّسع لأربعة أسئلة). القاعدة: **التطبيق والجدول معًا** لا أحدهما؛ فإن
     ضاقت الكتلة يُعلَن الإسقاط صراحةً بدل أن يسقط التطبيق صامتًا. */
  const hasApply = (): boolean => kept.some((q) => q.bloom === "apply");
  if (!hasApply()) {
    const applied = applyQuestion(subject, allElements, richSit);
    if (applied) {
      /* الضحية: سؤال نصّي تذكّر، ثم اختيار فهم، ثم أي صح/خطأ — ولا يُمسّ
         الجدول ولا الدور القيمي. */
      const rank = (q: BuiltQuestion): number =>
        RANK(q) <= 2 || q.bloom === "evaluate" || q.bloom === "apply"
          ? -1
          : q.type === "short" && q.bloom === "remember" ? 3
          : q.type === "mcq" ? 2
          : 1;
      let at = -1;
      kept.forEach((q, i) => {
        if (rank(q) <= 0) return;
        if (isOnlyOfLesson(q.lessonTitle)) return;
        if (at < 0 || rank(q) >= rank(kept[at]!)) at = i;
      });
      if (kept.length < capacity) kept.push({ ...applied, lessonTitle: richSit.title });
      else if (at >= 0) kept[at] = { ...applied, lessonTitle: kept[at]!.lessonTitle };
      else notes.push(`«${subject}»: كتلة ${part1}ن لا تتّسع لسؤال تطبيق مع ركنَي الجدول والقيمة.`);
    } else {
      /* لا معطى قابلًا للتطبيق في هذه المذكرة: يُعلَن السبب **هنا** بدل أن
         يظهر غياب التطبيق عيبًا صامتًا في الورقة. */
      /* العدد الملاحظ يُذكر: «< ثلاثة» كان يقول السبب خطأً حين يكون السبب
         عنصرًا واحدًا في المقطع كله. */
      notes.push(
        `«${subject}»: لا معطى صالحًا لسؤال تطبيق — عناصر المقطع ${allElements.length}، والتطبيق يحتاج عنصرين بحقائق على الأقل. نقص معلن لا يُلفَّق.`,
      );
    }
  }
  if (built.questions.length > kept.length) {
    notes.push(`«${subject}»: أُسقط ${built.questions.length - kept.length} سؤالًا لأن كتلة ${part1}ن تتجاوز سعتها.`);
  }

  /* ═══ الدور القيمي في تاريخ 4م (VE: ركن ثالث في نمط BEM) ═══
     كان يُبنى بنقطة واحدة فيُهمَل. الآن نقطته ≥1.5ن، وهو **قيمة لا قالب**:
     موقف معلَّل على قضية من عناصر الدرس. */
  /* الدور القيمي يُبنى حين تسمح الكتلة: تاريخ 4م **أو** أي كتلة تتّسع له
     (سؤال نصّي واحد ⇐ لا معنى لركوز قيمي في ورقة أربعة أسئلة، والمدقّق لا
     يطلبه). قِيس: ورقة 4م/ف2 (الكتلة 4ن) غاب عنها الدور فحُجبت بالتنويع. */
  const valuesFits = wantsValues || (capacity >= 5 && rule.blueprint.part1Points >= 8);
  if (valuesFits) {
    /* اسم ضميري («أنواعها»، «خصائصه») لا يصلح موضوعًا لقضية: القارئ لا يعرف
       عمّ يتحدث. ولا تُبنى قضية على حقيقة من كلمة واحدة. */
    const usable = elements.filter(
      (e) => e.named && !/^(أنواعها|أنواعه|عناصرها|عناصره|أهميته|أهميتها|خصائصه|خصائصها|مراحلها|مراحله|تعريفها|تعريفه|مكوناتها|مظاهره|مظاهرها)/.test(e.name)
        && (e.facts ?? []).some((f) => f.split(/\s+/).length >= 2 && f.trim() !== e.name.trim()),
    );
    const el = usable[0];
    if (el) {
      const vfact =
        (el.facts ?? []).find((f) => f.split(/\s+/).length >= 3) ??
        (el.facts ?? []).find((f) => f.split(/\s+/).length >= 2) ??
        el.name;
      const values: BuiltQuestion = {
        type: "short",
        part: 1,
        bloom: "evaluate",
        text: `قضية للنقاش: هل يكفي «${vfact.replace(/[.،]$/, "").slice(0, 110)}» في دراسة «${lessonAnchored(el.name, richSit.title)}»؟`,
        instruction: "قيّم العبارة في ثلاثة أسطر: أبدِ موقفك، وبرّره بمورد من مضمون الدرس.",
        answer: `يُقبل كل موقف واضح معلَّل بمضمون «${el.name}»: ${el.detail.slice(0, 180)}`,
        grounding: { element: el.name, fact: vfact, origin: "element_fact" },
      };
      /* (أ) يُدرَج إن بقيت سعة — (ب) وإلا يحلّ محل سؤال «تذكّر» (الدور الأدنى
         قيمةً في الورقة) — (ج) وإلا يُعلَن أنه لم يجد موضعًا. الركن لا يسقط
         صامتًا: الورقة تُدقَّق عليه (VE-13). */
      if (kept.length < capacity) kept.push(values);
      else {
        /* الأولوية: سؤال «تذكّر» (أدنى قيمة)، ثم سؤال اختيار «فهم»، ولا يُمسّ
           الجدول ولا التطبيق. */
        /* الوظيفي (تعريف/تنقيح) لا يُستبدل بالدور القيمي: كان `remember`
           يعطيه الدرجة 3 فيسقط سؤال «عرّف المصطلحين» من ورقة المدنية دائمًا
           (قِيس مرتين: في القطع ثم هنا). الدور القيمي يبقى ركنًا في التاريخ
           4م حيث لا وظيفي، ويُعلَن إسقاطه في المدنية بدل حجب التعريف. */
        const rank = (q: BuiltQuestion): number =>
          RANK(q) <= 2 || q.bloom === "apply" ? -1 : q.bloom === "remember" ? 3 : q.type === "mcq" ? 2 : 1;
        let at = -1;
        kept.forEach((q, i) => {
          if (rank(q) <= 0) return;
          /* لا يُسقط سؤال درسٍ وحيد: القضية القيمية ركن في 4م/تاريخ، وتغطية
             المقطع ركن في الورقة القصيرة، وهما يجتمعان إن بقيت سعة. */
          if (isOnlyOfLesson(q.lessonTitle)) return;
          if (at < 0 || rank(q) >= rank(kept[at]!)) at = i;
        });
        if (at >= 0) kept[at] = { ...values, lessonTitle: kept[at]!.lessonTitle };
        else notes.push(`«${subject}»: الدور القيمي لم يجد موضعًا — كتلة ${part1}ن ممتلئة بأسئلة أعلى حاجة.`);
      }
    } else if (wantsValues) {
      /* الركن لا يسقط صامتًا: يُعلَن سببه (نمط BEM يطلبه) */
      notes.push(`«${subject}»: لا عنصر مسمّى بصالح لحمل قضية قيمية — يُراجع محتوى المذكرة.`);
    }
  }

  /* ═══ حارس أخير: الدور القيمي والتطبيق لا يزحمان الجدول ═══
     (يُطبَّق على `kept` **قبل** تحويله إلى أسئلة — كان يُطبَّق بعد التحويل
     فلا يغيّر الورقة المطبوعة شيئًا.) */
  if (!kept.some(tableOk) && kept.length) {
    const at = kept.map((q) => (q.type === "matching" ? 1 : 0)).lastIndexOf(1);
    if (at < 0) {
      const victim = kept.map((q) => (q.bloom === "remember" ? 1 : q.type === "mcq" ? 2 : 0)).lastIndexOf(2) >= 0
        ? kept.map((q) => (q.bloom === "remember" ? 1 : q.type === "mcq" ? 2 : 0)).lastIndexOf(2)
        : kept.length - 1;
      const els = elsOf();
      if (els.length >= 3) {
        kept[victim] = {
          type: "matching",
          part: 1,
          bloom: "understand",
          text: "صنّف المعطيات الآتية في خانتها.",
          instruction: "رتّب كل عنصر من العمود الأول أمام خانته من العمود الثاني، ثم وضّح معيار ترتيبك.",
          pairs: els.slice(0, 3).map((e) => ({ left: (e.facts ?? [])[0] ?? e.name, right: e.name })),
          answer: els.slice(0, 3).map((e) => `«${(e.facts ?? [])[0] ?? e.name}» ← «${e.name}»`).join(" · "),
          grounding: { element: els[0]!.name, fact: (els[0]!.facts ?? [])[0] ?? "", origin: "element_fact" },
        };
        notes.push(`«${subject}»: أُعيد الجدول بعد أن زاحمه ركن آخر.`);
      }
    }
  }

  /* ═══ جدول من **الوضعيات المسجَّلة** حين لا تكفي عناصر المادة ═══
     ظلّ الجدول يسقط في مقطع مذكرته فقيرة العناصر («القضايا العادلة»،
     «محاكاة خطر افتراضي الزلازل») رغم وجود وضعيتين على الأقل — والتصنيف
     صفّان مسمّيان معقول (VE-13 يطلب ثلاثة، والعجز يُعلَن). */
  if (!kept.some(tableOk) && kept.length) {
    /* ═══ الصفوف من **مفاهيم المادة وحقائقها** لا من عناوين الوضعيات ═══
       كان البناء يمرّ على أسماء الوضعيات أولًا فيبحث عن كل اسم في
       `allElements` — وعنوان الوضعية ليس اسم عنصر، فلا يُطابق شيئًا، ثم
       تُلتهم الحصّة (`slice(0,3)`) بالعناوين فيبقى الجدول بصفّ أو صفّين
       ويسقط. وكان المعطى **أول حقيقة** في العنصر، وقد تكون تكرارًا لعنوانه
       نفسه أو تعليمةً («المفاهيم الأساسية: …») فتصير خانةً دائريًا.

       الصواب — أربع قواعد على `allElements` مباشرةً:
       (1) الخانة: اسم العنصر إن كان عنوانًا (≤ 8 كلمات) وإلا عنوانه المستخلص
           (أول جملة قبل النقطة) — لا جملة كاملة خانةً.
       (2) المعطى: أول حقيقة **مستقلّة** عن الخانة (لا تبدأ بها)، من كلمتين
           فأكثر، مقصوصة على حدّ كلمة — لا «مضمون «س»» ولا تكرار.
       (3) لا يلتقي معطى بخانتين، ولا تتكرّر خانة.
       (4) يكمّل عنوان الوضعية **آخرًا** وفقط إذا لم تُنتج العناصر ثلاثة
           صفوف — ولا يُقدَّم عليها (كان يُقدَّم فيُسقط عناصر المادة).
       (قِيس قبل الإصلاح: 4 أوراق بلا جدول تصنيف رغم توفّر ثلاثة عناصر). */
    type TableElement = (typeof allElements)[number];
    /* ═══ معطى الصفّ: جملة مستقلّة عن خانتها ═══
       (1) تُحذف بادئة اسم الخانة («مناطق التجمع السكاني -ماكاو…»).
       (2) وتُحذف البادئة المصدرية قبل النقطتين («المفاهيم الأساسية: …»)،
           ويُحتفظ بما بعدها إن كان جملة (لا كلمة واحدة).
       (3) بلا تكرار للخانة نفسها، ومقصوصة على حدّ كلمة. */
    const rowFor = (el: TableElement, cell: string): { left: string; right: string } | null => {
      const right = cell.replace(/[.،]$/, "").trim();
      if (right.length < 3 || NOT_A_CELL.test(right) || rows.some((r) => r.right === right)) return null;
      for (const raw of el.facts ?? []) {
        if (!isRowWorthy(raw)) continue;
        const text = factContent(raw, right);
        if (nameWords(text) < 2 || text === right) continue;
        const left = clipWords(text, 90);
        if (rows.some((r) => r.left === left)) continue;
        return { left, right };
      }
      return null;
    };
    const rows: { left: string; right: string }[] = [];
    const tableElements = allElements.filter((e) => (e.facts ?? []).length > 0);
    /* (1) عناصر المادة المسمّاة — هي التصنيف الحقيقي */
    for (const el of tableElements) {
      if (rows.length >= 3) break;
      if (!el.named) continue;
      const row = rowFor(el, cleanTitle(el.name));
      if (row) rows.push(row);
    }
    /* (2) عنصر مسمّى واحد لا يمنع صفّين آخرين: قوس التعداد صفوفًا
       («مدنية وسياسية (الحياة، الكرامة، المساواة)» ← ثلاثة صفوف بخانة واحدة)،
       ثم عنوان صريح داخل حقيقة غير مسمّاة («الصدفات: اسم طبقة…»). */
    if (rows.length < 3) {
      for (const el of tableElements) {
        if (rows.length >= 3) break;
        const paren = el.named ? splitParen(el.name) : { title: "", items: [] as string[] };
        for (const item of paren.items) {
          if (rows.length >= 3) break;
          const cell = cleanTitle(paren.title);
          if (NOT_A_CELL.test(cell) || rows.some((r) => r.left === item || r.right === cell)) continue;
          rows.push({ left: item, right: cell });
        }
        if (!el.named) {
          for (const f of el.facts ?? []) {
            if (rows.length >= 3) break;
            /* «X: هو Y» أو «X هي Y»: الخانة المصطلح ومعطاها تعريفه — وهذا
               أكثر ما تُكتب به مذكرات الأستاذ تعريفات المفاهيم. */
            const def = /^([^:：]{3,45})\s+(?:هي|هو|هى|عبارة عن)\s+(.{10,})$/u.exec(f.trim());
            const head = def
              ? ([null, def[1]!, def[2]!] as unknown as RegExpExecArray)
              : /^([^:：]{3,40})[:：]\s*(.+)$/.exec(f.trim());
            if (!head) continue;
            const inHead = /^(أهمية|أهم|خصائص|عناصر|أنواع|مراحل|مظاهر|أهداف|دور)\s+/.exec(head[1]!.trim());
            const cell = (inHead ? head[1]!.trim().slice(inHead[0].length) : head[1]!.trim()).trim();
            const rest = inHead ? head[1]!.trim() : head[2]!.trim();
            if (NOT_A_CELL.test(cell) || nameWords(cell) > 6 || nameWords(rest) < 1) continue;
            const row = rowFor({ ...el, facts: [rest] }, cell);
            if (row) rows.push(row);
          }
        }
      }
    }
    /* (3) وأخيرًا الوضعيات المسجَّلة **کمكمّل** لا كبديل (كانت تُقدَّم فتُلتهم
       الحصّة بعناوين لا تُطابق عنصرًا، ويبقى الجدول بصفّ واحد). */
    if (rows.length < 3) {
      for (const t of situationsSeen.filter((x) => !x.subject || x.subject === subject).map((x) => x.title)) {
        if (rows.length >= 3) break;
        const el = tableElements.find((e) => e.named && !rows.some((r) => r.right === cleanTitle(e.name)) && (e.name === t || t.includes(e.name)));
        if (!el) continue;
        const row = rowFor(el, cleanTitle(el.name));
        if (row) rows.push(row);
      }
    }
    const distinct = new Set(rows.map((r) => r.left)).size === rows.length;
    if (rows.length >= 3 && distinct && rows.every((r) => r.left.trim() && r.left !== r.right)) {
      const victim = kept.map((q) => (q.bloom === "remember" ? 1 : q.type === "mcq" ? 2 : 0)).lastIndexOf(2) >= 0
        ? kept.map((q) => (q.bloom === "remember" ? 1 : q.type === "mcq" ? 2 : 0)).lastIndexOf(2)
        : kept.length - 1;
      kept[victim] = {
        type: "matching",
        part: 1,
        bloom: "understand",
        text: "صنّف المعطيات الآتية في خانتها.",
        instruction: "رتّب كل معطى أمام الخانة التي ينتمي إليها، ثم وضّح في سطر معيار ترتيبك.",
        pairs: rows,
        answer: rows.map((r) => `«${r.left}» ← «${r.right}»`).join(" · "),
        grounding: { element: rows.map((r) => r.right).join(" / "), fact: rows[0]!.left, origin: "element_fact" },
      };
    } else if (rows.length) {
      /* العجز لا يُسكَت عنه: صفّان ليسا جدول تصنيف (يُحلّان بالترتيب) */
      notes.push(`«${subject}»: عناصر المقطع لا تكفي جدول تصنيف بثلاثة صفوف (توفّر ${rows.length}) — نقص معلن.`);
    }
  }

  /* تسوية أخيرة: لا جدولان في ورقة مادة واحدة — يُبقى الجدول السليم الأول
     (قِيس: 4م/ف3 بجدولين بعد إضافة جدول الوضعيات). */
  /* (يُطبَّع قبل الإخراج: الجدول الزائد يُستبدل بسؤال نصّي، لا يُحذف.) */
  /* ═══ جدول واحد **لكل مادة** في الورقة المشتركة ═══
     السقف السابق كان جدولًا واحدًا في الورقة كلها: فتُبنى الرسمية بجدول
     تاريخ ثم يُسقَط جدول الجغرافيا (فتبقى الجغرافيا بلا ركن تصنيف)، أو
     العكس. المادة وحدةُ التخطيط: لكل مادة جدولها. */
  /* المادتان من الأسئلة نفسها (subject هنا مادة **الورقة** «التاريخ
     والجغرافيا»، فالمطابقة بـ`q.subject === subject` لا تصدُق على أي سؤال
     في الورقة المشتركة ⇒ الحارس لم يكن يعمل إلا في الأوراق أحادية المادة). */
  for (const subj of [...new Set(kept.map((q) => q.subject).filter((x): x is string => Boolean(x)))]) {
    while (kept.filter((q) => q.type === "matching" && q.subject === subj).length > 1) {
      const same = kept.filter((q) => q.type === "matching" && q.subject === subj);
      const keep = same.find(tableOk) ?? same[0]!;
      const at = kept.findIndex((q) => q.type === "matching" && q.subject === subj && q !== keep);
      if (at < 0) break;
      const victimEl = elsOf().find((e) => (e.facts ?? []).some((f) => f.split(/\s+/).filter(Boolean).length >= 3));
      const victimFact = victimEl ? ((victimEl.facts ?? []).find((f) => f.split(/\s+/).filter(Boolean).length >= 3) ?? victimEl.name) : "";
      kept[at] = {
        type: "short",
        part: 1,
        bloom: "understand",
        subject: subj,
        text: victimEl ? `${victimEl.named ? `من «${victimEl.name}»: ` : ""}${clipWords(victimFact, 120)}.` : "اشرح معطى من الدرس.",
        instruction: "وضّح في سطرين ما يدلّ عليه هذا المعطى من الدرس.",
        answer: victimEl ? `الإجابة من مضمون «${victimEl.name}»: ${victimEl.detail.slice(0, 200)}.` : "شرح موصول بمضمون الدرس.",
        grounding: { element: victimEl?.name ?? "", fact: victimFact, origin: "element_fact" },
      };
      notes.push(`«${subj}»: جدول تصنيف واحد في المادة — الزائد صار سؤال شرح.`);
    }
  }
  /* ═══ آخرُ حارس: جدول واحد في الورقة كلّها ═══
     كان هذا الحارس يستبدل الجدول الزائد بسؤال شرح **بلا `subject`**، والسقف
     أعلاه يقيس لكل مادة: فجدول الجغرافيا يصير سؤالًا بلا مادة، ثم لا يراه
     سقفٌ ولا يُنسب إلى شيء (رُصد: ورقة مشتركة بمادة واحدة في الأسئلة بعد
     الإخراج). المادة تنتقل إلى السؤال البديل، والملاحظة تُنسب إلى مادة
     الجدول لا إلى مادة الورقة. */
  while (kept.filter((q) => q.type === "matching").length > 1) {
    const tables = kept.filter((q) => q.type === "matching");
    const keep = tables.find(tableOk) ?? tables[0]!;
    const at = kept.findIndex((q) => q.type === "matching" && q !== keep);
    if (at < 0) break;
    const subj = kept[at]!.subject;
    const el = elsOf().find((e) => (e.facts ?? []).some((f) => f.split(/\s+/).filter(Boolean).length >= 3));
    if (!el) { kept.splice(at, 1); continue; }
    const fact = (el.facts ?? []).find((f) => f.split(/\s+/).filter(Boolean).length >= 3) ?? el.name;
    kept[at] = {
      type: "short",
      part: 1,
      bloom: "understand",
      subject: subj,
      text: `${el.named ? `من «${el.name}»: ` : ""}${clipWords(fact, 120)}.`,
      instruction: "وضّح في سطرين ما يدلّ عليه هذا المعطى من الدرس.",
      answer: `الإجابة من مضمون «${el.name}»: ${el.detail.slice(0, 200)}.\nيُقبل: شرح موصول بمضمون الدرس.\nلا يُقبل: تعميم بلا استناد إلى الدرس.`,
      grounding: { element: el.name, fact, origin: "element_fact" },
    };
    notes.push(`«${subj ?? subject}»: جدول تصنيف واحد في الورقة — الزائد صار سؤال شرح.`);
  }

  /* ═══ تصفية أخيرة لصفوف الجدول ═══
     المسارات المتعدّدة (مولّد الحزمة، حارس الجدول، إعادة البناء) قد تُدخل
     صفًّا معطاه كلمة واحدة («سياسي ← أبعاد الصراع») — لا يصنّف شيئًا. يُسقَط
     الصفّ، وإن نزل الجدول تحت ثلاثة صفوف صار سؤال شرح ويُعلَن العجز. */
  for (let i = 0; i < kept.length; i++) {
    const q = kept[i]!;
    if (q.type !== "matching" || !q.pairs) continue;
    const rows = q.pairs.filter(solidPair);
    if (rows.length === q.pairs.length) continue;
    if (rows.length >= 3) {
      kept[i] = { ...q, pairs: rows, answer: rows.map((r) => `«${r.left}» ← «${r.right}»`).join(" · ") };
    } else {
      /* ═══ الجدول يُكمَّل لا يُطوى ═══
         كان نزول الصفوف تحت ثلاثة يحوّل الجدول إلى سؤال شرح **بلا درس**
         فيغيب ركن التصنيف (VE-13) ويضيع درس من المقطع (قِيس: 4م/ف3). المسار:
         صفوف سليمة من تعداد عناوين المقطع، ثم من عناصرها، وإلا يُعلَن النقص. */
      const counted = (() => {
        const out: { left: string; right: string }[] = [];
        for (const el of elsOf()) {
          if (out.length >= 3) break;
          const items = (el.facts ?? []).map((f) => f.trim()).filter(Boolean);
          if (items.length < 3) continue;
          const cell = cleanTitle(el.name).replace(/[.،]$/, "").trim();
          if (cell.length < 3 || NOT_A_CELL.test(cell)) continue;
          const strong = items.filter((x) => solidPair({ left: x, right: cell }));
          if (strong.length < 3) continue;
          for (const x of strong.slice(0, 3)) {
            if (out.some((r) => r.left === x || r.right === cell)) continue;
            out.push({ left: clipWords(x, 60), right: cell });
          }
        }
        return out;
      })();
      const candidates = [
        counted.length >= 3 ? { pairs: counted, answer: counted.map((r) => `«${r.left}» ← «${r.right}»`).join(" · ") } : null,
        elementTable(elsOf()),
      ].filter(Boolean) as { pairs: { left: string; right: string }[]; answer: string }[];
      const rebuilt = candidates.find((c) => c.pairs.length >= 3 && c.pairs.every(solidPair)) ?? null;
      if (rebuilt) {
        kept[i] = {
          type: "matching",
          part: 1,
          bloom: "understand",
          lessonTitle: (q as { lessonTitle?: string }).lessonTitle,
          text: "صنّف المعطيات الآتية في خانتها.",
          instruction: "رتّب كل عنصر من العمود الأول أمام خانته من العمود الثاني، ثم وضّح معيار ترتيبك.",
          pairs: rebuilt.pairs,
          answer: rebuilt.answer,
          grounding: { element: rebuilt.pairs[0]!.right, fact: rebuilt.pairs[0]!.left, origin: "element_fact" },
        };
        notes.push(`«${subject}»: أُعيد بناء الجدول بثلاثة صفوف سليمة بعد إسقاط صفوفٍ بمعطى غير معتبر.`);
      } else {
        notes.push(`«${subject}»: جدول التصنيف بقي بصفوفٍ قصيرة — عناصر المقطع لا تكفي ثلاثة صفوف سليمة (نقص معلن).`);
      }
      notes.push(`«${subject}»: جدول التصنيف نزل تحت ثلاثة صفوف بعد إسقاط صفوف مفردة — صار سؤال شرح، والعجز معلن.`);
    }
  }

  const paperStems = args.seenStems ?? new Set<string>();
  /* مقطع كل درس من وضعيات مادته: كانت كل الأسئلة تُنسب إلى مقطع الدرس الغني،
     فتُقرأ أسئلة التاريخ «من مقطع الجغرافيا» (قِيس في 12 ورقة مشتركة). */
  const segmentOfLesson = new Map<string, string>();
  for (const x of sits) if (!segmentOfLesson.has(x.title)) segmentOfLesson.set(x.title, x.segment);
  for (const q of kept)
    out.push(
      toSemesterQuestion(q, subject, richSit, 1, 0, q.lessonTitle, paperStems, segmentOfLesson.get(q.lessonTitle ?? richSit.title)),
    );

  /* ═══ التكميل من الأنماط الرسمية عند نقص العدد ═══ */
  const patterns = SIMPLE_QUESTION_PATTERNS[/مدني/.test(subject) ? "التربية المدنية" : /جغراف/.test(subject) ? "الجغرافيا" : "التاريخ"] ?? [];
  const want = rule.blueprint.part1MinQuestions;
  if (out.length < want && patterns.length) {
    const used = new Set(out.map((q) => q.text));
    for (const p of patterns) {
      if (out.length >= want) break;
      const q = patternQuestion(p, elements, subject, richSit);
      if (!q || used.has(q.text)) continue;
      /* التكميل لا يضيف نوعًا موجودًا: كان يُدخل جدول تصنيف **ثانيًا**
         في الورقة نفسها (رُصد: 4م/ف3 بجدولين). */
      if (out.some((x) => x.type === q.type)) continue;
      out.push(q);
      used.add(q.text);
      notes.push(`«${subject}»: أُكمل سؤال «${p.name}» من النمط الرسمي لأن مضمون المذكرة لم يكفِ.`);
    }
  }

  if (out.length < want) {
    notes.push(`«${subject}»: ${out.length} سؤالًا والحدّ الأدنى الرسمي ${want} — المذكرة لا تحمل مضمونًا كافيًا.`);
  }
  return out;
}

/** سندات نصّية لوضعية الإدماج من **مذكرة الأستاذ** (سطور السند/السياق).
 *  بعض المذكرات لا تحمل `resources` ولا صناديق سندات، فيُبنى الإدماج بلا
 *  سند ويُطبع ناقصًا. الاختيار: سطر يستوفي 6 كلمات على الأقل، ويُقدَّم ما فيه
 *  مؤشّر وضعية («شاهدت/في حوار/خلال/طلب») أو ما يذكر أحد عناصر الدرس. */
function sourcesFor(
  pack: (ExamSourcePack & { sources?: string[] }) | undefined,
  elements: ReturnType<typeof parseElements>,
): { label: string; text: string; origin: string }[] {
  const names = elements.filter((e) => e.named).map((e) => e.name);
  /* ═══ إحالةٌ إلى أدوات المادة ليست سندًا ═══
     «خرائط في الكتاب المدرسي ص من 81 إلى 86» سطرٌ في قائمة وسائل المذكرة،
     لا نصٌّ يُقرأ ويُوظَّف؛ وحقنه سندًا يجعل التلميذ أمام «سند» ليس نصًّا.
     الفرق عددي: إحالة بلا جملة تامّة وبذكر صفحات. */
  const isReference = (t: string): boolean =>
    /(ص\s*\d|صفحة|الصفحات|الكتاب المدرسي)/.test(t) && !/[.؟!]\s*$/.test(t);
  const lines = [
    ...(pack?.sources ?? []),
    ...(pack?.supportTexts ?? []),
    ...(pack?.resources ?? []),
  ]
    .map((t) => (t ?? "").replace(/\s+/g, " ").trim())
    /* سندٌ يُقرأ: عشر كلمات على الأقل، ولا يبدأ بقوس أو فاصل. مذكرة المصدر
       تُخزَّن شظايا («الديانة: وثنية (الإله بل العراقي، أمون المصري)») فتُعرض
       سندًا ناقصًا؛ والعشر كلمات تفصل الجملة عن الشظية عدديًّا. */
    .filter(
      (t) =>
        t.split(/\s+/).filter(Boolean).length >= 10 &&
        !isReference(t) &&
        !/^[(«"']/.test(t) &&
        !/[،؛:]\s*$/.test(t),
    );
  const score = (t: string): number =>
    (/شاهدت|في حوار|خلال|أثناء|طلب منك|صادفت|قمت بزيارة/.test(t) ? 2 : 0) +
    (names.some((n) => n.length > 3 && t.includes(n)) ? 2 : 0) +
    (t.length >= 60 && t.length <= 240 ? 1 : 0);
  const picks = lines.sort((a, b) => score(b) - score(a)).slice(0, 2);
  /* ═══ لا وضعية إدماج بلا سندٍ يُقرأ ═══
     إن لم تحمل المذكرة سندًا (شظايا فقط، أو إحالات إلى صفحات)، فالسند من
     **مضمون الدرس** نفسه: أطول حقيقة تامّة (عشر كلمات، بلا قوس). وعندئذ
     **لا يُذكر عنوان المصدر سندًا**: ««الكتاب المدرسي ص82‑86» — مصدر الدرس
     المعتمد» سطرٌ ليس نصًّا؛ مصدره يُذكر في `origin` حيث موضعه. */
  if (!picks.length) {
    const fact = elements
      .flatMap((e) => (e.facts ?? []).map((f) => factContent(f, e.name)))
      .filter((f) => f.split(/\s+/).filter(Boolean).length >= 10 && !/[()]/.test(f) && !/[،؛:]\s*$/.test(f.trim()))
      .sort((a, b) => b.length - a.length)[0];
    if (fact) {
      return [
        {
          label: "السند 1",
          text: /[.؟!]$/.test(fact) ? clipWords(fact, 220) : `${clipWords(fact, 220)} …`,
          origin: pack?.sourceRef ?? "مذكرة القسم",
        },
      ];
    }
    /* ثم **نصّ الوضعية نفسه**: جملة كاملة منه غير التي بُني عليها السياق —
       هو النصّ التربوي الأصلي، لا عنوان أداة («نص وعد بلفور 1917»). */
    const situationSentences = (pack?.problemSituation ?? "")
      .split(/[.؟!]/)
      .map((x) => x.replace(/^[\s—–-]+/, "").trim())
      .filter((x) => x.split(/\s+/).filter(Boolean).length >= 8);
    const fromSituation = situationSentences.sort((a, b) => b.length - a.length)[0];
    if (fromSituation) {
      return [
        {
          label: "السند 1",
          text: `${clipWords(fromSituation, 200)} …`,
          origin: pack?.sourceRef ?? "مذكرة القسم",
        },
      ];
    }
    /* آخر ما يُملَك: أطول سطر في المذكرة — **مقتطفًا معلنًا** بـ«…». السند
       ركن، لكن الادّعاء بأن الشظية نصٌّ تامّ أسوأ من إعلان القطع. */
    const longest = [
      ...lines,
      ...elements.flatMap((e) => (e.facts ?? []).map((f) => factContent(f, e.name))),
    ].sort((a, b) => b.length - a.length)[0];
    if (longest) {
      return [
        {
          label: "السند 1 (مقتطف)",
          text: longest.trim().startsWith("…") ? longest : `… ${clipWords(longest, 200)} …`,
          origin: pack?.sourceRef ?? "مذكرة القسم",
        },
      ];
    }
  }
  return picks
    .map((text, i) => ({
      label: `السند ${i + 1}`,
      /* القطع على حدّ كلمة يترك السند بلا نهاية: «…» تُعلن أنه مقتطف لا نقص */
      text: /[.؟!]$/.test(text) ? clipWords(text, 220) : `${clipWords(text, 220)} …`,
      origin: pack?.sourceLabels?.[i] ?? pack?.sourceRef ?? "مذكرة القسم",
    }));
}

/** قصّ نصّ على حدّ كلمة (لا يقطع الكلمة الأخيرة في منتصفها) */
function clipWords(text: string, max: number): string {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[،؛:.(]$/, "")}…`;
}

/** سؤال تطبيق: معطى من المذكرة + العنصر الذي ينطبق عليه (خيار صحيح واحد) */
function applyQuestion(
  subject: string,
  elements: ReturnType<typeof parseElements>,
  sit?: { title: string; pack?: ExamSourcePack },
): BuiltQuestion | null {
  /* ثلاثة عناصر مسمّاة **أو** مسمّاة + مجهولة: المقطع قد يحمل مفهومًا واحدًا
     مسمّى ومضمونه في عنصر مجهول اسمه، وسؤال «إلى أيِّ عنصر ينطبق؟» يبقى
     مشروعًا إذا تعدّدت العناصر (المسمّاة أولًا ليكون المشتت مفهومًا مقرَّرًا). */
  const named = [
    ...elements.filter((e) => e.named && (e.facts ?? []).length > 0),
    ...elements.filter((e) => !e.named && (e.facts ?? []).length >= 2),
  ];
  /* ═══ عنصران فقط: سؤال تطبيق مفتوح لا اختيار بأربعة ═══
     مقاطع المذكرات الفقيرة لا تحمل ثلاثة عناصر، وسؤال «إلى أيِّ عنصر ينتمي
     المعطى؟» يبقى مشروعًا بعنصرين وفراغه يُملأ بالتعليل. لا اختلاق: المعطى
     نصّ المذكرة، والجواب أحد عنصريها. */
  if (named.length < 2) return null;
  const openApply = (pool: typeof named): BuiltQuestion | null => {
    const best = pool
      .map((e) => ({
        e,
        fact: (e.facts ?? []).find((f) => f.split(/\s+/).filter(Boolean).length >= 5) ??
          (e.facts ?? []).find((f) => f.split(/\s+/).filter(Boolean).length >= 3),
      }))
      .filter((x) => x.fact)
      .sort((a, b) => (b.fact ?? "").length - (a.fact ?? "").length)[0];
    if (!best?.fact) return null;
    return {
      type: "short",
      part: 1,
      bloom: "apply",
      text: `معطى من الدرس: «${clipWords(best.fact, 140)}». إلى أيِّ عنصر ينتمي؟`,
      instruction: "بيّن العنصر الذي ينتمي إليه المعطى، ثم علّل انتماءه بسطر واحد من مضمون الدرس.",
      answer:
        `العنصر: «${best.e.name}» — لأن المعطى ورد نصًّا فيه: ${best.e.detail.slice(0, 140)}.\n` +
        `يُقبل: العنصر بلفظه مع تعليل من مضمون الدرس.\n` +
        `لا يُقبل: عنصر آخر من الدرس ولو كان قريبًا، أو تعليل عام بلا مضمون.\n` +
        `توزيع العلامة: نصف العلامة للعنصر الصحيح، ونصفها للتعليل.`,
      grounding: { element: best.e.name, fact: best.fact!, origin: "element_fact" },
    };
  };
  if (named.length < 3) {
    const content = named.filter((e) => !/(الادماج|الدماج|تقويم|مراجعه)/.test(
      (e.name ?? "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه"),
    ));
    return openApply(content.length >= 2 ? content : named);
  }
  /* معطى التطبيق **جملة**: تشخيصه من كلمة واحدة («المكتوبة») لا يقيس تطبيقًا
     بل يقيس مفردة. لا سؤال تطبيق إن لم توجد حقيقة بثلاث كلمات. */
  const hasPhrase = (e: (typeof named)[number]): boolean =>
    (e.facts ?? []).some((f) => f.split(/\s+/).length >= 3 && f.trim() !== e.name.trim());
  /* ═══ عنصر التطبيق: مسمّى **بمفهوم** أولًا ═══
     المقطع قد يحمل عنصرًا مسمّى باسم مذكرة تقويم («الإدماج الكلي») وآخر
     باسم درس؛ وسؤال «إلى أيِّ عنصر ينطبق المعطى؟» لا يصلح أن يكون جوابه
     «الإدماج الكلي». فتُقدَّم العناصر المسمّاة غير التقويمية، ثم البقية. */
  /* يُطبَّع الاسم قبل الاختبار: «الإدماج» بهمزة لا يُطابق «الادماج» — وهذا
     العيب نفسه كان يترك عناصر التقويم تُسأل عنها. */
  const normalize = (x: string): string => (x ?? "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
  const evaluationName = (x: string): boolean => /(الادماج|الدماج|تقويم|مراجعه)/.test(normalize(x));
  const ranked = [...named]
    .filter(hasPhrase)
    .sort((a, b) => Number(evaluationName(a.name)) - Number(evaluationName(b.name)));
  /* «الإدماج» يصحّ **جوابًا** إن كان المقطع كله إدماجًا، ويُقصى من الجواب
     إن وُجد غيره (المشتت يمكن أن يحمل اسمه). */
  const contentPool = ranked.filter((e) => !evaluationName(e.name));
  const pool = contentPool.length ? contentPool : ranked;

  /* ═══ اختيار المعطى: جملة **تامة الدلالة** لا شظية ═══
     قِيس على مذكرات الأستاذ (2م): اختيرت شظية «بين 10° جنوبا و81° شمالا»
     لأن فيها رقمًا، والمعطى المفهوم هو الجملة التي تحمل فاعلًا ومعنى
     («تقع آسيا في الجزء الشرقي من العالم»). الترتيب: جملة تامة فيها رقم،
     ثم جملة تامة، ثم أي حقيقة بعبارة. لا اختلاق: كله من المذكرة. */
  const wordCount = (f: string): number => f.split(/\s+/).length;
  const hasPunct = (f: string): boolean => /[.؟!؛]/.test(f);
  const scored = pool
    .filter(hasPhrase)
    .map((e) => {
      const facts = (e.facts ?? []).filter((f) => wordCount(f) >= 3 && f.trim() !== e.name.trim());
      const complete = facts.filter((f) => wordCount(f) >= 5);
      const withNum = facts.find((f) => /[\d٠-٩]|°/.test(f));
      const fact = complete.find((f) => /[\d٠-٩]|°/.test(f)) ?? complete[0] ?? withNum ?? facts[0];
      const score = (complete.length ? 3 : withNum ? 2 : 1) * (wordCount(fact ?? "") >= 5 ? 2 : 1) + (hasPunct(fact ?? "") ? 1 : 0);
      return { e, fact, score };
    })
    .filter((x) => x.fact);
  const best = scored.sort((a, b) => b.score - a.score)[0];
  const el = best?.e ?? named.find(hasPhrase);
  if (!el) return null;
  const fact = best?.fact ?? (el.facts ?? []).find((f) => f.split(/\s+/).length >= 3) ?? (el.facts ?? [])[0] ?? el.name;
  /* ═══ المشتتات: عناصر أخرى ثم أسطر من المذكرة نفسها ═══
     كلها من مادة الأستاذ؛ ولا حشو من كلمة واحدة (كل مشتت جملة أو مفهوم). */
  const others = named.filter((e) => e !== el).slice(0, 3);
  const distractors = others.map((e) => `ينتمي إلى «${e.name}»`);
  for (const bank of [ ...(sit?.pack?.resources ?? []), ...(sit?.pack?.supportTexts ?? []) ]) {
    if (distractors.length >= 3) break;
    const t = (bank ?? "").replace(/\s+/g, " ").trim();
    /* خيار من كلمة أو كلمتين ممنوع (معيار ملزِم) */
    if (t.split(/\s+/).filter(Boolean).length < 3 || distractors.some((d) => d.includes(t))) continue;
    distractors.push(clipWords(t, 110));
  }
  if (distractors.length < 3) return null;
  const options = [
    { text: `ينتمي إلى «${el.name}»`, isCorrect: true },
    ...distractors.slice(0, 3).map((text) => ({ text, isCorrect: false })),
  ];
  return {
    type: "mcq",
    part: 1,
    bloom: "apply",
    /* اسم الدرس في ترويسة الورقة لا داخل السؤال (قاعدة ملزِمة) */
    /* القصّ على حدّ كلمة: «… فرنسا المهان(حادثة» شظية مقطوعة تُقرأ خطأً */
    text: `معطى من الدرس: «${clipWords(fact, 130)}». إلى أيِّ عنصر ينطبق؟`,
    /* فعل التعليمة من **عائلة الوسم** نفسها: «حدّد» معرفة، و«وظّف» تطبيق
       (الجدول الرسمي لتصنيف المستويات). */ 
    /* فعل التعليمة من عائلة الوسم نفسها: «وظّف» و«بيّن» تطبيق في الجدول
       الرسمي، أما «حدّد» فمعرفة — فذكره هنا يُسقط الوسم (VE-04). */
    instruction: "وظّف المعطى في العنصر المناسب من الدرس، ثم بيّن في سطر واحد ما يدلّ عليه.",
    answer:
      `الصحيحة: ينتمي إلى «${el.name}» — لأن المعطى ورد نصًّا في هذا العنصر: ${el.detail.slice(0, 140)}.\n` +
      `الخيارات الأخرى عناصر أخرى من الدرس نفسه؛ نسبة معطى إلى غير عنصره خطأ في القراءة.`,
    options,
    grounding: { element: el.name, fact, origin: "element_fact" },
  };
}

/** سؤال من نمط رسمي، بمعطى حقيقي من عناصر المذكرة (لا قالب مفتوح) */
function patternQuestion(
  pattern: { name: string; description: string; bloom: string },
  elements: ReturnType<typeof parseElements>,
  subject: string,
  _sit: { title: string; segment: string; pack: ExamSourcePack },
): SemesterQuestion | null {
  const rich = elements.filter((e) => (e.facts ?? []).length > 0);
  const el = rich.find((e) => e.named) ?? rich[0];
  if (!el) return null;
  const facts = el.facts.filter((f) => f.split(/\s+/).length >= 1);
  const two = facts.slice(0, 2).join(" — ") || el.name;
  if (/تواريخ|مصطلحات|معرفي|تذكر/.test(pattern.name)) {
    return {
      id: rid(),
      type: "short",
      part: 1,
      subject,
      /* اسم مجهول («عناصر من الدرس») لا يُطبع في نصّ السؤال */
      text: `${el.named ? `من «${el.name}»: ` : ""}${two}.`,
      instruction: "حدّد بدقة ما تشير إليه المعطيات المذكورة، كما وردت في الدرس.",
      answer: `الإجابة من مضمون «${el.name}»: ${el.detail.slice(0, 200)}`,
      points: 0,
      bloom: pattern.bloom,
      meta: { grounding: { element: el.name, fact: facts[0] ?? "", origin: "element_fact" } },
    };
  }
  if (/تصنيف|مطابقة/.test(pattern.name)) {
    const other = rich.find((e) => e !== el) ?? el;
    return {
      id: rid(),
      type: "matching",
      part: 1,
      subject,
      text: `صنّف معطيات الدرس في خانتها.`,
      instruction: "رتّب كل عنصر من العمود الأول أمام خانته من العمود الثاني، ثم وضّح معيار ترتيبك.",
      pairs: [
        { left: facts[0] ?? el.name, right: el.name },
        { left: facts[1] ?? el.name, right: el.name },
        { left: (other.facts ?? [])[0] ?? other.name, right: other.name },
      ],
      answer: `«${facts[0] ?? el.name}» و«${facts[1] ?? el.name}» ← «${el.name}» · «${(other.facts ?? [])[0] ?? other.name}» ← «${other.name}».`,
      points: 0,
      bloom: pattern.bloom,
      meta: { grounding: { element: el.name, fact: facts[0] ?? "", origin: "element_fact" } },
    };
  }
  /* تطبيق قصير بتعليل: معطى من الدرس يُوظَّف في مثال */
  return {
    id: rid(),
    type: "short",
    part: 1,
    subject,
    text: `معطى من «${el.name}»: ${facts[0] ?? el.name}.`,
    instruction: "وظّف المعطى في مثال من محيطك، مع تعليلين.",
    answer: `مثال صحيح يوظّف «${facts[0] ?? el.name}» + تعليلان من مضمون «${el.name}»: ${el.detail.slice(0, 160)}`,
    points: 0,
    bloom: "apply",
    meta: { grounding: { element: el.name, fact: facts[0] ?? "", origin: "element_fact" } },
  };
}

function toSemesterQuestion(
  q: BuiltQuestion,
  subject: string,
  sit: { title: string; segment: string },
  part: 1 | 2,
  points: number,
  /** الدرس الذي يخصّه السؤال: أسئلة التغطية تُنسب إلى دروسها لا إلى الغني */
  lessonTitleOf?: string,
  /** جذوع الورقة المطبوعة: تكرار الجذع يعني سؤالًا واحدًا بصيغتين */
  seenStems?: Set<string>,
  /** مقطع درس السؤال: الورقة المشتركة تحمل مقطعين، والنسبة إلى الغني خطأ */
  segmentOf?: string,
): SemesterQuestion {
  /* ═══ سؤالان بجذع واحد في ورقة مشتركة ═══
     مادتا الورقة تُبنيان ببرنامجين مستقلّين، فإذا وقع السؤالان في الرتبة
     نفسها خرج الجذع نفسه مرتين («صنّف المعطيات الآتية في خانتها.» — سؤال
     التاريخ وسؤال الجغرافيا). والجذع في ورقة واحدة يعني: فكرة واحدة
     بصيغتين. يُنوَّع الجذع بحسب المادة، ولا يُغيَّر مضمونه. */
  const sharedStem = /^(صنّف المعطيات الآتية في خانتها|صنّف العناصر الآتية في خانتها)\.$/;
  /* ═══ جذع مكرّر = سؤال واحد بصيغتين ═══
     مادتا الورقة تُبنيان مستقلّتين، ودروس المقطع كذلك، فيقع السؤالان في
     الجذع نفسه («أيُّ ما يلي يندرج فعليًا ضمن «تقديم الوثيقة»؟» مرتين في
     4م/ف1). يُلحق بالجذع اسم درس السؤال — تسمية لا تغيير مضمون. */
  let stemText = q.text ?? "";
  if (seenStems) {
    const key = stemText.replace(/\s+/g, " ").trim();
    if (seenStems.has(key)) {
      const lesson = (lessonTitleOf ?? sit.title).trim();
      stemText = `${key.replace(/[.؟]$/, "")} (درس «${lesson}»).`;
    }
    seenStems.add(stemText.replace(/\s+/g, " ").trim());
  }
  const text =
    q.type === "matching" && sharedStem.test((q.text ?? "").trim())
      ? /جغراف/.test(subject)
        ? "أيُّ خانة من العمود الثاني ينتسب إليها كل معطى في العمود الأول؟"
        : "صنّف كل معطى من العمود الأول في خانته من العمود الثاني."
      : stemText;
  return {
    id: rid(),
    type: q.type,
    part,
    subject,
    text,
    instruction: q.instruction,
    /* السياق لا يتكرّر: بعض المولّدات تضع نص الوضعية في `text` و`context` معًا،
       فيُطبع مرتين في الورقة (رُصد في 4م/ف1). يبقى في `context` وحده. */
    ...(q.context && !q.text.includes(q.context.slice(0, 40)) ? { context: q.context } : {}),
    answer: q.answer,
    points,
    bloom: q.bloom,
    ...(q.options?.length ? { options: q.options } : {}),
    ...(q.pairs?.length ? { pairs: q.pairs } : {}),
    ...(q.sources?.length ? { sources: q.sources } : {}),
    /* الوسم الوظيفي: آخر حقل كان يسقط (بعد `toSemesterQuestion`) فتضيع
       وظيفة السؤال من الورقة النهائية رغم وجودها في المخرَج الخام. */
    ...((q as { functional?: "definition" | "discrimination" }).functional
      ? { functional: (q as { functional?: "definition" | "discrimination" }).functional }
      : {}),
    meta: {
      ...(q.grounding ? { grounding: q.grounding } : {}),
      lessonTitle: lessonTitleOf ?? sit.title,
      segment: segmentOf ?? sit.segment,
    },
  };
}

/* ─────────────────────────── الزمن ─────────────────────────── */

/**
 * دقائق الجزء الأول: 40 دقيقة لكتلة 12ن (ورقة حقيقية في ساعة).
 * الكتلة 6ن ⇒ 20د، و9ن ⇒ 30د، و12ن ⇒ 40د.
 */
export const minutesFor = (part1: number): number => Math.max(12, Math.round((part1 / 12) * 40));

/**
 * كلفة السؤال بالدقائق: الاختيار 2، النصّي 3، الجدول والتعليل 4.
 * التلميذ يقرأ أربعة خيارات ويقارنها، ويكتب سطرين في النصّي، ويرتّب أزواجًا
 * ويعلّل في الجدول — والزمن هو ما يقرّر إن كانت الورقة تُنجَز في حصتها.
 */
export const costOf = (q: { type?: string; bloom?: string }): number =>
  q.type === "matching" || q.bloom === "evaluate" || q.bloom === "analyze" ? 4 : q.type === "mcq" ? 2 : 3;

/* ─────────────────────────── النقاط ─────────────────────────── */

/** توزيع كتلة نقاط على أسئلة: كل سؤال ≥1.5ن، والمجموع = الكتلة بالضبط */
function q_points_assign(qs: SemesterQuestion[], total: number): void {
  const n = qs.length;
  if (!n) return;
  const half = (x: number): number => Math.round(x * 2) / 2;
  let rest = half(total);
  const minEach = 1.5;
  /* (أ) الهامش: 1.5ن لكل سؤال إن وفّرت الكتلة — وحدة التوزيع نصف نقطة */
  const each = half(Math.min(minEach, rest / n));
  for (const q of qs) q.points = each;
  rest = half(rest - each * n);
  /* (ب) الباقي بالتساوي على الأسئلة، ثم ما تبقّى (0.5) على الأول:
         المجموع = الكتلة ولو نقص عدد الأسئلة عن الكفاية. */
  let i = 0;
  while (rest >= 0.5 && i < n * 200) {
    qs[i % n]!.points = half((qs[i % n]!.points ?? 0) + 0.5);
    rest = half(rest - 0.5);
    i++;
  }
}

/** يوزّع نقاط كل مادة على أسئلتها الجزئية بحيث تساوي كتلتها الرسمية بالضبط */
function rebalance(
  questions: SemesterQuestion[],
  level: string,
  subjects: string[],
  includeIntegration: boolean,
  notes: string[],
): void {
  for (const subject of subjects) {
    const rule = getAssessmentRule(level, subject);
    const simple = questions.filter((q) => q.subject === subject && q.part === 1);
    const integ = questions.filter((q) => q.subject === subject && q.part === 2);
    const want1 = rule.blueprint.part1Points;
    const want2 = includeIntegration ? rule.blueprint.part2Points : 0;
    /* الإدماج: نقطته الرسمية كاملة (لا تُجزَّأ) */
    for (const q of integ) q.points = want2;
    if (!simple.length) continue;
    /* ═══ التوزيع بلا وزن رمزي ═══
       الوحدة نصف نقطة؛ وكل سؤال يأخذ **أكبر قيمة متاحة** بحيث لا ينزل أي
       سؤال عن 1.5ن (دونها يُهمَل في التصحيح) ولا يتجاوز نصيبه المصروفُ ذيلًا.
       ثم يُوزَّع الباقي على الأسئلة بالتساوي، وما تبقّى (≤0.5) على الأول. */
    q_points_assign(simple, want1);
    const tiny = simple.filter((q) => (q.points ?? 0) < 1.5);
    if (tiny.length) {
      notes.push(`«${subject}»: ${tiny.length} سؤال بوزن <1.5ن — المذكرة تحمل أسئلة أكثر من كتلة النقاط.`);
    }
  }
}

/* ─────────────────────────── العنوان ─────────────────────────── */

const SEMESTER_LABEL: Record<1 | 2 | 3, string> = { 1: "الأول", 2: "الثاني", 3: "الثالث" };

function paperTitleOf(level: string, subject: string, semester: 1 | 2 | 3, fromMemos = false): string {
  const base = `التقويم التحصيلي للفصل ${SEMESTER_LABEL[semester]} — ${subject} — ${level}`;
  /* مصدر الورقة يُعلَن في عنوانها: أوراق المذكرات تُعرَف من أوراق الوضعيات. */
  return fromMemos ? `${base} — من مذكرات الأستاذ` : base;
}

/** مستوى مختصر (يُصدَّر لتقارير التصدير) */
export const levelShortOf = (level: string): string => levelIdOf(level);
