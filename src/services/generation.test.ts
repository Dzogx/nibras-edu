import { describe, expect, it, vi } from "vitest";
import { quickSuggest } from "./generation";
import { quickSuggestionSchema } from "@/schemas/lesson";

/* التوليد السريع يعمل بالمزود التجريبي (بدون مفاتيح) — يتحقق من الناتج عبر Zod */

const mocks = vi.hoisted(() => ({
  logGeneration: vi.fn(),
}));

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({
    logGeneration: mocks.logGeneration,
  }),
}));

describe("خدمة التوليد — التوليد السريع", () => {
  it("تعيد اقتراحًا كاملًا يجتاز المخطط", async () => {
    const suggestion = await quickSuggest("test-user", {
      level: "السنة الرابعة متوسط",
      subject: "التاريخ",
      title: "الثورة التحريرية",
      country: "الجزائر",
      cycle: "التعليم المتوسط",
    });

    const parsed = quickSuggestionSchema.parse(suggestion);
    /* الوضعية رسمية في البرنامج → المقطع يُستنتج تلقائيًا من المخطط (لا يُخترع) */
    expect(parsed.unit.length).toBeGreaterThan(0);
    expect(parsed.durationMin).toBeGreaterThanOrEqual(30);
    expect(parsed.objectives.cognitive.length).toBeGreaterThan(0);
    expect(parsed.competency.target.length).toBeGreaterThan(0);
    expect(parsed.strategy).toBeTruthy();
    expect(mocks.logGeneration).toHaveBeenCalled();
  });
});
