/**
 * تشخيص أوراق التقويم **المحفوظة فعلًا** — قاعدة البيانات هي المرجع.
 *
 * ═══ لماذا (tgm156) ═══
 * كل ما قِيس حتى الآن كان على المخرَج اللحظي أو على عيّنة أُعيد توليدها.
 * والورقة التي يراها الأستاذ في مكتبته هي الصفّ المحفوظ: `questions`, `content`,
 * `validation`, `needsReview`. وقياسُ الإنتاج الفعلي (61 ورقة في Supabase،
 * 2026-09-21 → 2026-11-29) أعطى أرقامًا لا تُرى من الاختبارات:
 *
 *   • 58 من 61 ورقة **بلا جدول تصنيف** (pairs ≥ 3) — وليس 4م وحده.
 *   • 58 من 61 **بلا دور قيمي في الجزء الأول**.
 *   • 53 من 61 **بلا شبكة تصحيح رقمية** (العيب الذي أغلقته tgm155).
 *   • 27 من 30 ورقة مُعلَّمة «يحتاج مراجعة» بلا جدول، و**29 من 29** من
 *     الأوراق «المتحقَّقة آليًا» بلا جدول ⇒ الوسم «متحقق» لا يدلّ على البنية
 *     إطلاقًا، وهو بالضبط ما تنبّه إليه VE-13.
 *   • مجموع نقاط الأسئلة = 20 النقطة المعلنة في **61/61**: لا انحراف حسابي.
 *
 * هذه الوحدة تحوّل ذلك القياس إلى أداة دائمة: تأخذ أوراقًا كما هي مخزَّنة
 * (بلا اتصال بقاعدة البيانات — مدخل صريح) وتُرجع الأعداد. لا تكتب ولا تصلح.
 */
import { auditPaperQuality, type Paper, type PaperContext } from "./exam-paper-quality";

export interface StoredPaper {
  id?: string;
  title?: string;
  /** الحالة المخزَّنة (validation.state) — تُقارن بما يقوله التدقيق */
  storedState?: string | null;
  storedScore?: number | string | null;
  totalPoints?: number | null;
  durationMin?: number | null;
  questions: NonNullable<Paper["questions"]>;
}

export interface DiagnosisRow {
  id: string;
  /** هل استُخرج المستوى من العنوان فعلًا، أم فُرض افتراضًا (الرابعة)؟ */
  levelFromTitle: boolean;
  questions: number;
  tables: number;
  valuesInPart1: number;
  integrations: number;
  hasNumericGrid: boolean;
  pointsSum: number;
  pointsMatch: boolean;
  /** ما يقوله التدقيق الحالي */
  verdict: "clean" | "review" | "blocked";
  blocking: string[];
  /** هل الحالة المخزَّنة تتفق مع الحكم؟ */
  storedState?: string | null;
  agreesWithStored: boolean | null;
}

const NUMERIC_GRID = /(\d+(?:[.,]\d+)?)\s*(?:نقطة|نقطه|ن)(?![\u0621-\u064A])/;

/** تدقيق ورقة مخزَّنة واحدة بمعلومة المستوى/المادة المستخرجة من عنوانها */
export function diagnoseStoredPaper(paper: StoredPaper): DiagnosisRow {
  /* تحذير صادق: عنوان الورقة في الإنتاج كثيرًا ما يخلو من المستوى
     («التقويم التحصيلي في مادة: التاريخ والجغرافيا»)، فيُفترض الرابعة.
     وحين يُفترض المستوى تُقرأ أدواره البنيوية (VE-13) على غير ورقتها.
     لذلك يُعلن الصفّ نفسه: `levelFromTitle` — لا يُخفى الافتراض. */
  const title = paper.title ?? "";
  const levelFromTitle = /الأولى|الثانية|الثالثة|الرابعة|أولى|ثانية|ثالثة|رابعة/.test(title);
  const level =
    /الأولى/.test(paper.title ?? "") ? "السنة الأولى متوسط"
      : /الثانية/.test(paper.title ?? "") ? "السنة الثانية متوسط"
        : /الثالثة/.test(paper.title ?? "") ? "السنة الثالثة متوسط"
          : "السنة الرابعة متوسط";
  const subject = /مدني/.test(paper.title ?? "") ? "التربية المدنية" : "التاريخ والجغرافيا";
  const ctx: PaperContext = {
    level,
    subject,
    semesters: [1],
    mode: "paper-only",
    expectStructuralRoles: true,
    expectScoringGrid: true,
    verbLevelFromText: true,
  };
  const report = auditPaperQuality(
    { title: paper.title, questions: paper.questions, totalPoints: paper.totalPoints ?? undefined, durationMin: paper.durationMin ?? undefined },
    ctx,
  );
  const pointsSum = Math.round(paper.questions.reduce((n, q) => n + (Number(q.points) || 0), 0) * 10) / 10;
  const verdict: DiagnosisRow["verdict"] =
    report.blockingFindings.length > 0 ? "blocked" : report.requiresHumanReview ? "review" : "clean";
  const stored = paper.storedState ?? null;
  /* «متحقق آليًا» يدّعي السلامة ⇒ يوافق الحكم فقط إن لم يوجد عيب حاجز.
     «يحتاج مراجعة» يوافق ما دام التدقيق لا يقول «clean». */
  const agreesWithStored =
    stored === null ? null : stored === "validated" ? verdict !== "blocked" : stored === "needs_review" ? verdict !== "clean" : null;
  return {
    id: paper.id ?? "",
    levelFromTitle,
    questions: paper.questions.length,
    tables: paper.questions.filter((q) => q.type === "matching" && (q.pairs ?? []).filter((p) => (p.left ?? "").trim() && (p.right ?? "").trim()).length >= 3).length,
    valuesInPart1: paper.questions.filter((q) => (q.part ?? 1) === 1 && (q.bloom === "evaluate" || /خذ\s*موقف|أبدِ\s*رأيك|قيّم/.test(q.instruction ?? ""))).length,
    integrations: paper.questions.filter((q) => q.type === "integration" || q.part === 2).length,
    hasNumericGrid: paper.questions.some((q) => NUMERIC_GRID.test(q.answer ?? "")),
    pointsSum,
    pointsMatch: paper.totalPoints == null || Math.abs(pointsSum - Number(paper.totalPoints)) < 1e-9,
    verdict,
    blocking: report.blockingFindings,
    storedState: stored,
    agreesWithStored,
  };
}

/** تشخيص قائمة أوراق مخزَّنة بالترتيب نفسه */
export function diagnoseAll(papers: StoredPaper[]): DiagnosisRow[] {
  return papers.map((p) => diagnoseStoredPaper(p));
}

export interface DiagnosisSummary {
  papers: number;
  /** أوراق لم يُذكر مستواها في العنوان ⇒ أدوار VE-13 مقروءة على افتراض */
  assumedLevel: number;
  withoutTable: number;
  withoutValuesInPart1: number;
  withoutNumericGrid: number;
  pointsMismatch: number;
  blocked: number;
  review: number;
  clean: number;
  /** أوراق مخزَّنة «متحقَّقة» والتدقيق يعتبرها محجوبة */
  validatedButBlocked: number;
  rows: DiagnosisRow[];
}

/** تجميع صفوف التشخيص إلى الأعداد التي تُعرض في التقرير */
export function summarizeDiagnosis(rows: DiagnosisRow[]): DiagnosisSummary {
  return {
    papers: rows.length,
    assumedLevel: rows.filter((r) => !r.levelFromTitle).length,
    withoutTable: rows.filter((r) => r.tables === 0).length,
    withoutValuesInPart1: rows.filter((r) => r.valuesInPart1 === 0).length,
    withoutNumericGrid: rows.filter((r) => !r.hasNumericGrid).length,
    pointsMismatch: rows.filter((r) => !r.pointsMatch).length,
    blocked: rows.filter((r) => r.verdict === "blocked").length,
    review: rows.filter((r) => r.verdict === "review").length,
    clean: rows.filter((r) => r.verdict === "clean").length,
    validatedButBlocked: rows.filter((r) => r.storedState === "validated" && r.verdict === "blocked").length,
    rows,
  };
}

/** سطور تقرير عربية جاهزة للعرض — أرقام فقط، بلا تفسير مُجمَّل */
export function diagnosisLines(summary: DiagnosisSummary): string[] {
  const pct = (n: number) => (summary.papers ? Math.round((n / summary.papers) * 100) : 0);
  return [
    `الأوراق المفحوصة: ${summary.papers}`,
    `بلا جدول تصنيف: ${summary.withoutTable} (${pct(summary.withoutTable)}%)`,
    `بلا دور قيمي في الجزء الأول: ${summary.withoutValuesInPart1} (${pct(summary.withoutValuesInPart1)}%)`,
    `بلا شبكة تصحيح رقمية: ${summary.withoutNumericGrid} (${pct(summary.withoutNumericGrid)}%)`,
    `مجموع النقاط ≠ المعلن: ${summary.pointsMismatch}`,
    `حكم التدقيق: محجوبة ${summary.blocked} · مراجعة ${summary.review} · سليمة ${summary.clean}`,
    `مخزَّنة «متحقَّقة آليًا» والتدقيق يحجبها: ${summary.validatedButBlocked}`,
    `مستوى غير معلن في العنوان (افتراض الرابعة): ${summary.assumedLevel}`,
  ];
}
