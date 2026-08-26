import type { UnitCandidate } from "./types";

/* ============================================================
 * استخراج النص من الوثائق + تطبيع العربية من PDF
 * + كشف مرشحي الوحدات (محلل قواعدي صُمم على وثائق منهاج حقيقية)
 * ============================================================ */

/** كلمات شائعة ومجالية لاختيار اتجاه السطر الصحيح */
const DIRECTION_WORDS = [
  "الوحدة", "المجال", "المقطع", "المستوى", "المادة", "التعليم", "السنة",
  "الطبيعة", "الحياة", "اللغة", "الرياضيات", "التاريخ", "الجغرافيا",
  "علوم", "التربية", "الجزائر", "الإنسان", "المنهاج", "الكفاءة", "الهدف",
  "في", "من", "على", "إلى", "عن", "التي", "الذي", "لدى", "عند", "دور",
];

function scoreDirection(line: string): number {
  const tokens = line.split(/[\s:،؛,.«»()[\]{}"'’\-–—]+/).filter(Boolean);
  let score = 0;
  for (const token of tokens) {
    if (token.length < 2) continue;
    for (const word of DIRECTION_WORDS) {
      if (token === word || token.includes(word) || (word.includes(token) && token.length >= 3)) {
        score++;
        break;
      }
    }
  }
  return score;
}

/** عكس سطر مع إصلاح اتجاه الأرقام واللاتينية */
function reverseLine(line: string): string {
  const reversed = [...line].reverse().join("");
  return reversed.replace(/[0-9٠-٩]+(?:[.,][0-9٠-٩]+)?|[A-Za-z]+/g, (run) =>
    [...run].reverse().join(""),
  );
}

/**
 * تطبيع نص عربي مستخرج من PDF:
 * NFKC لتحويل أشكال العرض إلى حروف قياسية، ثم تصحيح الأسطر المعكوسة بصريًا.
 */
export function normalizeArabicText(raw: string): string {
  const text = raw.normalize("NFKC");
  const lines = text.split(/\r?\n/);
  const fixed = lines.map((line) => {
    if (!/[\u0600-\u06FF]/.test(line)) return line;
    const straightScore = scoreDirection(line);
    const reversed = reverseLine(line);
    const reversedScore = scoreDirection(reversed);
    return reversedScore > straightScore ? reversed : line;
  });
  return fixed.join("\n");
}

/**
 * إصلاح شوائب قلب اللام الشائعة في PDF العربي (على نسخة الكشف فقط، لا المعروضة):
 * «املنهاج» → «المنهاج»، «االبتدائي» → «الابتدائي»، «اولحدة» → «الوحدة»
 * القاعدة: كلمة تبدأ بـ ا ثم حرف X ثم ل → تُعاد إلى ال + X
 */
export function fixLamArtifacts(text: string): string {
  return text
    .replace(/\u0640/g, "") // حذف التطويل (ـ)
    .split(/(\s+)/)
    .map((word) => {
      const match = word.match(/^ا([^ل\s\u0640])ل(.+)$/);
      if (match && /[\u0621-\u064A]/.test(match[1]!)) {
        return `ال${match[1]}${match[2]}`;
      }
      return word;
    })
    .join("");
}

/* ============================================================
 * كشف مرشحي الوحدات
 * ============================================================ */

/** سطر يبدأ بعبارة وحدة صريحة */
const UNIT_HEAD =
  /^(?:الوحدة|الوضعية|المقطع|المحور|المدخل|الميدان|الدرس)\s*(?:الأولى?|الثاني[ةه]?|الثالث[ةه]?|الرابع[ةه]?|الخامس[ةه]?|السادس[ةه]?|السابع[ةه]?|الثامن[ةه]?|التاسع[ةه]?|العاشر[ةه]?|[0-9٠-٩]+|[أ-ي]*)?\s*[:：\t*\-–—]?\s*(.*)$/;
/** عنوان مجال */
const DOMAIN_LINE =
  /^(?:المجال|الميدان)\s*(?:الأولى?|الثاني[ةه]?|الثالث[ةه]?|الرابع[ةه]?|الخامس[ةه]?|[0-9٠-٩]+)?\s*[:：\t\-–—]\s*(.{2,100})$/;
/** سطر فهرس: عنوان ثم نقاط ثم رقم صفحة (أو العكس في RTL) */
const TOC_LINE = /^(?:[0-9٠-٩]+\s+)?(.{5,90}?)\s*\.{4,}\s*[0-9٠-٩]*$/;
/** سطر مرقم بفاصل */
const NUMBERED_LINE = /^\s*[0-9٠-٩]+\s*[).\t:\-–—]\s*(.{3,100})$/;

const BARE_ORDINALS =
  /^(?:الأولى?|الثاني[ةه]?|الثالث[ةه]?|الرابع[ةه]?|الخامس[ةه]?|السادس[ةه]?|السابع[ةه]?|الثامن[ةه]?|التاسع[ةه]?|العاشر[ةه]?|الأوىل|الوحدة|الوضعية|المقطع|المجال|المحور)\s*[0-9٠-٩]*$/;

function isLikelyTitle(line: string): boolean {
  const clean = line.trim();
  if (clean.length < 3 || clean.length > 70) return false;
  if (/^[-•*—–]/.test(clean)) return false; // نقاط نشاط
  if (/\.{3,}/.test(clean)) return false; // فهرس
  if (BARE_ORDINALS.test(clean)) return false; // ترتيب مجرد
  if (/^(?:تقويم|دعم|أهداف|أنشطة|توجيهات|ملاحظات|الوسائل|المدة)/.test(clean)) return false;
  return true;
}

/** استخراج مرشحي الوحدات من نص المنهاج */
export function detectUnitCandidates(text: string): UnitCandidate[] {
  const detection = fixLamArtifacts(text);
  const lines = detection.split(/\r?\n/);
  const candidates: UnitCandidate[] = [];
  const seen = new Set<string>();
  let currentDomain = "";

  const push = (title: string, checked: boolean, context: string) => {
    const clean = title
      .replace(/^[\s\-–—:،*]+/, "")
      .replace(/\s+/g, " ")
      .replace(/\.{2,}.*$/, "")
      .replace(/[.،؛:]+$/, "")
      .trim();
    if (clean.length < 3 || clean.length > 120) return;
    if (!/[\u0600-\u06FF]/.test(clean)) return;
    if (BARE_ORDINALS.test(clean)) return;
    if (seen.has(clean)) return;
    seen.add(clean);
    candidates.push({
      id: `cand-${candidates.length}`,
      title: clean,
      context: context.trim().slice(0, 160),
      domain: currentDomain || undefined,
      checked,
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (!line) continue;

    /* المجال الجاري */
    const domainMatch = line.match(DOMAIN_LINE);
    if (domainMatch?.[1]) {
      const value = domainMatch[1].trim();
      if (value.length <= 60 && !value.includes("\t")) {
        currentDomain = value;
        continue;
      }
    }

    /* نمط صريح: الوحدة N: العنوان — أو العنوان في السطر التالي */
    const headMatch = line.match(UNIT_HEAD);
    if (headMatch) {
      let rest = (headMatch[1] ?? "").trim();
      if (rest.length > 80 || /^[-•*]/.test(rest)) rest = "";
      if (rest.length >= 3 && !BARE_ORDINALS.test(rest)) {
        push(rest, true, lines[i + 1] ?? "");
      } else {
        // العنوان في السطر التالي (بنية شائعة في الجداول)
        const next = (lines[i + 1] ?? "").trim();
        const next2 = (lines[i + 2] ?? "").trim();
        if (isLikelyTitle(next)) {
          push(next, true, next2);
        } else {
          push(line.replace(/\t/g, " "), true, next);
        }
      }
      continue;
    }

    /* أسطر الفهرس (عنوان .... رقم) — مقترحات غير محددة مسبقًا */
    const tocMatch = line.match(TOC_LINE);
    if (tocMatch?.[1] && isLikelyTitle(tocMatch[1])) {
      push(tocMatch[1], false, "");
      continue;
    }

    /* أسطر مرقمة بسيطة — مقترحات */
    const numbered = line.match(NUMBERED_LINE);
    if (numbered?.[1] && isLikelyTitle(numbered[1])) {
      push(numbered[1], false, "");
    }
  }

  return candidates.slice(0, 300);
}

/** معلومات الوثيقة المستخرجة */
export interface ExtractedDocument {
  fileName: string;
  fileType: "pdf" | "docx" | "txt";
  pages?: number;
  characters: number;
  text: string;
  candidates: UnitCandidate[];
  warning?: string;
}

/** استخراج النص حسب نوع الملف */
export async function extractDocumentText(
  buffer: Buffer,
  fileType: "pdf" | "docx" | "txt",
  options?: { firstPage?: number; lastPage?: number },
): Promise<{ text: string; pages?: number; warning?: string }> {
  if (fileType === "pdf") {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
      const params: Record<string, number> = {};
      if (options?.firstPage) params.first = options.firstPage;
      if (options?.lastPage) params.last = options.lastPage;
      const result = await parser.getText(params);
      const text = result.text ?? "";
      const pages = result.total ?? undefined;
      if (text.replace(/\s/g, "").length < 20) {
        return {
          text: "",
          pages,
          warning:
            "لم يُستخرج نص من الملف — غالبًا PDF ممسوح ضوئيًا (صور) ويحتاج OCR غير المتوفر في هذه النسخة. جرّب نسخة نصية من الوثيقة أو ملف Word/TXT.",
        };
      }
      return { text, pages };
    } finally {
      void parser.destroy();
    }
  }
  if (fileType === "docx") {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value };
  }
  return { text: buffer.toString("utf-8") };
}

/** كشف نوع الملف من اسمه */
export function detectFileType(fileName: string): "pdf" | "docx" | "txt" | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".docx")) return "docx";
  if (lower.endsWith(".txt") || lower.endsWith(".md") || lower.endsWith(".csv")) return "txt";
  return null;
}
