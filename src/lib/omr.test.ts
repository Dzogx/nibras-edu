import { describe, expect, it } from "vitest";
import { applyHomography, bubbleGrid, detectCorners, homographyFromQuad, readBubbles, scoreSheet, DEFAULT_SHEET } from "./omr";

/* ============================================================
 * قارئ الأوراق — اختبارات الهندسة والقراءة (بلا متصفح: دوال نقية)
 * ============================================================ */

describe("الهولوغرافي", () => {
  it("وحدة ← رباعي ← وحدة: الدورة الكاملة تعيد النقاط", () => {
    const quad = [
      { x: 100, y: 20 },
      { x: 20, y: 30 },
      { x: 30, y: 190 },
      { x: 110, y: 175 },
    ];
    const unit = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ];
    const h = homographyFromQuad(unit, quad);
    const back = homographyFromQuad(quad, unit);
    for (const p of [
      { x: 0.5, y: 0.5 },
      { x: 0.25, y: 0.75 },
    ]) {
      const img = applyHomography(h, p);
      const rec = applyHomography(back, img);
      expect(rec.x).toBeCloseTo(p.x, 6);
      expect(rec.y).toBeCloseTo(p.y, 6);
    }
  });
  it("زوايا منحطة تُرفض بلا صمت", () => {
    const bad = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 2, y: 0 },
      { x: 0, y: 1 },
    ];
    expect(() => homographyFromQuad(bad, bad)).toThrow();
  });
});

describe("مراسلة الزوايا المكتشفة (ترتيب RTL)", () => {
  it("وحدة RTL ← مستطيل بكسل: كل زاوية مكانها", () => {
    const W = 800;
    const H = 1000;
    const detected = [
      { x: W - 20, y: 20 }, // أعلى-يمين
      { x: 20, y: 20 }, // أعلى-يسار
      { x: 20, y: H - 20 }, // أسفل-يسار
      { x: W - 20, y: H - 20 }, // أسفل-يمين
    ];
    const unitRTL = [
      { x: 1, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ];
    const h = homographyFromQuad(unitRTL, detected);
    const tr = applyHomography(h, { x: 1, y: 0 });
    const bl = applyHomography(h, { x: 0, y: 1 });
    const mid = applyHomography(h, { x: 0.5, y: 0.5 });
    expect(tr.x).toBeCloseTo(W - 20, 6);
    expect(bl.y).toBeCloseTo(H - 20, 6);
    expect(mid.x).toBeCloseTo(W / 2, 6);
  });
});

describe("الشبكة", () => {
  it("عدد الفقاعات = تلاميذ × أسئلة × 4 وضمن الإطار", () => {
    const g = bubbleGrid({ questions: 10, students: 8, ...DEFAULT_SHEET });
    expect(g).toHaveLength(10 * 8 * 4);
    for (const b of g) {
      expect(b.x).toBeGreaterThan(0.05);
      expect(b.x).toBeLessThan(0.95);
      expect(b.y).toBeGreaterThan(0.04);
      expect(b.y).toBeLessThan(0.96);
    }
  });
});

describe("القراءة", () => {
  /** ورقة تركيبية: نسوّد فقاعات المفتاح بعين آلية (مركز داكن وحلقة فاتحة) */
  function synthetic(key: string[], students: number, questions: number) {
    const LETTERS = ["أ", "ب", "ج", "د"];
    const filled = new Set<string>();
    for (let s = 0; s < students; s++)
      for (let q = 0; q < questions; q++) filled.add(`${s}|${q}|${LETTERS.indexOf(key[q]!)}`);
    const grid = bubbleGrid({ questions, students, ...DEFAULT_SHEET });
    return (x: number, y: number, radius: number) => {
      /* أقرب فقاعة للموضع المطلوب */
      let best: { d: number; g: (typeof grid)[number] } | null = null;
      for (const g of grid) {
        const d = Math.hypot(g.x - x, g.y - y);
        if (!best || d < best.d) best = { d, g };
      }
      if (!best || best.d > radius * 1.2) return 1; /* ورق */
      const isFilled = filled.has(`${best.g.student}|${best.g.question}|${best.g.choice}`);
      const isCenterCall = radius < 0.02;
      if (isFilled && isCenterCall) return 2.4; /* مسود */
      return 1;
    };
  }
  it("مفتاح معروف يُقرأ كاملًا بثقة", () => {
    const key = ["أ", "ج", "د", "ب", "أ"];
    const reads = readBubbles(synthetic(key, 4, 5), { questions: 5, students: 4, ...DEFAULT_SHEET }, 0.012);
    expect(reads).toHaveLength(20);
    const LETTERS = ["أ", "ب", "ج", "د"];
    for (const r of reads) {
      expect(LETTERS[r.choice]).toBe(key[r.question]);
      expect(r.confidence).toBeGreaterThan(0.5);
    }
  });
  it("صف فارغ ← choice=-1 ولا علامة مختلَقة", () => {
    const empty = () => 1;
    const reads = readBubbles(empty, { questions: 3, students: 2, ...DEFAULT_SHEET }, 0.012);
    for (const r of reads) expect(r.choice).toBe(-1);
    const { marks } = scoreSheet(reads, ["أ", "أ", "أ"]);
    for (const m of marks.values()) expect(m).toBe(0);
  });
  it("التنقيط مقابل المفتاح: 3/4 ← 15/20", () => {
    const reads = [
      { student: 0, question: 0, choice: 0, confidence: 1, fills: [2, 1, 1, 1] as [number, number, number, number] },
      { student: 0, question: 1, choice: 1, confidence: 1, fills: [1, 2, 1, 1] as [number, number, number, number] },
      { student: 0, question: 2, choice: 2, confidence: 1, fills: [1, 1, 2, 1] as [number, number, number, number] },
      { student: 0, question: 3, choice: 0, confidence: 1, fills: [2, 1, 1, 1] as [number, number, number, number] },
    ];
    const { marks } = scoreSheet(reads, ["أ", "ب", "ج", "ج"]);
    expect(marks.get(0)).toBe(15);
  });
});

describe("كشف الزوايا", () => {
  it("أربعة مربعات داكنة في الزوايا تُوجد، وورقة بيضاء تُرفض", () => {
    const W = 400;
    const H = 500;
    const corners = [
      { x: 0.93 * W, y: 0.06 * H },
      { x: 0.07 * W, y: 0.06 * H },
      { x: 0.07 * W, y: 0.94 * H },
      { x: 0.93 * W, y: 0.94 * H },
    ];
    /* at() بعقد القارئ: إحداثيات نسبية 0..1 */
    const withSquares = (u: number, v: number) => {
      const px = u * W;
      const py = v * H;
      for (const c of corners) if (Math.hypot(px - c.x, py - c.y) < 12) return 0.08;
      return 0.9;
    };
    const found = detectCorners(withSquares, W, H);
    expect(found).not.toBeNull();
    for (let i = 0; i < 4; i++) {
      expect(Math.hypot(found![i]!.x - corners[i]!.x, found![i]!.y - corners[i]!.y)).toBeLessThan(14);
    }
    expect(detectCorners(() => 0.9, W, H)).toBeNull();
  });
});
