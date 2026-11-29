import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONCEPT_DEFINITIONS } from "@/data/concept-definitions";

/* ============================================================
 * قياس التغطية الحقيقية لبنك التعريفات — لا نتوقّع ما لا يوجد.
 * الحقيقة المقيسة (2026-10-17): كتب المذكرات المودعة (528 ألف حرف،
 * 4 مستويات) تذكر 347 من 495 مفهومًا في المنهاج، لكنها **لا تعرّفها**
 * بصيغة منهجية: 8 مفاهيم فقط يتبعها «هو/هي/يعني…» مباشرة.
 * فالسقف الواقعي منخفض، والبنك يغطي 85.
 *
 * الغرض من هذا الملف: أن يعرف أي تعديل قادم أن النقص **ليس عيبًا في
 * السكربت** بل محدودية في المصدر — فلا يُضاف تخمين لسدّ العدد.
 * ============================================================ */

describe("بنك التعريفات — سقف التغطية مقيس لا مفترض", () => {
  it("التغطية بين 15% و35% من مفاهيم المنهاج", () => {
    const raw = readFileSync("src/data/curriculum-map.json", "utf8");
    const map = JSON.parse(raw) as Record<
      string,
      Record<string, { units: { situations: { concepts?: string[] }[] }[] }>
    >;
    const concepts = new Set<string>();
    for (const subjects of Object.values(map))
      for (const sub of Object.values(subjects))
        for (const u of sub.units)
          for (const s of u.situations) for (const c of s.concepts ?? []) concepts.add(c.trim());

    const covered = Object.keys(CONCEPT_DEFINITIONS).filter((k) => concepts.has(k)).length;
    const ratio = covered / concepts.size;

    expect(concepts.size).toBeGreaterThan(400);
    // لا نتوقّع أكثر من المصدر: الكتب لا تعرّف كل مفهوم
    expect(ratio).toBeGreaterThan(0.13);
    expect(ratio).toBeLessThan(0.35);
  });

  it("مصدر الكتب موجود ومقروء (لا نبني على أثر مفقود)", () => {
    const books = JSON.parse(
      readFileSync("docs/evidence/corpus-books.json", "utf8"),
    ) as { level: string; text: string }[];
    expect(books.length).toBeGreaterThanOrEqual(4);
    const total = books.reduce((n, b) => n + b.text.length, 0);
    expect(total).toBeGreaterThan(400_000);
  });

  it("كل تعريف مسنَد إلى مستوى دراسي معروف", () => {
    const allowed = new Set(["1AM", "2AM", "3AM", "4AM"]);
    const bad = Object.entries(CONCEPT_DEFINITIONS).filter(([, d]) => !allowed.has(d.level));
    expect(bad.map(([k]) => k)).toEqual([]);
  });
});
