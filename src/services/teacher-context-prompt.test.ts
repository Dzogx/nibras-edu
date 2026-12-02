import { describe, expect, it } from "vitest";
import curriculumMap from "@/data/curriculum-map.json";
import {
  instructionLine,
  levelShortFromName,
  subjectKeyFromName,
  teacherContextPromptSection,
  teacherContextSchema,
} from "./teacher-context";

/* ============================================================
 * P1-7 (تدقيق 28 نوفمبر 2026): في خريطة المنهج 378 تعليمة بصيغة كائن
 * {text, supports, knowledge}؛ موجّه السياق كان يطبعها «[object Object]»
 * فيتلقى النموذج تعليمات فارغة المعنى. الاختبار يمسح كل الوضعيات.
 * ============================================================ */

type Sit = { situationTitle: string; instructions?: Record<string, unknown> };
type Unit = { unitTitle?: string; situations?: Sit[] };

function allSituations(): { level: string; subject: string; unit: string; sit: Sit }[] {
  const out: { level: string; subject: string; unit: string; sit: Sit }[] = [];
  const map = curriculumMap as unknown as Record<string, Record<string, { units?: Unit[] }>>;
  for (const level of Object.keys(map)) {
    for (const subject of Object.keys(map[level]!)) {
      for (const u of map[level]![subject]!.units ?? []) {
        for (const sit of u.situations ?? []) out.push({ level, subject, unit: u.unitTitle ?? "", sit });
      }
    }
  }
  return out;
}

function ctxFor(level: string, subject: string, unit: string, lessonTitle: string) {
  return teacherContextSchema.parse({
    userId: "t",
    level,
    levelShort: levelShortFromName(level),
    subject,
    subjectKey: subjectKeyFromName(subject),
    segment: unit,
    lessonTitle,
    provenance: { sourceTitle: "", sourceFile: "", sourceLocation: "", matchingStatus: "unmatched", confidence: 0.3, generatedAt: "2026-11-30T00:00:00Z" },
  });
}

describe("instructionLine", () => {
  it("نص بسيط يبقى كما هو", () => {
    expect(instructionLine("استنتج أهداف الحصار البحري.")).toBe("استنتج أهداف الحصار البحري.");
  });

  it("كائن {text,supports,knowledge} يصير نصًّا مقروءًا لا «[object Object]»", () => {
    const line = instructionLine({ text: "صنف أنواع الآثار", supports: "صور ص11", knowledge: "الآثار المادية" });
    expect(line).toContain("صنف أنواع الآثار");
    expect(line).toContain("صور ص11");
    expect(line).toContain("الآثار المادية");
    expect(line).not.toContain("[object Object]");
  });

  it("كائن بنص فقط، وقيم غير صالحة تُهمَل دون رمي", () => {
    expect(instructionLine({ text: "عدّد" })).toBe("عدّد");
    expect(instructionLine({ text: "" })).toBe("");
    expect(instructionLine(null)).toBe("");
    expect(instructionLine(5)).toBe("");
    expect(instructionLine({ supports: "x" })).toBe("");
  });

  it("المضامين الطويلة تُقتطع حتى لا يتضخم الموجّه", () => {
    const line = instructionLine({ text: "عدّد", knowledge: "ن".repeat(1000) });
    expect(line.length).toBeLessThan(400);
  });
});

describe("موجّه السياق على كل وضعيات خريطة المنهج", () => {
  it("لا «[object Object]» في أي موجّه، والتعليمات الكائنية تظهر نصًّا", () => {
    const all = allSituations();
    expect(all.length).toBeGreaterThan(100);
    const bad: string[] = [];
    let objectForm = 0;
    let objectFormRendered = 0;
    /* عنوان مكرَّر في المستوى والمادة (مثل «إدماج كلي» في عدة مقاطع) يلتقط البحث بالعنوان
       إحداها دون اعتبار المقطع — مسألة منفصلة موثّقة في تقرير المتابعة، فلا تُحتسب هنا */
    const titleCount = new Map<string, number>();
    for (const { level, subject, sit } of all) {
      const k = `${level}|${subject}|${sit.situationTitle}`;
      titleCount.set(k, (titleCount.get(k) ?? 0) + 1);
    }
    for (const { level, subject, unit, sit } of all) {
      const prompt = teacherContextPromptSection(ctxFor(level, subject, unit, sit.situationTitle));
      if (prompt.includes("[object Object]")) bad.push(`${level} / ${subject} / ${sit.situationTitle}`);
      const first = sit.instructions?.first;
      const unique = titleCount.get(`${level}|${subject}|${sit.situationTitle}`) === 1;
      if (unique && first && typeof first === "object") {
        objectForm++;
        if (prompt.includes(String((first as { text?: string }).text ?? "").slice(0, 15))) objectFormRendered++;
      }
    }
    expect(bad).toEqual([]);
    expect(objectForm).toBeGreaterThan(0);
    expect(objectFormRendered).toBe(objectForm);
  });
});
