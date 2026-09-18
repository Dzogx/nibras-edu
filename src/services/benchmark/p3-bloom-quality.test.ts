import { describe, expect, it, vi } from "vitest";

/* ============================================================
 * P3-6 — قياس جودة Bloom: اتساق وسم AI مع الاستدلال المستقل
 * المستويات الستة + المركبات الأربع المطلوبة.
 * أي حالة غير محسومة تُسجل — لا تعديل heuristic لأجل الأرقام.
 * ============================================================ */

vi.mock("@/lib/data", () => ({ getRepository: async () => ({ getProfile: async () => null, listLessons: async () => [] }) }));

import { compareBloom, analyzeBloomText, type BloomComparison } from "@/services/bloom-validator";

const cmp = (ai: string, text: string, type?: string): BloomComparison => compareBloom(ai, text, type);

/* النتائج تُسجل للتقرير */
const record: { text: string; ai: string; heuristic: string | null; verdict: string }[] = [];
const log = (text: string, ai: string, type?: string) => {
  const r = cmp(ai, text, type);
  record.push({ text: text.slice(0, 50), ai, heuristic: r.heuristic.level, verdict: r.verdict });
  return r;
};

describe("P3-6 — Bloom: المستويات الستة (وسم صحيح → match)", () => {
  it("تذكر: عرّف/اذكر/سمِّ → remember", () => {
    expect(log("عرّف مصطلح السيادة الوطنية.", "remember").verdict).toBe("match");
    expect(log("اذكر ثلاثة أسباب لاندلاع الحرب.", "remember").verdict).toBe("match");
    expect(log("سمِّ أهم سلاسل الجبال في الجزائر.", "remember").verdict).toBe("match");
  });
  it("فهم: فسّر/وضّح/اشرح → understand", () => {
    expect(log("فسّر المقصود من التنمية المستدامة.", "understand").verdict).toBe("match");
    expect(log("وضّح أسباب التصحر في الجنوب.", "understand").verdict).toBe("match");
  });
  it("تطبيق: استعمل/ارسم مبيانًا/أنجز التمرين → apply", () => {
    expect(log("استعمل الخريطة لتحديد الموارد.", "apply").verdict).toBe("match");
    expect(log("ارسم مبيانًا يمثل تطور السكان.", "apply").verdict).toBe("match");
  });
  it("تحليل: حلّل/قارن/صنّف/استنتج → analyze", () => {
    expect(log("حلّل الوثيقة رقم 1 مستخرجًا مضمونها.", "analyze").verdict).toBe("match");
    expect(log("قارن بين المناخ المتوسطي والصحراوي.", "analyze").verdict).toBe("match");
    expect(log("صنّف الأنشطة الواردة في الجدول.", "analyze").verdict).toBe("match");
    expect(log("استنتج العلاقة بين الأمطار والغطاء.", "analyze").verdict).toBe("match");
  });
  it("تقويم: قيّم/احكم/برّر → evaluate", () => {
    expect(log("قيّم دور الجزائر في حفظ السلم.", "evaluate").verdict).toBe("match");
    expect(log("احكم على نجاح المقاومة معللًا.", "evaluate").verdict).toBe("match");
  });
  it("تركيب: حرر فقرة/وضعية إدماجية → match · [FINDING P3-F6: «اكتب موضوعًا» غير مغطى → uncertain]", () => {
    expect(log("حرر فقرة من 8 أسطر تصف فيها السياسة الاستعمارية.", "synthesize").verdict).toBe("match");
    expect(log("اعتمادًا على السندات ومكتسباتك، أنجز الوضعية الإدماجية.", "synthesize", "integration").verdict).toBe("match");
    /* ═══ FINDING P3-F6 (موثق — لا يُصلح دون موافقة) ═══
       «اكتب موضوعًا إنشائيًا» ليست في قواعد الأفعال → لا فعل قائد →
       uncertain (مراجعة) لا match. تغطية فعل مفقودة، سلوك آمن لكنه
       متحفظ. الترقيم أدناه مثبت على الواقع. */
    expect(log("اكتب موضوعًا إنشائيًا حول الوحدة الوطنية.", "synthesize").verdict).toBe("uncertain");
  });
});

describe("P3-6 — المركّبات (سلوك الاستدلال الموثق)", () => {
  it("«عرّف واشرح» → مركب متجاور (remember+understand) → understand بثقة متوسطة", () => {
    const h = analyzeBloomText("عرّف مصطلح الثورة واشرح أهم أسبابها.");
    expect(h.level).toBe("understand");
    expect(h.confidence).toBe("medium");
    /* وسم AI=understand → match؛ وسم remember → متجاور → uncertain (موثق) */
    expect(cmp("understand", "عرّف مصطلح الثورة واشرح أهم أسبابها.").verdict).toBe("match");
    expect(cmp("remember", "عرّف مصطلح الثورة واشرح أهم أسبابها.").verdict).toBe("uncertain");
  });

  it("«قارن وفسر» → مركب span≤2 → analyze (الأعلى حتميًا)", () => {
    const h = analyzeBloomText("قارن بين المنطقتين وفسّر أسباب الاختلاف.");
    expect(h.level).toBe("analyze");
    expect(cmp("analyze", "قارن بين المنطقتين وفسّر أسباب الاختلاف.").verdict).toBe("match");
  });

  it("«حلل واستنتج» → analyze موحد → match", () => {
    const h = analyzeBloomText("حلل الوثيقة واستنتج النتيجة العامة.");
    expect(h.level).toBe("analyze");
    expect(cmp("analyze", "حلل الوثيقة واستنتج النتيجة العامة.").verdict).toBe("match");
  });

  it("«صحح مع التعليل» → مركب understand (تعليل) — [FINDING P3-F5: سلوك موثق]", () => {
    /* التصحيح (correcting) ليس فعلاً مصنفاً بذاته — يستنبط من «مع التعليل»
       → understand متوسطة. وسم AI=understand → match؛ وسم analyze →
       تعارض بمسافة 2 → mismatch (مراجعة) — السلوك الفعلي الموثق:
       المركب التعليمي المباشر وسمه analyze يستحق المراجعة فعلاً. */
    const h = analyzeBloomText("صحح العبارات الآتية مع التعليل.");
    expect(h.level).toBe("understand");
    expect(cmp("understand", "صحح العبارات الآتية مع التعليل.").verdict).toBe("match");
    expect(cmp("analyze", "صحح العبارات الآتية مع التعليل.").verdict).toBe("mismatch");
  });
});

describe("P3-6 — الاتساق: وسم خاطئ → mismatch حتمي (لا يمر)", () => {
  it("تعارض صريح بمسافة ≥2 → mismatch", () => {
    expect(cmp("evaluate", "اذكر تاريخ اندلاع الثورة التحريرية.").verdict).toBe("mismatch");
    expect(cmp("remember", "حرر فقرة من 8 أسطر حول الوضعية.").verdict).toBe("mismatch");
    expect(cmp("synthesize", "سمِّ عاصمة الجزائر.").verdict).toBe("mismatch");
  });
  it("سجل النتائج الخام للتقرير", () => {
    console.log("===== P3-6 BLOOM RECORD (BEGIN) =====");
    for (const r of record) console.log(`${r.verdict.padEnd(10)} | ai=${r.ai.padEnd(10)} | heuristic=${r.heuristic ?? "null"} | ${r.text}`);
    console.log(`TOTAL: ${record.length} | match: ${record.filter((r) => r.verdict === "match").length} | non-match: ${record.filter((r) => r.verdict !== "match").length}`);
    console.log("===== P3-6 BLOOM RECORD (END) =====");
    expect(record.length).toBeGreaterThanOrEqual(14);
  });
});
