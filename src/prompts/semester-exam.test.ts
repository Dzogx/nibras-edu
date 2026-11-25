import { describe, expect, it } from "vitest";
import { questionTypes } from "@/schemas/assessment";
import { buildSemesterExamPrompt, type TaughtSituation } from "./semester-exam";

const SAMPLE: TaughtSituation[] = [
  { title: "وضعية تاريخية مدروسة", segment: "الوثائق التاريخية", subject: "التاريخ" },
  { title: "وضعية جغرافية مدروسة", segment: "المجال الجغرافي", subject: "الجغرافيا" },
  { title: "مفهوم مدني مدروس", segment: "الحياة الجماعية", subject: "التربية المدنية" },
];

function extractExampleJson(prompt: string): { totalPoints: number; durationMin: number; questions: {
  type: string; subject: string; part: number; points: number; text: string; bloom?: string;
  context?: string; sources?: { text: string }[]; instruction?: string; document?: string;
}[] } {
  const marker = prompt.indexOf("## هيكل JSON");
  expect(marker).toBeGreaterThanOrEqual(0);
  const start = prompt.indexOf("{", marker);
  expect(start).toBeGreaterThan(marker);
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let i = start; i < prompt.length; i++) {
    const ch = prompt[i]!;
    if (quoted) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return JSON.parse(prompt.slice(start, i + 1));
  }
  throw new Error("مثال JSON في الموجّه غير مكتمل");
}

function sumBySubject(questions: ReturnType<typeof extractExampleJson>["questions"]) {
  return Object.fromEntries(
    [...new Set(questions.map((q) => q.subject))].map((subject) => [
      subject,
      questions.filter((q) => q.subject === subject).reduce((n, q) => n + q.points, 0),
    ]),
  );
}

describe("بنية مولّد التقويم التحصيلي — مطابقة القاعدة للمستوى والمادة", () => {
  it("1-3AM: 10+10 لا تتلوث ببنية 4AM (13+7)", () => {
    const prompt = buildSemesterExamPrompt({ level: "السنة الأولى متوسط", subject: "التاريخ", semester: 1, situations: SAMPLE.slice(0, 2) });
    const json = extractExampleJson(prompt.user);
    expect(json.totalPoints).toBe(20);
    expect(json.questions).toHaveLength(8); /* 3 بسيط + إدماج لكل مادة */
    expect(sumBySubject(json.questions)).toEqual({ التاريخ: 10, الجغرافيا: 10 });
    expect(json.questions.filter((q) => q.subject === "التاريخ" && q.part === 2)).toHaveLength(1);
    expect(json.questions.filter((q) => q.subject === "الجغرافيا" && q.part === 2)).toHaveLength(1);
    expect(prompt.user).toContain("التاريخ: 6ن بسيط + 4ن إدماج");
    expect(prompt.user).toContain("الجغرافيا: 6ن بسيط + 4ن إدماج");
    expect(prompt.user).not.toContain("التاريخ: 9ن بسيط + 4ن إدماج");
  });

  /* قرار الأستاذ (2026-11-25): «إدماجيتان لكل مادة وضعية إدماجية» —
     أي وضعية إدماجية واحدة لكل مادة في الورقة المشتركة، لا واحدة للورقة كلها. */
  it("الورقة المشتركة: وضعية إدماجية واحدة لكل مادة (لا واحدة للورقة ولا اثنتان للمادة)", () => {
    const prompt = buildSemesterExamPrompt({
      level: "السنة الرابعة متوسط",
      subject: "التاريخ والجغرافيا",
      semester: 2,
      situations: SAMPLE.slice(0, 2),
    });
    const json = extractExampleJson(prompt.user);
    for (const subject of ["التاريخ", "الجغرافيا"]) {
      const integrations = json.questions.filter((q) => q.subject === subject && q.type === "integration");
      expect(integrations, subject).toHaveLength(1);
      expect(integrations[0]!.part).toBe(2);
      expect(integrations[0]!.points).toBe(subject === "التاريخ" ? 4 : 3);
      /* الإدماجي يحمل سياقًا وسندين وتعليمة مستقلة */
      expect(integrations[0]!.context?.trim().length ?? 0).toBeGreaterThan(0);
      expect(integrations[0]!.sources?.length ?? 0).toBe(2);
      expect(integrations[0]!.instruction ?? "").toContain("اعتمادًا على السندين ومكتسباتك القبلية");
    }
    expect(prompt.user).toContain("لكل مادة وضعيات بسيطة ووضعية إدماجية");
  });

  it("فرض 1–3م: 20ن بلا وضعية إدماجية", () => {
    const prompt = buildSemesterExamPrompt({
      level: "السنة الأولى متوسط",
      subject: "التاريخ والجغرافيا",
      semester: 1,
      examKind: "quiz",
      situations: SAMPLE.slice(0, 2),
    });
    const json = extractExampleJson(prompt.user);
    expect(json.questions.every((q) => q.type !== "integration" && q.part === 1)).toBe(true);
    expect(sumBySubject(json.questions)).toEqual({ التاريخ: 10, الجغرافيا: 10 });
    expect(prompt.user).toContain("بلا إدماج");
    expect(json.questions.reduce((n, q) => n + q.points, 0)).toBe(20);
  });

  it("4AM: يوزع النقاط 13+7 كما تقضي القاعدة", () => {
    const prompt = buildSemesterExamPrompt({ level: "السنة الرابعة متوسط", subject: "الجغرافيا", semester: 1, situations: SAMPLE.slice(0, 2) });
    const json = extractExampleJson(prompt.user);
    expect(sumBySubject(json.questions)).toEqual({ التاريخ: 13, الجغرافيا: 7 });
    expect(prompt.user).toContain("التاريخ: 9ن بسيط + 4ن إدماج");
    expect(prompt.user).toContain("الجغرافيا: 4ن بسيط + 3ن إدماج");
    const historySimple = json.questions.filter((q) => q.subject === "التاريخ" && q.part === 1);
    expect(historySimple.length).toBeGreaterThanOrEqual(3);
    expect(historySimple.length).toBeLessThanOrEqual(4);
    expect(historySimple.reduce((n, q) => n + q.points, 0)).toBe(9);
    const lower = json.questions.filter((q) => ["remember", "understand", "apply"].includes(q.bloom ?? "")).reduce((n, q) => n + q.points, 0);
    const higher = json.questions.filter((q) => ["analyze", "evaluate", "synthesize"].includes(q.bloom ?? "")).reduce((n, q) => n + q.points, 0);
    expect(lower).toBe(12);
    expect(higher).toBe(8);
  });

  it("التربية المدنية اختبار مستقل: 20 نقطة، 60 دقيقة، بلا وضعيات تاريخ/جغرافيا", () => {
    const prompt = buildSemesterExamPrompt({ level: "السنة الثانية متوسط", subject: "التربية المدنية", semester: 2, situations: [SAMPLE[2]!] });
    const json = extractExampleJson(prompt.user);
    expect(json.totalPoints).toBe(20);
    expect(json.durationMin).toBe(60);
    expect(sumBySubject(json.questions)).toEqual({ "التربية المدنية": 20 });
    expect(json.questions).toHaveLength(4);
    expect(prompt.user).toContain("اختبار مستقل في التربية المدنية");
    expect(prompt.user).not.toContain('"subject": "التاريخ"');
    expect(prompt.user).not.toContain('"subject": "الجغرافيا"');
  });

  it("يحقن نصوص السندات الرسمية في الموجّه عندما تُمرَّر الحزمة", () => {
    const pack = {
      title: "الصلح والوساطة الاجتماعية",
      sourceLabels: ["الكتاب المدرسي ص10-15"],
      supportTexts: ["آيات قرآنية ص من 10 إلى 15"],
      learningElements: ["تعريف الصلح"],
      resources: ["الصلح", "الوساطة"],
      bloomTags: [],
      memoObjectives: [],
      competency: "يحل النزاعات بالطرق السلمية",
      instructions: [{ text: "عرّف الوساطة", supports: "الوثيقة 4 ص13" }],
      hasVerifiedText: true,
    };
    const prompt = buildSemesterExamPrompt({
      level: "السنة الرابعة متوسط",
      subject: "التربية المدنية",
      semester: 1,
      situations: [{ title: "الصلح والوساطة الاجتماعية", segment: "الحياة الجماعية", subject: "التربية المدنية", source: "official", sourcePack: pack }],
    });
    expect(prompt.user).toContain("الكتاب المدرسي ص10-15");
    expect(prompt.user).toContain("آيات قرآنية ص من 10 إلى 15");
    expect(prompt.user).toContain("لا تختلق جريدة");
  });

  it("يدرج عناصر التقويم المختارة ويمنع الفراغات العامة", () => {
    const prompt = buildSemesterExamPrompt({
      level: "السنة الأولى متوسط",
      subject: "التاريخ والجغرافيا",
      semester: 1,
      situations: [
        { title: "الآثار القديمة", segment: "ما قبل التاريخ", subject: "التاريخ", focusElements: ["أدوات الإنسان الحجري", "رسوم الكهوف"] },
        { title: "المجال الجغرافي", segment: "المجال", subject: "الجغرافيا", focusElements: ["الموقع الفلكي"] },
      ],
    });
    expect(prompt.user).toContain("أدوات الإنسان الحجري");
    expect(prompt.user).toContain("رسوم الكهوف");
    expect(prompt.user).toContain("عناصر التقويم المختارة");
    expect(prompt.user).toContain("كل وضعية بسيطة تسأل عن عنصر مسمّى");
    expect(prompt.user).toContain("نفّذ الهيكل حرفيًا");
  });

  it("هيكل 4AM: وضعية بسيطة = معطى + تعليمة واحدة، والإدماج سندين", () => {
    const prompt = buildSemesterExamPrompt({
      level: "السنة الرابعة متوسط",
      subject: "التاريخ والجغرافيا",
      semester: 2,
      situations: SAMPLE.slice(0, 2),
    });
    expect(prompt.user).toContain("معطى واحد");
    expect(prompt.user).toContain("تعليمة واحدة");
    expect(prompt.user).toContain("السند 2");
    const json = extractExampleJson(prompt.user);
    const simple = json.questions.filter((q) => q.part === 1);
    expect(simple.every((q) => (q.instruction ?? "").length > 5)).toBe(true);
  });

  it("كل نوع سؤال في الهيكل تقبله schema، وحقول الإدماج حاضرة", () => {
    for (const level of ["السنة الأولى متوسط", "السنة الرابعة متوسط"]) {
      const prompt = buildSemesterExamPrompt({ level, subject: "التاريخ والجغرافيا", semester: 1, situations: SAMPLE.slice(0, 2) });
      const json = extractExampleJson(prompt.user);
      for (const q of json.questions) {
        expect(questionTypes).toContain(q.type);
        expect(q.text.trim()).not.toBe("");
        if (q.part === 1) expect((q.instruction ?? "").trim().length).toBeGreaterThan(5);
        if (q.type === "integration") {
          expect(q.context?.trim()).toBeTruthy();
          expect(q.instruction?.trim()).toBeTruthy();
          expect(q.sources?.length).toBeGreaterThanOrEqual(2);
          expect(q.sources?.[0]?.text.trim()).toBeTruthy();
          expect(q.part).toBe(2);
        }
      }
    }
  });
});
