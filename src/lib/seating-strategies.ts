/**
 * استراتيجيات التوزيع التربوي للمقاعد — من النقاط الفعلية للتلاميذ.
 * الثلاثة تحترم الفصل (لا طاولة تجمع ذكرًا بأنثى) عبر الإقران داخل كل جنس.
 */
import { arrangeByGender, type DeskPair, type SeatStudent } from "./gender";

export type SeatingStrategy = "ordered" | "support_front" | "peer_tutoring" | "homogeneous";

export interface StrategyStudent extends SeatStudent {
  /** التقويم المستمر /20 — null يعامل كمتوسط (10) */
  score: number | null;
}

export const STRATEGY_LABELS: Record<SeatingStrategy, { label: string; hint: string }> = {
  ordered: {
    label: "الترتيب العددي",
    hint: "بترتيب القائمة، مع فصل الجنسين عند كل طاولة",
  },
  support_front: {
    label: "الدعم أمامًا",
    hint: "من يحتاج دعمًا في الصفوف الأمامية قرب السبورة، والمتفوقون خلفًا",
  },
  peer_tutoring: {
    label: "تعليم الأقران",
    hint: "كل طاولة تجمع متفوقًا مع محتاج دعم (بنفس الجنس) — الأقوى تربويًا",
  },
  homogeneous: {
    label: "المتجانسون",
    hint: "كل مستوى مع نظيره — مناسب للفروض والاختبارات",
  },
};

const scoreOf = (s: StrategyStudent) => s.score ?? 10;

/** أزواج داخل جنس واحد وفق خطة */
function pairsWithin(list: StrategyStudent[], plan: (group: StrategyStudent[]) => StrategyStudent[]): DeskPair[] {
  const ordered = plan(list);
  const desks: DeskPair[] = [];
  for (let i = 0; i + 1 < ordered.length; i += 2) {
    desks.push({ a: ordered[i]!.id, b: ordered[i + 1]!.id });
  }
  if (ordered.length % 2 === 1) desks.push({ a: ordered[ordered.length - 1]!.id });
  return desks;
}

/** تداخل قائمتي طاولات (ذكور/إناث) لتوازن الصفوف الأمامية */
function interleave(a: DeskPair[], b: DeskPair[]): DeskPair[] {
  const out: DeskPair[] = [];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i++) {
    const da = a[i];
    const db = b[i];
    if (da) out.push(da);
    if (db) out.push(db);
  }
  return out;
}

/**
 * توليد طاولات وفق الاستراتيجية:
 * - ordered: الترتيب كما في القائمة (مع فصل الجنس)
 * - support_front: الأضعف أمامًا (تداخل ذكور/إناث لأمامية متوازنة)
 * - peer_tutoring: متفوق + محتاج دعم على كل طاولة، والأكثر حاجة أمامًا
 * - homogeneous: المتشابهون معًا، والأقوى أمامًا
 */
export function strategyDesks(
  strategy: SeatingStrategy,
  students: StrategyStudent[],
): DeskPair[] {
  if (strategy === "ordered") return arrangeByGender(students);

  /* فصل حسب الجنس المحدد أو المجهول */
  const byGender = (g: "m" | "f" | null) =>
    students.filter((s) => {
      if (s.gender) return s.gender === g;
      return g === null;
    });

  const maleList = byGender("m");
  const femaleList = byGender("f");
  const unknownList = byGender(null);

  if (strategy === "support_front") {
    const asc = (list: StrategyStudent[]) => [...list].sort((a, b) => scoreOf(a) - scoreOf(b));
    /* داخل كل جنس: الأضعف أولًا، ثم نماثل الطاولات ضعفًا أمامًا */
    const maleDesks = pairsWithin(maleList, asc);
    const femaleDesks = pairsWithin(femaleList, asc);
    const unknownDesks = pairsWithin(unknownList, asc);
    return [...interleave(maleDesks, femaleDesks), ...unknownDesks];
  }

  if (strategy === "peer_tutoring") {
    const peerPairs = (list: StrategyStudent[]): DeskPair[] => {
      const sorted = [...list].sort((a, b) => scoreOf(b) - scoreOf(a));
      const half = Math.ceil(sorted.length / 2);
      const strong = sorted.slice(0, half);
      const weak = sorted.slice(half).reverse(); // الأكثر حاجة أولًا ليلتقي بالأقوى
      /* كل زوج: الأقوى مع الأكثر حاجة — ونرتب الطاولات بترتيب حاجة الضعيف تصاعديًا */
      const pairs: { desk: DeskPair; need: number }[] = [];
      for (let i = 0; i < strong.length; i++) {
        const w = weak[i];
        if (w) pairs.push({ desk: { a: strong[i]!.id, b: w.id }, need: scoreOf(w) });
        else pairs.push({ desk: { a: strong[i]!.id }, need: 99 });
      }
      pairs.sort((x, y) => x.need - y.need);
      return pairs.map((p) => p.desk);
    };
    return [...peerPairs(maleList), ...peerPairs(femaleList), ...peerPairs(unknownList)];
  }

  /* homogeneous: المتشابهون معًا تنازليًا — الأقوى أمامًا */
  const desc = (list: StrategyStudent[]) => [...list].sort((a, b) => scoreOf(b) - scoreOf(a));
  return [
    ...pairsWithin(maleList, desc),
    ...pairsWithin(femaleList, desc),
    ...pairsWithin(unknownList, desc),
  ];
}
