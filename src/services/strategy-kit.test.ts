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
        /* سلم التصحيح يغطي التمارين ذات المفتاح + مداخل الشبكة المتقاطعة */
        const keyable = items.filter((i) => ["fill", "tf", "mcq", "match", "clue"].includes(i.kind));
        const puzzleKeys = kit.worksheet.puzzle ? kit.worksheet.puzzle.entries.length : 0;
        expect(kit.worksheet.answerKey.length, `${sit.title}/${sid}: مفتاح`).toBe(keyable.length + puzzleKeys);

        /* لا ضجيج OCR في النص كله */
        expect(OCR_JUNK.test(kitText(kit)), `${sit.title}/${sid}: ضجيج OCR`).toBe(false);
      }
    }
    expect(kitsBuilt).toBeGreaterThan(500);
  }, 240_000);

  it("كل استراتيجيات البنك تعمل دون انهيار على وضعيات من كل المواد", () => {
    const probes = [
      { title: "الثورة التحريرية", subject: "التاريخ", level: "السنة الرابعة متوسط", segment: "التاريخ الوطني" },
      { title: "المخاطر الكبرى بالجزائر", subject: "الجغرافيا", level: "السنة الرابعة متوسط", segment: "السكان والبيئة" },
      { title: "المؤسسات القضائية", subject: "التربية المدنية", level: "السنة الرابعة متوسط", segment: "الحياة الجماعية" },
      { title: "دراسة الآثار", subject: "التاريخ", level: "السنة الأولى متوسط", segment: "الوثائق التاريخية" },
    ];
    expect(STRATEGIES_BANK.length).toBeGreaterThanOrEqual(70);
    expect(new Set(STRATEGIES_BANK.map((s) => s.id)).size).toBe(STRATEGIES_BANK.length);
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

describe("الطبقة الإبداعية الثانية", () => {
  it("الشبكة المتقاطعة المتشابكة: تُبنى من تعريفات المذكرة وكل حرف في موضعه", () => {
    const kit = buildStrategyKit({
      strategyId: "crossword",
      lesson: { title: "تقبل الآخر", subject: "التربية المدنية", level: "السنة الأولى متوسط" },
      segment: "الحياة الجماعية",
    });
    const puzzle = kit.worksheet.puzzle;
    expect(puzzle).not.toBeNull();
    if (!puzzle) return;
    expect(puzzle.entries.length).toBeGreaterThanOrEqual(2);
    expect(puzzle.rows).toBeLessThanOrEqual(13);
    expect(puzzle.cols).toBeLessThanOrEqual(13);
    /* كل إجابة تُطابق حروف الشبكة في اتجاهها */
    const findStart = (num: number) => {
      for (let r = 0; r < puzzle.rows; r++) {
        for (let c = 0; c < puzzle.cols; c++) {
          if (puzzle.numbers[r]![c] === num) return { r, c };
        }
      }
      throw new Error(`بداية رقم ${num} غير موجودة`);
    };
    const covered = new Set<string>();
    for (const e of puzzle.entries) {
      const { r, c } = findStart(e.num);
      for (let i = 0; i < e.answer.length; i++) {
        const rr = e.dir === "down" ? r + i : r;
        const cc = e.dir === "across" ? c + i : c;
        expect(puzzle.cells[rr]?.[cc] ?? null, `خانة (${rr},${cc}) من «${e.answer}»`).toBe(e.answer[i]);
        covered.add(`${rr},${cc}`);
      }
    }
    /* لا خلية مكتوبة خارج الكلمات */
    for (let r = 0; r < puzzle.rows; r++) {
      for (let c = 0; c < puzzle.cols; c++) {
        if (puzzle.cells[r]![c] !== null) expect(covered.has(`${r},${c}`)).toBe(true);
      }
    }
    /* الإجابات ضمن مفاتيح السلم */
    const keyAnswers = kit.worksheet.answerKey.map((k) => k.answer);
    for (const e of puzzle.entries) expect(keyAnswers).toContain(e.answer);
  });

  it("بطاقة جيب الأستاذ: التواريخ الحرجة والتحذيرات من الأخطاء الشائعة", () => {
    const kit = buildStrategyKit({
      strategyId: "jigsaw",
      lesson: { title: "الثورة التحريرية", subject: "التاريخ", level: "السنة الرابعة متوسط" },
      segment: "التاريخ الوطني",
    });
    expect(kit.pocket.dates.some((d) => d.year === "1954")).toBe(true);
    expect(kit.pocket.warnings.length).toBeGreaterThanOrEqual(1);
    expect(kit.pocket.warnings[0]).toContain("1954");
  });

  it("شريط الخط الزمني: تواريخ موثقة للاستراتيجية الزمنية", () => {
    const kit = buildStrategyKit({
      strategyId: "human_timeline",
      lesson: { title: "الثورة التحريرية", subject: "التاريخ", level: "السنة الرابعة متوسط" },
      segment: "التاريخ الوطني",
    });
    expect(kit.timeline.length).toBeGreaterThanOrEqual(3);
    expect(kit.timeline.some((t) => t.year === "1954")).toBe(true);
    expect(kit.timeline.some((t) => t.year === "1962")).toBe(true);
  });
});

/* ═══ اللؤلؤ الثماني — الحالات المخصصة تشتعل فعلاً ═══ */
describe("اللؤلؤ المضاف — بطاقات وأوراق مخصصة", () => {
  const probe = { title: "الثورة التحريرية", subject: "التاريخ", level: "السنة الرابعة متوسط", segment: "التاريخ الوطني" };

  it("فراير: أربع بطاقات للأرباع الأربعة — ربع «لا أمثلة» موجود", () => {
    const kit = buildStrategyKit({ strategyId: "frayer", lesson: probe, segment: probe.segment });
    expect(kit.studentCards.length).toBe(4);
    expect(kit.studentCards.some((c) => c.header.includes("لا الأمثلة"))).toBe(true);
    expect(kit.worksheet.sections.some((s) => s.header.includes("لا أمثلة"))).toBe(true);
  });

  it("فجوة المعلومات: بطاقتا النصفين (أ/ب) + بطاقة المركّب", () => {
    const kit = buildStrategyKit({ strategyId: "information_gap", lesson: probe, segment: probe.segment });
    expect(kit.studentCards.some((c) => c.header.includes("سند أ"))).toBe(true);
    expect(kit.studentCards.some((c) => c.header.includes("سند ب"))).toBe(true);
    expect(kit.worksheet.sections.some((s) => s.header.includes("أسئلتي لزميلي"))).toBe(true);
  });

  it("استنطاق النص: النقد الخارجي والداخلي والقاضي", () => {
    const kit = buildStrategyKit({ strategyId: "text_interrogation", lesson: probe, segment: probe.segment });
    expect(kit.studentCards.some((c) => c.header.includes("الناقد الخارجي"))).toBe(true);
    expect(kit.worksheet.sections.some((s) => s.header.includes("بطاقة هوية النص"))).toBe(true);
  });

  it("رافت: بطاقات الدور والجمهور والإنتاج", () => {
    const kit = buildStrategyKit({ strategyId: "raft", lesson: probe, segment: probe.segment });
    expect(kit.studentCards.filter((c) => c.shape === "mask").length).toBe(3);
  });

  it("خماسية لماذا: سلسلة الخمسة في ورقة العمل", () => {
    const kit = buildStrategyKit({ strategyId: "five_whys", lesson: probe, segment: probe.segment });
    const chain = kit.worksheet.sections.find((s) => s.header.includes("السلسلة"));
    expect(chain).toBeTruthy();
    expect(chain!.items.length).toBe(5);
  });

  it("شجرة المشكلات: الجذور والجذع والأفرع", () => {
    const kit = buildStrategyKit({ strategyId: "problem_tree", lesson: probe, segment: probe.segment });
    expect(kit.worksheet.sections.some((s) => s.header.includes("الجذور"))).toBe(true);
    expect(kit.worksheet.sections.some((s) => s.header.includes("الأفرع"))).toBe(true);
  });

  it("اللؤلؤ كله: بطاقتان على الأقل و3 تمارين على الأقل في كل مادة", () => {
    const pearls = ["frayer", "information_gap", "problem_tree", "raft", "inside_outside", "five_whys", "take_one_give_one", "text_interrogation", "six_hats", "four_corners", "kwl", "pmi", "lotus"];
    const probes = [
      { title: "المخاطر الكبرى بالجزائر", subject: "الجغرافيا", level: "السنة الرابعة متوسط", segment: "السكان والبيئة" },
      { title: "المؤسسات القضائية", subject: "التربية المدنية", level: "السنة الرابعة متوسط", segment: "الحياة الجماعية" },
    ];
    for (const id of pearls) {
      for (const p of probes) {
        const kit = buildStrategyKit({ strategyId: id, lesson: p, segment: p.segment });
        expect(kit.studentCards.length, `${id}/${p.subject}`).toBeGreaterThanOrEqual(2);
        expect(kit.worksheet.sections.flatMap((s) => s.items).length, `${id}/${p.subject}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
