import type { ExamSourcePack } from "@/services/exam-source-pack";

export interface GroundableQuestion {
  text?: string;
  context?: string;
  document?: string;
  instruction?: string;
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
      if (!pack.includes(token)) {
        issues.push(`الوضعية ${n}: التاريخ «${token}» غير وارد في حزمة السندات.`);
      }
    }
  });

  return issues.slice(0, 12);
}
