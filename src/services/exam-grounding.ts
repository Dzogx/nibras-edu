import { VERIFIED_FACTS } from "@/data/verified-facts";
import { LAB_SETS } from "@/data/lab-documents";
import type { ExamSourcePack } from "@/services/exam-source-pack";

export interface GroundableQuestion {
  text?: string;
  context?: string;
  document?: string;
  instruction?: string;
  type?: string;
  part?: number;
  bloom?: string;
  sources?: { label?: string; text?: string; origin?: string }[];
}

const YEAR_RE = /\b(1[8-9]\d{2}|20[0-2]\d)\b/g;
const DATE_RE = /\b\d{1,2}\/\d{1,2}\/\d{4}\b/g;
const MEDIA_RE = /جريدة|الجزيرة|فيسبوك|يوتيوب|ويكيبيديا|twitter|instagram/i;

function blobOf(q: GroundableQuestion): string {
  const src = (q.sources ?? []).map((s) => `${s.label ?? ""} ${s.text ?? ""} ${s.origin ?? ""}`).join(" ");
  return `${q.text ?? ""} ${q.context ?? ""} ${q.document ?? ""} ${q.instruction ?? ""} ${src}`;
}

export function packCorpus(packs: ExamSourcePack[]): string {
  return packs
    .map((p) =>
      [
        p.title,
        p.sourceRef,
        p.verifiedFrom,
        p.problemSituation,
        p.competency,
        p.compositeCompetency,
        ...(p.resources ?? []),
        ...(p.memoObjectives ?? []),
        ...(p.bloomTags ?? []).map((t) => t.element),
        ...(p.learningElements ?? []),
        ...(p.sourceLabels ?? []),
        ...(p.supportTexts ?? []),
        ...(p.instructions ?? []).flatMap((i) => [i.text, i.supports, i.knowledge]),
      ]
        .filter(Boolean)
        .join(" "),
    )
    .join("\n");
}

/** حارس صحة: تواريخ وأصول سندات إما من الحزمة أو تُوسم للمراجعة */
export function auditExamGrounding(questions: GroundableQuestion[], corpus = ""): string[] {
  const issues: string[] = [];
  const pack = corpus.replace(/\s+/g, " ");
  const hasPack = pack.replace(/\s/g, "").length > 12;
  /* تواريخ بنوك السندات الحقيقية مقبولة بذاتها — لا تُوسم كتاريخ مخترع */
  const verified = [
    ...VERIFIED_FACTS.map((f) => `${f.value} ${f.event}`),
    ...LAB_SETS.flatMap((s) => s.events.map((e) => `${e.year} ${e.label}`)),
  ].join(" ");

  questions.forEach((q, i) => {
    const n = i + 1;
    const local = blobOf(q);
    for (const src of q.sources ?? []) {
      const origin = (src.origin ?? "").trim();
      if (!origin || /غير متوفر|لا تخترع|اختلق/.test(origin)) {
        issues.push(`الوضعية ${n}: سند «${src.label || "بدون اسم"}» بلا أصل موثّق من الكتاب أو الحزمة.`);
      }
    }
    if (MEDIA_RE.test(local) && hasPack && !MEDIA_RE.test(pack)) {
      issues.push(`الوضعية ${n}: إشارة إلى وسيلة إعلام غير واردة في الحزمة — لا تُعتمد قبل المراجعة.`);
    }
    if (!hasPack) return;
    const years = local.match(YEAR_RE) ?? [];
    const dates = local.match(DATE_RE) ?? [];
    for (const token of [...new Set([...years, ...dates])]) {
      if (!pack.includes(token) && !verified.includes(token)) {
        issues.push(`الوضعية ${n}: التاريخ «${token}» غير وارد في حزمة السندات.`);
      }
    }
  });

  return issues.slice(0, 12);
}

const BLOOM_OK = /^(remember|understand|apply|analyze|synthesize|evaluate)$/;

function normalizeAr(s: string): string {
  return s.replace(/[^\u0600-\u06FFa-zA-Z0-9]/g, " ").replace(/\s+/g, " ").trim();
}

/** عبارات الموارد والمضامين التي يحق للسؤال أن يلمسها. */
export function packCoverageTerms(packs: ExamSourcePack[]): string[] {
  const raw: string[] = [];
  for (const p of packs) {
    raw.push(...(p.learningElements ?? []));
    raw.push(...(p.resources ?? []));
    raw.push(...(p.memoObjectives ?? []).map((t) => t.replace(/\([^)]*\)/g, "")));
    raw.push(...(p.bloomTags ?? []).map((t) => t.element));
    for (const ins of p.instructions ?? []) {
      if (ins.knowledge) raw.push(ins.knowledge);
    }
  }
  return [...new Set(raw.map((t) => normalizeAr(t)).filter((t) => t.length >= 3))];
}

function termHits(blob: string, terms: string[]): string[] {
  const n = normalizeAr(blob);
  if (!n) return [];
  return terms.filter((term) => {
    if (n.includes(term)) return true;
    return term.split(" ").some((w) => w.length >= 4 && n.includes(w));
  });
}

function isIntegration(q: GroundableQuestion): boolean {
  return q.type === "integration" || q.part === 2;
}

/**
 * بعد التوليد: السؤال يلمس موارد الحزمة، الإدماج عنصرين، وبلوم موجود.
 * بلا مصطلحات في الحزمة لا نُعلّم شيئاً (لا نعاقب ورقة بلا مخطط).
 */
export function auditExamCoverage(questions: GroundableQuestion[], packs: ExamSourcePack[]): string[] {
  const terms = packCoverageTerms(packs);
  const issues: string[] = [];
  questions.forEach((q, i) => {
    const n = i + 1;
    if (!q.bloom || !BLOOM_OK.test(String(q.bloom))) {
      issues.push(`الوضعية ${n}: بلا مستوى بلوم معتمد (تذكّر/فهم/تطبيق/تحليل/تركيب/تقويم).`);
    }
    if (!terms.length) return;
    const hits = termHits(blobOf(q), terms);
    if (isIntegration(q)) {
      if (hits.length < 2) {
        issues.push(`الوضعية ${n} (إدماج): توظّف أقل من عنصرين من موارد المخطط أو مضامين المذكرة.`);
      }
    } else if (hits.length < 1) {
      issues.push(`الوضعية ${n}: لا تذكر موردًا أو مضمونًا من الحزمة — راجع الكفاءة المختارة.`);
    }
  });
  return issues.slice(0, 8);
}
