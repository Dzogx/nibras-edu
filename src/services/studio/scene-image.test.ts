import { describe, it, expect } from "vitest";
import { buildPollinationsUrl } from "./scene-image";

/* ============================================================
 * اختبارات بناء روابط الصور — حتمية وآمنة
 * ============================================================ */

describe("buildPollinationsUrl", () => {
  it("يبني الرابط بالبرومبت والقياسات", () => {
    const url = buildPollinationsUrl("cinematic desert scene", { width: 1280, height: 720 });
    expect(url).toContain("https://image.pollinations.ai/prompt/cinematic%20desert%20scene");
    expect(url).toContain("width=1280");
    expect(url).toContain("height=720");
    expect(url).toContain("model=flux");
    expect(url).toContain("nologo=true");
  });

  it("يرمّز البرومبت بأمان (رموز تكسر الاستعلام)", () => {
    const url = buildPollinationsUrl("Tassili n'Ajjer: rock art & camels? #!", {});
    /* جزء البرومبت من المسار — يجب أن تكون الرموز الخطرة مرمّزة */
    const promptPart = url.split("/prompt/")[1]!.split("?")[0]!;
    expect(promptPart).toContain("%26"); // &
    expect(promptPart).toContain("%3F"); // ?
    expect(promptPart).toContain("%23"); // #
    expect(decodeURIComponent(promptPart)).toContain("Tassili n'Ajjer");
  });

  it("يحدّ القياسات (لا تمرير قيم شاذة)", () => {
    expect(buildPollinationsUrl("x", { width: 99999, height: 10 })).toContain("width=1536");
    expect(buildPollinationsUrl("x", { width: 99999, height: 10 })).toContain("height=256");
  });

  it("البذرة تجعل الرابط قابلًا لإعادة الإنتاج", () => {
    const a = buildPollinationsUrl("x", { seed: 42 });
    const b = buildPollinationsUrl("x", { seed: 42 });
    const c = buildPollinationsUrl("x", { seed: 43 });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toContain("seed=42");
  });

  it("برومبت فارغ يرفض بأخطاء واضحة", () => {
    expect(() => buildPollinationsUrl("   ")).toThrow();
    expect(() => buildPollinationsUrl("")).toThrow();
  });

  it("يقص البرومبت الطويل (حد الخدمة)", () => {
    const url = buildPollinationsUrl("a".repeat(2000), {});
    expect(url.length).toBeLessThan(2200);
  });
});
