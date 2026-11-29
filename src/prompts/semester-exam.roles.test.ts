/**
 * حرّاس الأدوار التعليمية في الوضعيات البسيطة — إضافات فقط (2026-10-17).
 *
 * الخلفية: ورقة الإنتاج `45656c46` خرجت بثلاثة أسئلة كلامية متشابهة في التاريخ،
 * وجدول تصنيف واحد لم يُنتَج قط، وسؤال جغرافيا محلَّل بنقطة واحدة.
 * والمصدر كان قالبًا يشتق فعل التعليمة من وسم بلوم وحده (`simpleSituationSpec`).
 *
 * قيد الأستاذ الملزم: نسبة 60/40 لا تُمسّ (12 دنيا / 8 عليا على عشرين)،
 * ونقاط الإدماج ثابتة (تاريخ 4 + جغرافيا 3 = 7 عليا). فيتبقى للجزء الأول
 * نقطة واحدة عليا فقط — وهي وحدها تحمل الدور القيمي.
 */
import { describe, expect, it } from "vitest";
import { assessmentContentSchema } from "@/schemas/assessment";
import { buildSemesterExamPrompt } from "./semester-exam";

type Q = {
  type: string;
  subject: string;
  part: number;
  points: number;
  bloom?: string;
  instruction?: string;
  text?: string;
  pairs?: { left: string; right: string }[];
  answerTable?: { headers: string[]; rows: string[][] };
};

function questionsOf(level: string, subject: string): Q[] {
  const prompt = buildSemesterExamPrompt({
    level,
    subject,
    semester: 2,
    situations: [
      { title: "وضعية تاريخية مدروسة", segment: "الوثائق التاريخية", subject: "التاريخ" },
      { title: "وضعية جغرافية مدروسة", segment: "المجال الجغرافي", subject: "الجغرافيا" },
    ],
  });
  const marker = prompt.user.indexOf("## هيكل JSON");
  const start = prompt.user.indexOf("{", marker);
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let i = start; i < prompt.user.length; i++) {
    const ch = prompt.user[i]!;
    if (quoted) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) {
      return (JSON.parse(prompt.user.slice(start, i + 1)) as { questions: Q[] }).questions;
    }
  }
  throw new Error("مثال JSON في الموجّه غير مكتمل");
}

const LOWER = ["remember", "understand", "apply"];
const HIGHER = ["analyze", "evaluate", "synthesize"];

function bloomSplit(qs: Q[]): { lower: number; higher: number } {
  const sum = (bands: string[]) =>
    qs.filter((q) => bands.includes(q.bloom ?? "")).reduce((n, q) => n + q.points, 0);
  return { lower: sum(LOWER), higher: sum(HIGHER) };
}

describe("الأدوار في الوضعيات البسيطة — 4 متوسط", () => {
  const qs = questionsOf("السنة الرابعة متوسط", "التاريخ والجغرافيا");
  const historySimple = qs.filter((q) => q.subject === "التاريخ" && q.part === 1);
  const geoSimple = qs.filter((q) => q.subject === "الجغرافيا" && q.part === 1);

  it("قيد 60/40 محفوظ: 12 دنيا / 8 عليا على عشرين — بلا مسّ نقاط الإدماج", () => {
    const split = bloomSplit(qs);
    expect(split, "النسبة الملزمة عند الأستاذ").toEqual({ lower: 12, higher: 8 });
    const intHistory = qs.find((q) => q.subject === "التاريخ" && q.part === 2)!;
    const intGeo = qs.find((q) => q.subject === "الجغرافيا" && q.part === 2)!;
    expect(intHistory.points).toBe(4);
    expect(intGeo.points).toBe(3);
  });

  it("التاريخ: ثلاثة أدوار — معرفي، تصنيف في جدول، قيمي — لا ثلاثة أسئلة كلامية", () => {
    expect(historySimple).toHaveLength(3);
    const [knowledge, table, values] = historySimple as [Q, Q, Q];

    expect(knowledge.bloom, "الدور الأول: استرجاع").toBe("remember");
    expect(knowledge.type).toBe("short");

    expect(table.bloom, "الدور الثاني: فهم — تصنيف").toBe("understand");
    expect(table.type, "التصنيف جدول فعلي لا سؤال نصي").toBe("matching");
    expect(table.pairs?.length ?? 0, "جدول بلا أزواج = جدول غير موجود").toBeGreaterThanOrEqual(3);
    expect(table.answerTable?.headers.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(table.answerTable?.rows.length ?? 0).toBeGreaterThanOrEqual(2);

    expect(values.bloom, "الدور الثالث: موقف معلَّل").toBe("evaluate");
    expect(values.type).toBe("analytical");
    expect(values.instruction ?? "").toMatch(/موقف/);
  });

  it("القيمي وحده يحمل النقطة العليا في الجزء الأول — 1ن لا أكثر", () => {
    const higherSimple = historySimple.filter((q) => HIGHER.includes(q.bloom ?? ""));
    expect(higherSimple).toHaveLength(1);
    expect(higherSimple[0]!.points).toBe(1);
    /* 1 + إدماج 7 = 8 بالضبط: القيد محسوب لا مُصادف */
    expect(bloomSplit(qs).higher).toBe(higherSimple[0]!.points + 7);
  });

  it("الجغرافيا: وضعيتان مجموعهما 4 — لا سؤال بلا وزن", () => {
    expect(geoSimple).toHaveLength(2);
    expect(geoSimple.reduce((n, q) => n + q.points, 0)).toBe(4);
    expect(geoSimple.every((q) => q.points >= 1)).toBe(true);
    const table = geoSimple.find((q) => q.type === "matching");
    expect(table, "لازم وضعية تصنيف جغرافية").toBeDefined();
    expect(table!.pairs?.length ?? 0).toBeGreaterThanOrEqual(3);
  });

  it("لا سؤال بمعطى = عنوان الوضعية، ولا جدول فارغ", () => {
    for (const q of qs.filter((x) => x.part === 1)) {
      expect((q.text ?? "").trim().length).toBeGreaterThan(10);
      expect(q.text ?? "").not.toMatch(/التقويم التحصيلي/);
      expect((q.instruction ?? "").trim().length).toBeGreaterThan(10);
      if (q.type === "matching") expect(q.pairs?.length ?? 0).toBeGreaterThan(0);
    }
  });

  it("الهيكل المولَّد يقبله schema كاملًا (بأزواجه وجدوله)", () => {
    const parsed = assessmentContentSchema.safeParse({
      kind: "exam",
      title: "التقويم التحصيلي",
      instructions: "",
      durationMin: 90,
      totalPoints: 20,
      questions: qs,
    });
    expect(parsed.success, JSON.stringify(parsed.error?.issues?.slice(0, 3))).toBe(true);
  });
});

describe("الأدوار في المستويات 1–3 متوسط (بنية 10+10)", () => {
  it("التاريخ فيه دور تصنيف في جدول، والنسب تبقى 60/40", () => {
    const qs = questionsOf("السنة الأولى متوسط", "التاريخ والجغرافيا");
    const history = qs.filter((q) => q.subject === "التاريخ" && q.part === 1);
    expect(history.some((q) => q.type === "matching")).toBe(true);
    /* الإدماجان 4+4 = 8ن عليا كاملة، فأي دور قيمي في الجزء الأول يكسر 60/40.
       الدور القيمي محصور في 4م — وهذا قيد رياضي لا تفضيل. */
    expect(history.every((q) => !HIGHER.includes(q.bloom ?? ""))).toBe(true);
    expect(bloomSplit(qs)).toEqual({ lower: 12, higher: 8 });
  });
});
