import { describe, expect, it } from "vitest";
import { STRATEGIES_BANK } from "@/data/strategies-bank";
import { SITUATIONS } from "@/data/situations";
import { buildStrategyKit } from "./strategy-kit";
import { buildKitFacts } from "./kit-content";

/* ═══ عينة استراتيجيات تغطي كل العائلات ═══ */
const SAMPLE_STRATEGIES = ["jigsaw", "role_play", "millionaire", "exit_ticket", "brainstorming"];

/* كل الوضعيات الرسمية (بدون إدماج) مع مقاطعها */
const ALL_SITUATIONS: { level: string; levelShort: string; subject: string; subjectName: string; segment: string; title: string }[] = [];
{
  const levelNames: Record<string, string> = {
    "1AM": "السنة الأولى متوسط",
    "2AM": "السنة الثانية متوسط",
    "3AM": "السنة الثالثة متوسط",
    "4AM": "السنة الرابعة متوسط",
  };
  const subjectNames: Record<string, string> = {
    "sub-hist": "التاريخ",
    "sub-geo": "الجغرافيا",
    "sub-civ": "التربية المدنية",
  };
  for (const [levelShort, subjects] of Object.entries(SITUATIONS)) {
    for (const [subKey, segments] of Object.entries(subjects)) {
      for (const [segment, sits] of Object.entries(segments)) {
        for (const sit of sits) {
          if (sit.integration) continue;
          ALL_SITUATIONS.push({
            level: levelNames[levelShort] ?? levelShort,
            levelShort,
            subject: subKey,
            subjectName: subjectNames[subKey] ?? "",
            segment,
            title: sit.title,
          });
        }
      }
    }
  }
}

const OCR_JUNK = /األ|اإل|اآل|اال/;
const PLACEHOLDER_ONLY = /^[….\s]+$/;

function kitText(kit: ReturnType<typeof buildStrategyKit>): string {
  return JSON.stringify({
    cards: kit.studentCards,
    ws: kit.worksheet,
    board: kit.board,
  });
}

describe("عدة الاستراتيجية — التغطية الشاملة", () => {
  it("كل الوضعيات (108) × عينة استراتيجيات: بطاقات وورقة عمل بمحتوى حقيقي", () => {
    expect(ALL_SITUATIONS.length).toBeGreaterThanOrEqual(100);
    let kitsBuilt = 0;
    for (const sit of ALL_SITUATIONS) {
      for (const sid of SAMPLE_STRATEGIES) {
        const kit = buildStrategyKit({
          strategyId: sid,
          lesson: { title: sit.title, subject: sit.subjectName, level: sit.level },
          segment: sit.segment,
        });
        kitsBuilt += 1;

        /* البطاقات: موجودة وممتلئة */
        expect(kit.studentCards.length, `${sit.title}/${sid}: بطاقات`).toBeGreaterThanOrEqual(2);
        for (const card of kit.studentCards) {
          expect(card.body.length, `${sit.title}/${sid}/${card.header}: أسطر`).toBeGreaterThanOrEqual(1);
          const total = card.body.join(" ");
          expect(total.length, `${sit.title}/${sid}/${card.header}: محتوى`).toBeGreaterThanOrEqual(15);
          for (const line of card.body) {
            expect(PLACEHOLDER_ONLY.test(line), `${sit.title}/${sid}/${card.header}: سطر فارغ`).toBe(false);
            expect(OCR_JUNK.test(line), `${sit.title}/${sid}/${card.header}: ضجيج OCR «${line.slice(0, 30)}»`).toBe(false);
          }
          expect(card.mission.length).toBeGreaterThanOrEqual(10);
        }

        /* ورقة العمل: تمارين فعلية */
        const items = kit.worksheet.sections.flatMap((s) => s.items);
        expect(items.length, `${sit.title}/${sid}: تمارين`).toBeGreaterThanOrEqual(3);
        for (const item of items) {
          if (item.kind === "fill") expect(item.answer.length).toBeGreaterThanOrEqual(3);
          if (item.kind === "mcq") {
            expect(item.options.length).toBeGreaterThanOrEqual(3);
            expect(item.answer).toBeGreaterThanOrEqual(0);
            expect(item.answer).toBeLessThan(item.options.length);
          }
          if (item.kind === "tf") expect(item.text.length).toBeGreaterThanOrEqual(15);
        }
        /* سلم التصحيح يغطي التمارين ذات المفتاح */
        const keyable = items.filter((i) => ["fill", "tf", "mcq", "match", "clue"].includes(i.kind));
        expect(kit.worksheet.answerKey.length, `${sit.title}/${sid}: مفتاح`).toBe(keyable.length);

        /* لا ضجيج OCR في النص كله */
        expect(OCR_JUNK.test(kitText(kit)), `${sit.title}/${sid}: ضجيج OCR`).toBe(false);
      }
    }
    expect(kitsBuilt).toBeGreaterThan(500);
  }, 240_000);

  it("كل الاستراتيجيات الـ34 تعمل دون انهيار على وضعيات من كل المواد", () => {
    const probes = [
      { title: "الثورة التحريرية", subject: "التاريخ", level: "السنة الرابعة متوسط", segment: "التاريخ الوطني" },
      { title: "المخاطر الكبرى بالجزائر", subject: "الجغرافيا", level: "السنة الرابعة متوسط", segment: "السكان والبيئة" },
      { title: "المؤسسات القضائية", subject: "التربية المدنية", level: "السنة الرابعة متوسط", segment: "الحياة الجماعية" },
      { title: "دراسة الآثار", subject: "التاريخ", level: "السنة الأولى متوسط", segment: "الوثائق التاريخية" },
    ];
    expect(STRATEGIES_BANK.length).toBe(34);
    for (const p of probes) {
      for (const s of STRATEGIES_BANK) {
        const kit = buildStrategyKit({ strategyId: s.id, lesson: { ...p }, segment: p.segment });
        expect(kit.studentCards.length, `${p.title}/${s.name}`).toBeGreaterThanOrEqual(2);
        const items = kit.worksheet.sections.flatMap((x) => x.items);
        expect(items.length, `${p.title}/${s.name}: تمارين`).toBeGreaterThanOrEqual(3);
      }
    }
  }, 120_000);
});

describe("عدة الاستراتيجية — التأريض المعرفي", () => {
  it("الثورة التحريرية: التواريخ الموثقة حاضرة والخطأ الشائع مستعمل كتمرين", () => {
    const kit = buildStrategyKit({
      strategyId: "millionaire",
      lesson: { title: "الثورة التحريرية", subject: "التاريخ", level: "السنة الرابعة متوسط" },
      segment: "التاريخ الوطني",
    });
    const text = kitText(kit);
    expect(text).toContain("1954");
    /* مفتاح التصحيح يميز الصحيح عن الخطأ الشائع */
    expect(kit.worksheet.answerKey.some((k) => k.answer.includes("1954"))).toBe(true);
    const mcqs = kit.worksheet.sections.flatMap((s) => s.items).filter((i) => i.kind === "mcq") as Extract<
      ReturnType<typeof buildStrategyKit>["worksheet"]["sections"][number]["items"][number],
      { kind: "mcq" }
    >[];
    expect(mcqs.length).toBeGreaterThanOrEqual(2);
    for (const m of mcqs) {
      expect(m.options[m.answer]).toBeTruthy();
    }
  });

  it("الاحتلال الفرنسي: 1830 موثقة في المحتوى", () => {
    const kit = buildStrategyKit({
      strategyId: "human_timeline",
      lesson: { title: "الاحتلال الفرنسي للجزائر ومقاومته", subject: "التاريخ", level: "السنة الرابعة متوسط" },
      segment: "التاريخ الوطني",
    });
    expect(kitText(kit)).toContain("1830");
  });

  it("ورقة العمل تستمد معطياتها من مذكرات الوضعية (لا محتوى عامًا)", () => {
    const probes = ALL_SITUATIONS.filter((_, i) => i % 12 === 0).slice(0, 12);
    expect(probes.length).toBeGreaterThanOrEqual(8);
    for (const sit of probes) {
      const facts = buildKitFacts(sit.level, sit.subjectName, sit.title, sit.segment);
      const kit = buildStrategyKit({
        strategyId: "jigsaw",
        lesson: { title: sit.title, subject: sit.subjectName, level: sit.level },
        segment: sit.segment,
      });
      const text = kitText(kit);
      /* على الأقل معطى واحد حقيقي: مفهوم، تاريخ، أو جملة من المذكرة */
      const hasConcept = facts.concepts.some((c) => c.length >= 4 && text.includes(c.slice(0, Math.min(c.length, 8))));
      const hasDate = facts.dates.some((d) => text.includes(d.year));
      const hasPoint = facts.keyPoints.some((p) => {
        const words = p.split(/\s+/).filter((w) => w.length >= 5);
        return words.slice(0, 6).some((w) => text.includes(w));
      });
      expect(
        hasConcept || hasDate || hasPoint,
        `${sit.title}: لا أثر لمذكرة الوضعية في العدة (مفهوم=${hasConcept} تاريخ=${hasDate} نقطة=${hasPoint})`,
      ).toBe(true);
    }
  });

  it("وضعية بدون مقطع (رابط قديم): تعمل وتبقى مؤرَّضة", () => {
    const kit = buildStrategyKit({
      strategyId: "treasure_hunt",
      lesson: { title: "الثورة التحريرية", subject: "التاريخ", level: "السنة الرابعة متوسط" },
    });
    expect(kit.studentCards.length).toBeGreaterThanOrEqual(3);
    expect(kitText(kit)).toContain("1954");
  });
});
