import { describe, expect, it } from "vitest";

/* ============================================================
 * P6 — إصلاح جودة التأصيل: اختبارات بالسلاسل الحقيقية
 * من مذكرة رقم 11 (تاريخ 4AM — الثورة التحريرية 1954)
 * والمذكرات الشقيقة، كما وردت حرفيًا في بيانات المنهاج.
 * ============================================================ */

import { fixMemoOcr, fixMemoWordJoins } from "@/lib/arabic";
import { buildKitFacts } from "@/services/kit-content";

describe("P6 — وصل الكلمات المقطوعة (نصوص حقيقية من المذكرات)", () => {
  it("«مآث ر وبطوالت شعبي ة» ← «مآثر وبطولات شعبية»", () => {
    expect(fixMemoOcr("مآث ر وبطوالت شعبي ة.")).toBe("مآثر وبطولات شعبية.");
  });

  it("«ال تعايش السلمي» ← «التعايش السلمي»", () => {
    expect(fixMemoOcr("سيرها نحو ال تعايش السلمي")).toContain("نحو التعايش السلمي");
  });

  it("«المنتـــ ــــوج» (تطويل بمسافة) ← «المنتوج» — الكلمة الرسمية في المذكرات", () => {
    expect(fixMemoOcr("المنتـــــــ ــــــــوج")).toBe("المنتوج");
  });

  it("«المواثي ق» و«الشع وب» و«المص ير» — شظايا حرف/حرفين", () => {
    expect(fixMemoOcr("ظهور المواثي ق الدولية")).toContain("المواثيق");
    expect(fixMemoOcr("حق الشع وب في تقرير المص ير")).toContain("الشعوب");
    expect(fixMemoOcr("حق الشع وب في تقرير المص ير")).toContain("المصير");
  });

  it("«ا لتاريخية» ← «التاريخية» (ألف لاصقة)", () => {
    expect(fixMemoOcr("التطورات ا لتاريخية للجزائر")).toContain("التطورات التاريخية");
  });

  it("انقلابات لا↔ال: «االحتالل» و«اندالع» و«الخاجية»", () => {
    expect(fixMemoOcr("منذ االحتالل الفرنسي")).toContain("منذ الاحتلال الفرنسي");
    expect(fixMemoOcr("أسباب اندالع الثورة")).toContain("أسباب اندلاع الثورة");
    expect(fixMemoOcr("الظروف الخاجية")).toContain("الظروف الخارجية");
  });

  it("الكلمات الحقيقية محمية: واو العطف وفي/من/لا و«ديان بيان فو»", () => {
    expect(fixMemoOcr("التاريخ و الجغرافيا")).toContain("التاريخ و الجغرافيا");
    expect(fixMemoOcr("ذهب في من زار لا يمكن")).toContain("ذهب في من زار لا يمكن");
    expect(fixMemoOcr("معركة ديان بيان فو ماي 1954")).toContain("ديان بيان فو");
  });

  it("P6-bis: لا التهام كلمات حقيقية (انعكاسات التحقق الحي): نص/ص الصفحة/له", () => {
    expect(fixMemoOcr("اعتمادا على نص الكتاب ص- 64 - 62")).toContain("على نص الكتاب ص- 64");
    expect(fixMemoOcr("هذا له معنى")).toContain("له معنى");
    expect(fixMemoOcr("قد يكون ثم بعد")).toContain("قد يكون ثم بعد");
    expect(fixMemoOcr("أحاطت باندالع الثورة")).toContain("باندلاع الثورة");
  });

  it("fixMemoWordJoins وحدها: القواعد الجوهرية بلا قاموس", () => {
    expect(fixMemoWordJoins("ال تعايش السلمي")).toBe("التعايش السلمي");
    expect(fixMemoWordJoins("شعبي ة")).toBe("شعبية");
    expect(fixMemoWordJoins("مآث ر")).toBe("مآثر");
  });
});

describe("P6 — مستخرج الحقائق على المذكرة الحقيقية (رقم 11)", () => {
  const facts = buildKitFacts(
    "السنة الرابعة متوسط",
    "التاريخ",
    "الثورة التحريرية 1954",
    "التاريخ الوطني",
  );

  it("المفاهيم نظيفة: لا شظايا مقطوعة ولا «ال» مفردة", () => {
    expect(facts.concepts.length).toBeGreaterThanOrEqual(2);
    for (const c of facts.concepts) {
      /* لا مسافة تلي حرفًا مفردًا معلقًا داخل المفهوم */
      expect(c).not.toMatch(/\s[\u0600-\u06FF]\s/);
      expect(c).not.toMatch(/(^|\s)ال(\s|$)/);
      expect(c).not.toContain("المنت وج");
      expect(c).not.toContain("بطوالت");
      expect(c.trim().length).toBeGreaterThanOrEqual(3);
    }
  });

  it("«التعايش السلمي» يظهر سليمًا (كان «ال تعايش السلمي»)", () => {
    expect(facts.concepts.some((c) => c.includes("تعايش"))).toBe(true);
    const t = facts.concepts.find((c) => c.includes("تعايش"))!;
    expect(t).toContain("التعايش السلمي");
  });

  it("لا أرقام ولا تواريخ في المفاهيم («1954» ليست مفهومًا)", () => {
    for (const c of facts.concepts) {
      expect(c).not.toMatch(/\d/);
    }
  });

  it("الكفاءة الختامية من المذكرة نظيفة: لا «البطوالت» ولا أسطرًا مكسورة", () => {
    const body = facts.memoBody as { finalCompetency?: string; globalCompetency?: string } | null;
    /* نفس تركيب buildLocalGroundedPlan: الختامية وإلا الشاملة، مع توحيد الفراغات */
    const comp = ((body?.finalCompetency || facts.competency) ?? "")
      .replace(/\s+/g, " ")
      .trim();
    expect(comp.length).toBeGreaterThan(10);
    expect(comp).not.toContain("بطوالت");
    expect(comp).not.toContain("\n");
    /* الشاملة (المصدر الأغنى) نظيفة تمامًا بعد الإصلاح */
    expect((body?.globalCompetency ?? "")).toContain("مآثر وبطولات شعبية");
    expect((body?.globalCompetency ?? "")).not.toContain("بطوالت");
  });

  it("الوضعية الانطلاقية والتعليمات تُستخرج من المذكرة الفعلية", () => {
    const body = facts.memoBody as
      | { launch?: string; blocks: { instruction: string; source?: string }[] }
      | null;
    expect(body).not.toBeNull();
    if (body!.blocks.length > 0) {
      expect(body!.blocks[0]!.instruction.length).toBeGreaterThan(15);
    }
  });

  it("P6-ter: التعليمة الثانية بلا ترقيم (أسقطه OCR) تُلتقط — تعليمتان على الأقل", () => {
    const body = facts.memoBody as { blocks: { instruction: string }[] } | null;
    expect((body?.blocks ?? []).length).toBeGreaterThanOrEqual(2);
    /* الثانية تبدأ بـ«اعتمادا على مكتسباتك القبلية…» كما في المذكرة */
    expect(body!.blocks[1]!.instruction).toContain("اعتماد");
  });
});
