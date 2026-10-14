/* ============================================================
 * قارئ الأوراق بالضوء — الهندسة والقراءة (دوال نقية قابلة للاختبار)
 * ------------------------------------------------------------
 * الورقة هي الجهاز: شبكة فقاعات مطبوعة بأسماء التلاميذ؛ تصوَّر
 * بالهاتف؛ نُصحّح المنظور من أربع مربعات تسجيل في الزوايا؛ نُعيّن
 * كل فقاعة بموضعها النسبي المعروف؛ ونقرأ التسويد بمقارنة مركز
 * الفقاعة بحلقتها المحيطة (ثبات نسبي لا عتبة مطلقة — إضاءة الغرفة
 * تختلف وصفحة المكتب تختلف).
 * لا ادّعاء بدقة مطلقة: كل قراءة تحمل ثقة، وما دون العتبة يُعرض
 * للأستاذ في المعاينة ليؤكده أو يصلحه بنقرة.
 * ============================================================ */

export interface Pt {
  x: number;
  y: number;
}

/**Sheet spec: صفوف = تلاميذ، أعمدة = أسئلة، لكل سؤال 4 فقاعات (أ ب ج د) */
export interface OmrSheetSpec {
  /** عدد الأسئلة */
  questions: number;
  /** عدد التلاميذ (صفوف) */
  students: number;
  /** هوامش ومقاسات نسبية (نسبة من عرض/ارتفاع الورقة داخل إطار التسجيل) */
  marginX: number;
  marginY: number;
  /** منطقة أسماء التلاميذ يمين الإطار (RTL) — لا فقاعات فيها */
  nameZone: number;
}

export const DEFAULT_SHEET: Omit<OmrSheetSpec, "questions" | "students"> = {
  marginX: 0.05,
  marginY: 0.04,
  nameZone: 0.26,
};

/**
 * هولوغرافي مباشر من 4 مراسلات: مربّع الوحدة ← رباعي الصورة.
 * ترتيب الزوايا: [أعلى-يمين، أعلى-يسار، أسفل-يسار، أسفل-يمين] (ورقة RTL).
 */
export function homographyFromQuad(src: Pt[], dst: Pt[]): number[] {
  /* حل نظام 8×8 بالطريقة القياسية (حذف غاوس) */
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = [src[i]!.x, src[i]!.y];
    const [u, v] = [dst[i]!.x, dst[i]!.y];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const h = gaussSolve(A, b);
  return [...h, 1];
}

export function gaussSolve(A: number[][], b: number[]): number[] {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    const tmp = M[c]!;
    M[c] = M[p]!;
    M[p] = tmp;
    const d = M[c]![c]!;
    if (Math.abs(d) < 1e-9) throw new Error("نظام غير قابل للحل (زوايا منحطة)");
    for (let j = c; j <= n; j++) M[c]![j] = M[c]![j]! / d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r]![c]!;
      for (let j = c; j <= n; j++) M[r]![j] = M[r]![j]! - f * M[c]![j]!;
    }
  }
  return M.map((row) => row[n]!);
}

export function applyHomography(h: number[], p: Pt): Pt {
  const w = h[6]! * p.x + h[7]! * p.y + h[8]!;
  return {
    x: (h[0]! * p.x + h[1]! * p.y + h[2]!) / w,
    y: (h[3]! * p.x + h[4]! * p.y + h[5]!) / w,
  };
}

/**
 * مواضع الفقاعات بإحداثيات الورقة (0..1 داخل إطار التسجيل):
 * لكل سؤال عمود، ولكل تلميذ صف؛ داخل الخلية 4 فقاعات أفقية (أ←د).
 */
export function bubbleGrid(spec: OmrSheetSpec): { student: number; question: number; choice: number; x: number; y: number }[] {
  const out: { student: number; question: number; choice: number; x: number; y: number }[] = [];
  const hgt = 1 - spec.marginY * 2;
  const usableW = 1 - spec.marginX * 2 - spec.nameZone;
  const colW = usableW / spec.questions;
  const rowH = hgt / spec.students;
  for (let s = 0; s < spec.students; s++) {
    for (let q = 0; q < spec.questions; q++) {
      for (let c = 0; c < 4; c++) {
        /* RTL: السؤال الأول يلي منطقة الأسماء، والخيار «أ» يمينا داخل خليته */
        const cx = spec.marginX + usableW - colW * (q + (c + 0.5) / 4);
        const cy = spec.marginY + rowH * (s + 0.5);
        out.push({ student: s, question: q, choice: c, x: cx, y: cy });
      }
    }
  }
  return out;
}

/** منطقة اسم تلميذ صفٍّ ما (لرسم الورقة) */
export function nameZoneRect(spec: OmrSheetSpec, student: number): { x: number; y: number; w: number; h: number } {
  const hgt = 1 - spec.marginY * 2;
  const rowH = hgt / spec.students;
  return { x: 1 - spec.marginX - spec.nameZone, y: spec.marginY + rowH * student, w: spec.nameZone, h: rowH };
}

export interface BubbleRead {
  student: number;
  question: number;
  /** -1 إن لم تُسوَّد أي فقاعة بثقة، أو سوّد أكثر من واحدة */
  choice: number;
  confidence: number;
  /** قيم التسويد الأربع (للمعاينة والإصلاح اليدوي) */
  fills: [number, number, number, number];
}

/**
 * قراءة الشبكة من بيانات صورة مصحّحة المنظور (ImageData بوحدات الورقة 0..1).
 * العينة: قرص مركزه الفقاعة نصفه r؛ الحلقة: r..2.2r؛ النسبة = متوسط عتامة
 * المركز ÷ متوسط عتامة الحلقة؛ مسوّدة إن تجاوزت النسبة حدًّا نسبيًا.
 */
export function readBubbles(
  gray: (x: number, y: number, radius: number) => number,
  spec: OmrSheetSpec,
  bubbleRadius: number,
): BubbleRead[] {
  const grid = bubbleGrid(spec);
  const byCell = new Map<string, { fills: number[]; items: typeof grid }>();
  for (const g of grid) {
    const key = `${g.student}|${g.question}`;
    const cell = byCell.get(key) ?? { fills: [], items: [] };
    const center = gray(g.x, g.y, bubbleRadius);
    const ring = gray(g.x, g.y, bubbleRadius * 2.2);
    /* الفرق لا النسبة: حلقة الفقاعة المطبوعة تساهم في العينتين، فلا يميّز
       إلا فضلُ ما في المركز على ما في الحلقة (فارغة ≈0.1، مسوّدة ≥0.5) */
    const fill = center - ring;
    cell.fills.push(fill);
    cell.items.push(g);
    byCell.set(key, cell);
  }
  const reads: BubbleRead[] = [];
  for (const [key, cell] of byCell) {
    const [student, question] = key.split("|").map(Number);
    const fills = cell.fills as [number, number, number, number];
    const sorted = [...fills].map((f, i) => [f, i] as const).sort((a, b) => b[0] - a[0]);
    const top = sorted[0]!;
    const second = sorted[1]!;
    void second;
    const FILLED = 0.35; /* فرق مركز−حلقة: فارغة ≈0.1، مسوّدة ≥0.5 */
    const filledCount = fills.filter((f) => f >= FILLED).length;
    const confidence =
      Math.max(0, Math.min(1, (top[0] - FILLED) / 0.3)) * (filledCount === 1 ? 1 : 0.35);
    reads.push({
      student: student!,
      question: question!,
      choice: filledCount === 1 && top[0] >= FILLED ? top[1]! : -1,
      confidence,
      fills,
    });
  }
  return reads.sort((a, b) => a.student - b.student || a.question - b.question);
}

/** تصحيح عدد الإجابات الصحيحة مقابل مفتاح الأستاذ */
export function scoreSheet(reads: BubbleRead[], key: string[], maxMark = 20): { marks: Map<number, number>; blank: Map<number, number> } {
  const LETTERS = ["أ", "ب", "ج", "د"];
  const per = new Map<number, { correct: number; answered: number }>();
  for (const r of reads) {
    const st = per.get(r.student) ?? { correct: 0, answered: 0 };
    if (r.choice >= 0) {
      st.answered++;
      if (LETTERS[r.choice] === key[r.question]) st.correct++;
    }
    per.set(r.student, st);
  }
  const marks = new Map<number, number>();
  const blank = new Map<number, number>();
  for (const [s, v] of per) {
    marks.set(s, Math.round((v.correct / Math.max(1, key.length)) * maxMark * 10) / 10);
    blank.set(s, key.length - v.answered);
  }
  return { marks, blank };
}

/** كشف مربعات التسجيل الأربعة من صورة رمادية: بحث عن أعلى كتلة داكنة في أرباع الزوايا */
export function detectCorners(
  at: (x: number, y: number) => number,
  W: number,
  H: number,
  region = 0.18,
): Pt[] | null {
  const quadrants: { cx: number; cy: number }[] = [
    { cx: 1 - region / 2, cy: region / 2 }, // أعلى-يمين (RTL)
    { cx: region / 2, cy: region / 2 },
    { cx: region / 2, cy: 1 - region / 2 },
    { cx: 1 - region / 2, cy: 1 - region / 2 },
  ];
  const out: Pt[] = [];
  for (const q of quadrants) {
    let best = { v: Infinity, x: 0, y: 0, n: 0 };
    const step = 0.004;
    for (let y = q.cy - region / 2; y < q.cy + region / 2; y += step) {
      for (let x = q.cx - region / 2; x < q.cx + region / 2; x += step) {
        /* متوسط مربع 5×5 عينات */
        let s = 0;
        let n = 0;
        for (let dy = -2; dy <= 2; dy++)
          for (let dx = -2; dx <= 2; dx++) {
            s += at(x + dx * step, y + dy * step);
            n++;
          }
        const v = s / n;
        if (v < best.v) best = { v, x, y, n };
      }
    }
    if (best.v > 0.55) return null; /* لا مربع داكن واضح في هذا الربع */
    out.push({ x: best.x * W, y: best.y * H });
  }
  return out;
}
