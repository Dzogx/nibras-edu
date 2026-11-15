import { VERIFIED_FACTS } from "@/data/verified-facts";
import type { AssessmentContent, Question } from "@/schemas/assessment";

/* ============================================================
 * النسخة الاحتياطية (ب) — ورقة أ/ب
 *
 * الفكرة مقتبسة من تجربة DIHEM PRO («نسخة احتياطية بضغطة زر»)،
 * بصيغة تربوية أصدق: ورقتان متكافئتان تقويميًا، لا نسخة مكررة.
 *
 * القواعد الحاكمة:
 *  • لا اختلاق: كل تاريخ/رقم في النسخة ب من نفس بنك الحقائق
 *    الموثقة (VERIFIED_FACTS) أو جدول السكان الرسمي.
 *  • لا خروج عن المقطع: التدوير محصور في حقائق مقطع الورقة نفسها،
 *    فلا تظهر «حقوق الإنسان» في تقويم الثورة التحريرية.
 *  • تكافؤ تقويمي: نفس البنية والنقاط والزمن — لا يُظلم تلميذ ب.
 *  • حتمية: نفس البذرة ← نفس الورقة (لا مفاجآت بين طبعتين).
 *  • إن تعذّر التدوير بأمان (عائلة صغيرة/خريطة ناقصة) يبقى السؤال
 *    كما هو: السلامة قبل «الاختلاف لأجل الاختلاف».
 * ============================================================ */

export interface ExamBackupOptions {
  /** بذرة حتمية — عادةً معرّف الوثيقة الأصلية */
  seed?: string;
  /** معرّف الورقة الأصلية (أ) */
  backupOf?: string;
  /** وسم النسخة؛ الافتراضي «ب» */
  label?: string;
}

const VARIANT_SUFFIX = " — نسخة احتياطية (ب)";

/** اسم الحدث بلا تاريخه/أقواسه — مطابق حرفيًا لدالة المحرك (targetName) */
export function factName(event: string): string {
  const paren = (event.match(/[（(]([^)）]*)[)）]/) ?? [])[1]?.trim() ?? "";
  let name = event
    .replace(/[（(][^)）]*[)）]/g, "")
    .replace(/—.*$/, "")
    .replace(/\b(1[5-9]|20)\d{2}\b/g, "")
    .replace(/\b\d{1,2}\s+(?:جانفي|فيفري|مارس|أفريل|ماي|جوان|جويلية|أوت|سبتمبر|أكتوبر|نوفمبر|ديسمبر)(?![ء-ي])/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (name.split(" ").length < 2 && paren) {
    name = `${name} ${paren.replace(/[،,]\s*/g, " و")}`.trim();
  }
  return name;
}

/* حقائق مسموح التدوير بينها، بندلِ الحدث — حسب مقطع الورقة.
   المفتاح = جزء من examMeta.unit / provenance.sourceLocation. */
const SEGMENT_FACT_NEEDLES: { match: RegExp; needles: string[] }[] = [
  {
    match: /التاريخ الوطني|الوثائق التاريخية|الثورة التحريرية|المقاومة/,
    needles: [
      "الاحتلال الفرنسي",
      "اندلاع الثورة",
      "مؤتمر الصومام",
      "مجازر",
      "استرجاع الاستقلال",
      "اتفاقيات إيفيان",
      "نجم شمال إفريقيا",
      "حزب الشعب",
      "منظمة خاصة",
      "اللجنة الثورية",
      "مدة الثورة",
    ],
  },
  {
    match: /التاريخ العام|القضية الفلسطينية|بؤر التوتر/,
    needles: [
      "تقسيم فلسطين",
      "وعد بلفور",
      "النكبة",
      "هيئة الأمم المتحدة",
      "الأمم المتحدة",
      "حلف شمال الأطلسي",
      "الحرب الباردة",
      "الحرب العالمية الأولى",
      "الحرب العالمية الثانية",
      "باندونغ",
      "منظمة الوحدة الإفريقية",
      "منظمة المؤتمر الإسلامي",
    ],
  },
  {
    match: /السكان|المجال الجغرافي|البيئة|التنمية/,
    needles: ["مساحة الجزائر", "عدد ولايات"],
  },
];


function allowedFacts(content: AssessmentContent): (typeof VERIFIED_FACTS)[number][] {
  const meta = (content as unknown as { examMeta?: { unit?: string; subject?: string } }).examMeta;
  const prov = (content as unknown as { provenance?: { sourceLocation?: string } }).provenance;
  const scope = `${meta?.unit ?? ""} ${prov?.sourceLocation ?? ""} ${content.title ?? ""}`;
  const needles = new Set<string>();
  for (const group of SEGMENT_FACT_NEEDLES) if (group.match.test(scope)) group.needles.forEach((n) => needles.add(n));
  if (needles.size > 0) return VERIFIED_FACTS.filter((f) => [...needles].some((n) => f.event.includes(n)));
  /* بلا بيانات مقطع (وثيقة قديمة/مستوردة): نبقى داخل حقائق الورقة نفسها
     — تدوير آمن بلا خروج عن موضوعها. */
  const paperText = (content.questions ?? []).map((q) => `${q.text ?? ""} ${q.instruction ?? ""}`).join(" ");
  return VERIFIED_FACTS.filter((f) => {
    const name = factName(f.event);
    return name.length > 2 && paperText.includes(name);
  });
}

const isPureYear = (value: string) => /^\d{4}$/.test(value.trim());

function rotate<T>(pool: readonly T[], count: number, seed: string): T[] {
  if (pool.length === 0) return [];
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.codePointAt(0)!) % 100003;
  const out: T[] = [];
  for (let i = 0; i < count; i += 1) out.push(pool[(h + i) % pool.length]!);
  return out;
}

/** أسماء مقتبسة كما تظهر في النص */
function quotedNames(text: string): string[] {
  return (text.match(/«([^»]+)»/g) ?? []).map((s) => s.slice(1, -1));
}


/** استبدال متزامن آمن: لا يتضاعف إذا تبادل اسمان موضعيهما */
function simultaneousReplace(text: string, pairs: { from: string; to: string }[], quoted: boolean): string {
  let out = text;
  pairs.forEach((m, i) => {
    const from = quoted ? `«${m.from}»` : m.from;
    /* الأقواس مُستهلَكة في from وتُصدَر مرة واحدة في to — لا ««...»» */
    out = out.split(from).join(`\u0000${i}\u0000`);
  });
  pairs.forEach((m, i) => {
    const to = quoted ? `«${m.to}»` : m.to;
    out = out.split(`\u0000${i}\u0000`).join(to);
  });
  return out;
}


/** اختيار حتمي بقيم متمايزة: لا سؤالان بنفس الإجابة («1962 — 1962») */
function pickDistinct(
  pool: readonly (typeof VERIFIED_FACTS)[number][],
  count: number,
  seed: string,
): (typeof VERIFIED_FACTS)[number][] {
  const rotated = rotate(pool, pool.length, seed);
  const out: (typeof VERIFIED_FACTS)[number][] = [];
  const seen = new Set<string>();
  for (const f of rotated) {
    if (seen.has(f.value)) continue;
    seen.add(f.value);
    out.push(f);
    if (out.length === count) break;
  }
  return out.length === count ? out : [];
}
function rebuildAnswerValues(values: string[]): string {
  return values.join(" — ");
}

/**
 * تحويل ورقة تقويم إلى نسخة احتياطية (ب). دالة نقية.
 */
export function buildExamBackupVariant(
  content: AssessmentContent,
  options: ExamBackupOptions = {},
): AssessmentContent {
  const seed = options.seed ?? "nibras-backup-b";
  const label = options.label ?? "ب";
  const clone = JSON.parse(JSON.stringify(content)) as AssessmentContent & Record<string, unknown>;

  const baseTitle = clone.title.replace(/\s*—\s*نسخة احتياطية\s*\([أب]\)\s*$/u, "").trim();
  clone.title = `${baseTitle}${VARIANT_SUFFIX}`;

  const metaInfo = (clone as unknown as { meta_info?: Record<string, unknown> }).meta_info ?? {};
  (clone as unknown as { meta_info?: Record<string, unknown> }).meta_info = {
    ...metaInfo,
    variant: label,
    backupOf: options.backupOf ?? null,
    variantSeed: seed,
  };

  const allowed = allowedFacts(clone);
  const usedNames = new Set<string>();

  for (const q of clone.questions as Question[]) {
    if (q.type === "integration") continue;
    const text = q.text ?? "";

    /* جدول أحداث (صفوفه أسماء): الخريطة تُشتق من الصفوف بترتيبها */
    const tableRows = q.answerTable?.rows ?? [];
    const tableNames = tableRows
      .map((r) => String(r[0] ?? ""))
      .filter((n) => n.length > 2 && !isPureYear(n));

    const sourceNames = tableNames.length >= 2 ? tableNames : quotedNames(text);
    if (sourceNames.length === 0) continue;

    /* يجب أن تُطابق كل الأسماء حقائقَ مسموحة — وإلا لا تدوير */
    const named = sourceNames.map((n) => allowed.find((f) => factName(f.event) === n));
    if (named.some((f) => !f)) continue;
    const facts = named as (typeof VERIFIED_FACTS)[number][];

    const dateMode = facts.some((f) => isPureYear(f.value));
    const family = allowed.filter((f) => (dateMode ? isPureYear(f.value) : !isPureYear(f.value)));
    const usedHere = new Set(facts.map((f) => f.event));
    const fresh = family.filter((f) => !usedHere.has(f.event) && !usedNames.has(f.event));
    const pool = fresh.length >= facts.length ? fresh : family.filter((f) => !usedHere.has(f.event));
    const picks = pickDistinct(pool, facts.length, `${seed}:${baseTitle}:${facts.map((f) => f.event).join("|")}`);
    if (picks.length < facts.length) continue;

    let newText = text;
    let newInstruction = q.instruction ?? "";
    const mapping = facts.map((oldFact, i) => {
      const next = picks[i]!;
      usedNames.add(next.event);
      return { from: factName(oldFact.event), to: factName(next.event), value: next.value };
    });

    /* الجدول: أسماء غير مقتبسة؛ النص: «…» مقتبسة */
    newText = simultaneousReplace(newText, mapping, true);
    if (newText === text) newText = simultaneousReplace(text, mapping, false);
    newInstruction = simultaneousReplace(simultaneousReplace(newInstruction, mapping, true), mapping, false);
    q.text = newText;
    if (newInstruction) q.instruction = newInstruction;

    if (q.answerTable) {
      q.answerTable = {
        ...q.answerTable,
        rows: q.answerTable.rows.map((row, i) => {
          const m = mapping[i];
          return m && String(row[0]) === m.from ? [m.to, ...row.slice(1)] : row;
        }),
      };
    }

    if (q.answer) {
      const tail = /\.\s*$/.test(q.answer) ? "." : "";
      if (q.answerTable) {
        q.answer = `${mapping.map((m) => `${m.to}: ${m.value}`).join(" — ")}${tail}`;
      } else {
        q.answer = `${rebuildAnswerValues(mapping.map((m) => m.value))}${tail}`;
      }
    }
  }

  /* تبديل ترتيب العناصر: السؤال الذي بقي نصه كما هو (تعذّر التدوير)
     تُدوَّر عناصره — نفس الحقائق ونفس الإجابة، ترتيب مختلف. */
  const originalQuestions = content.questions as Question[];
  (clone.questions as Question[]).forEach((q, i) => {
    const oq = originalQuestions[i];
    if (!oq || q.type === "integration") return;
    if ((oq.text ?? "") !== (q.text ?? "")) return; // دُوِّر بالفعل
    const names = quotedNames(q.text ?? "");
    if (names.length < 2) return;
    const facts = names.map((n) => allowed.find((f) => factName(f.event) === n));
    if (facts.some((f) => !f)) return;
    const pairs = names.map((n, idx) => ({
      from: n,
      to: names[(idx + 1) % names.length]!,
      value: (facts[(idx + 1) % facts.length] as (typeof VERIFIED_FACTS)[number]).value,
    }));
    q.text = simultaneousReplace(q.text ?? "", pairs, true);
    q.instruction = simultaneousReplace(q.instruction ?? "", pairs, true);
    const tail = /\.\s*$/.test(q.answer ?? "") ? "." : "";
    if (q.answer) q.answer = `${rebuildAnswerValues(pairs.map((p2) => p2.value))}${tail}`;
  });

  /* جدول السكان: انزياح نافذة السنة الأولى — سلسلة حقيقية متصلة */
  for (const q of clone.questions as Question[]) {
    const table = q.answerTable;
    if (!table || table.rows.length < 5) continue;
    const years = table.rows.map((r) => String(r[0]));
    if (!years.every((y) => /^\d{4}$/.test(y))) continue;
    if (years.join() !== [...years].sort().join()) continue;

    const dropped = table.rows[0]!;
    const rows = table.rows.slice(1);
    q.answerTable = { ...table, rows };
    q.answer = (q.answer ?? "")
      .split(String(dropped[0])).join(String(rows[0]![0]))
      .split(String(dropped[1])).join(String(rows[0]![1]));
    break;
  }

  const approval = (clone as unknown as { approval?: Record<string, unknown> }).approval;
  if (approval) {
    (clone as unknown as { approval?: Record<string, unknown> }).approval = {
      status: "draft",
      note: "نسخة احتياطية (ب) — تحتاج اعتمادًا مستقلًا قبل الطباعة",
    };
  }

  return clone;
}

/** هل هذه الورقة نسخة احتياطية؟ */
export function isBackupVariant(content: unknown): boolean {
  const mi = (content as { meta_info?: { variant?: string } } | null)?.meta_info;
  return (
    mi?.variant === "أ" ||
    mi?.variant === "ب" ||
    /نسخة احتياطية \([أب]\)/.test((content as { title?: string })?.title ?? "")
  );
}

/** تسميات الواجهة */
export const BACKUP_LABEL = {
  a: "النسخة أ (الأصل)",
  b: "نسخة احتياطية (ب)",
  button: "إنشاء نسخة احتياطية (ب)",
} as const;
