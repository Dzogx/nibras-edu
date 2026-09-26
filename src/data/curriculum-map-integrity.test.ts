/**
 * سلامة الخريطة المنهجية — ثوابت دائمة تُفحص على الملف الحقيقي.
 * أي دفعة إثراء قادمة تمرّ من هنا؛ إن كسرت ثابتًا سقطت الاختبارات فورًا.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import curriculumMap from "@/data/curriculum-map.json";
import { curriculumMapExtendedSchema, ENRICHABLE_OR_OFFICIAL_FIELDS } from "@/schemas/curriculum";

const REF_PATH = resolve(process.cwd(), "curriculum-map/curriculum-map.json");
const MIRROR_PATH = resolve(process.cwd(), "src/data/curriculum-map.json");

type Sit = Record<string, unknown> & {
  situationNumber: number; situationTitle: string; isIntegration: boolean;
  partialIntegration?: string;
};
type Unit = { unitNumber: number; unitTitle: string; situations: Sit[] };

function walk(): { level: string; subject: string; unit: Unit; sit: Sit }[] {
  const out: { level: string; subject: string; unit: Unit; sit: Sit }[] = [];
  const m = curriculumMap as unknown as Record<string, Record<string, { units: Unit[] }>>;
  for (const level of Object.keys(m))
    for (const subject of Object.keys(m[level]!))
      for (const unit of m[level]![subject]!.units)
        for (const sit of unit.situations) out.push({ level, subject, unit, sit });
  return out;
}

const ALL = walk();

describe("سلامة الخريطة — البنية", () => {
  it("36 مقطعًا و144 وضعية (لا زيادة ولا نقصان)", () => {
    const units = new Set(ALL.map((x) => `${x.level}|${x.subject}|${x.unit.unitNumber}`));
    expect(units.size).toBe(36);
    expect(ALL).toHaveLength(144);
  });

  it("كل (مستوى × مادة) = 3 مقاطع × 4 وضعيات = 12", () => {
    const byCombo = new Map<string, number>();
    for (const x of ALL) {
      const k = `${x.level}|${x.subject}`;
      byCombo.set(k, (byCombo.get(k) ?? 0) + 1);
    }
    expect(byCombo.size).toBe(12);
    for (const [, n] of byCombo) expect(n).toBe(12);
  });

  it("المفتاح الرباعي فريد — لا تكرار", () => {
    const keys = ALL.map((x) => `${x.level}|${x.subject}|${x.unit.unitNumber}|${x.sit.situationNumber}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("الوضعيات 1..4 والمقاطع 1..3 بلا فجوات، والرابعة إدماج كلي", () => {
    const byUnit = new Map<string, Sit[]>();
    for (const x of ALL) {
      const k = `${x.level}|${x.subject}|${x.unit.unitNumber}`;
      byUnit.set(k, [...(byUnit.get(k) ?? []), x.sit]);
    }
    for (const [, sits] of byUnit) {
      expect(sits.map((s) => s.situationNumber).sort()).toEqual([1, 2, 3, 4]);
      expect(sits.filter((s) => s.isIntegration)).toHaveLength(1);
      expect(sits.find((s) => s.isIntegration)!.situationNumber).toBe(4);
    }
  });

  it("الخريطة كاملة تتحقق من Zod (المخطط الموسّع)", () => {
    expect(() => curriculumMapExtendedSchema.parse(curriculumMap)).not.toThrow();
  });

  it("لا حقل غريبًا خارج المخطط المعروف", () => {
    for (const { sit } of ALL)
      for (const k of Object.keys(sit))
        expect(ENRICHABLE_OR_OFFICIAL_FIELDS).toContain(k);
  });
});

describe("سلامة الخريطة — قرار الأستاذ: الإدماج الكلي", () => {
  it("إدماج كلي لا يحمل partialIntegration (في كل الـ144)", () => {
    const offenders = ALL.filter((x) => x.sit.isIntegration && x.sit.partialIntegration)
      .map((x) => `${x.level}|${x.subject}|م${x.unit.unitNumber}|و${x.sit.situationNumber}`);
    expect(offenders).toEqual([]);
  });

  it("الوضعية 4AM|sub-hist|1|4 تحديدًا بلا partialIntegration", () => {
    const s4 = ALL.find((x) => x.level === "السنة الرابعة متوسط" && x.subject === "التاريخ"
      && x.unit.unitNumber === 1 && x.sit.situationNumber === 4)!.sit;
    expect(s4.isIntegration).toBe(true);
    expect("partialIntegration" in s4).toBe(false);
    expect(s4.problemSituation).toBeTruthy(); /* ما زالت مُثراة */
  });
});

describe("سلامة الخريطة — التزامن بين النسختين", () => {
  it("curriculum-map/ و src/data/ متطابقتان بايت ببايت", () => {
    expect(readFileSync(REF_PATH, "utf-8")).toBe(readFileSync(MIRROR_PATH, "utf-8"));
  });

  it("عدد المُثراة ≥ 5 ولا تتجاوز 144", () => {
    const n = ALL.filter((x) => x.sit.problemSituation != null).length;
    expect(n).toBeGreaterThanOrEqual(5);
    expect(n).toBeLessThanOrEqual(144);
  });
});
