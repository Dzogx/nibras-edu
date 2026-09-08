/* ============================================================
 * استخراج قائمة التلاميذ من ملف الرقمنة (Excel/CSV)
 * يتعرف على الصيغ الشائعة: عمود موحد (اللقب والاسم) أو
 * عمودان منفصلان (اللقب + الاسم)، مع تخطي الرؤوس والمجاميع.
 * ============================================================ */

export interface RosterExtraction {
  names: string[];
  /** كيف تعرّف المحلل على الأسماء */
  matched: "combined" | "split" | "column" | "none";
}

const ARABIC = /[\u0600-\u06FF]/;

const SKIP_WORDS = new Set([
  "اللقب",
  "الاسم",
  "الاسم واللقب",
  "اللقب والاسم",
  "التلميذ",
  "رقم",
  "رقم التلميذ",
  "المعدل",
  "الترتيب",
  "الفوج",
  "القسم",
  "المادة",
  "السنة الدراسية",
  "الشعبة",
]);

function cellText(v: unknown): string {
  return String(v ?? "").replace(/\s+/g, " ").trim();
}

/** صف يبدو صف عناوين أو مجاميع؟ */
function isJunkRow(cells: string[]): boolean {
  const joined = cells.join(" ").trim();
  if (!joined) return true;
  // كل الخلايا أرقام أو كلمات عناوين
  const meaningful = cells.filter((c) => c && c.length >= 2);
  if (meaningful.length === 0) return true;
  const nonHeader = meaningful.filter((c) => !SKIP_WORDS.has(c) && !/^[.\-–—\d\s/%]+$/.test(c));
  return nonHeader.length === 0;
}

function validName(name: string): boolean {
  if (name.length < 3 || name.length > 80) return false;
  if (!ARABIC.test(name)) return false;
  if (SKIP_WORDS.has(name)) return false;
  return true;
}

/** عمود يحوي كلمة مفتاحية (مع استبعاد تداخل اللقب/الاسم) */
function findCol(header: string[], includes: string, excludes: string[] = []): number {
  return header.findIndex((h) => {
    const hh = h ?? "";
    return hh.includes(includes) && !excludes.some((x) => hh.includes(x));
  });
}

export function extractRoster(rows: unknown[][]): RosterExtraction {
  const grid = rows.map((r) => (Array.isArray(r) ? r.map(cellText) : []));

  /* 1) البحث عن صف العناوين (في أول 15 صفًا) */
  let headerIdx = -1;
  for (let i = 0; i < Math.min(grid.length, 15); i++) {
    const row = grid[i]!;
    if (row.some((c) => c.includes("اللقب") || c.includes("التلميذ"))) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx >= 0) {
    const header = grid[headerIdx]!;
    const dataRows = grid.slice(headerIdx + 1).filter((r) => !isJunkRow(r));

    /* عمود موحد: «الاسم واللقب» / «اللقب والاسم» / «التلميذ» */
    const combinedCol =
      findCol(header, "الاسم واللقب") >= 0
        ? findCol(header, "الاسم واللقب")
        : findCol(header, "اللقب والاسم") >= 0
          ? findCol(header, "اللقب والاسم")
          : findCol(header, "التلميذ", ["رقم"]);
    if (combinedCol >= 0) {
      const names = dataRows.map((r) => r[combinedCol] ?? "").filter(validName);
      if (names.length > 0) return { names: dedupe(names), matched: "combined" };
    }

    /* عمودان: اللقب ثم الاسم (بأي ترتيب) */
    const surnameCol = findCol(header, "اللقب", ["الاسم"]);
    const firstNameCol = findCol(header, "الاسم", ["اللقب"]);
    if (surnameCol >= 0 && firstNameCol >= 0) {
      const names = dataRows
        .map((r) => `${r[surnameCol] ?? ""} ${r[firstNameCol] ?? ""}`.replace(/\s+/g, " ").trim())
        .filter(validName);
      if (names.length > 0) return { names: dedupe(names), matched: "split" };
    }
  }

  /* 2) بلا عناوين: العمود الأغنى بنصوص عربية */
  let best: { col: number; count: number } = { col: -1, count: 0 };
  const width = Math.max(0, ...grid.map((r) => r.length));
  for (let c = 0; c < width; c++) {
    const count = grid.filter((r) => validName(r[c] ?? "")).length;
    if (count > best.count) best = { col: c, count };
  }
  if (best.col >= 0 && best.count >= 3) {
    const names = grid.map((r) => r[best.col] ?? "").filter(validName);
    return { names: dedupe(names), matched: "column" };
  }

  return { names: [], matched: "none" };
}

function dedupe(names: string[]): string[] {
  const seen = new Set<string>();
  return names.filter((n) => {
    const key = n.replace(/\s+/g, " ");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
