import { describe, expect, it } from "vitest";
import { POST as kitPost } from "./route";

/* ============================================================
 * «المشغل الحي» — عدة الزائر العام من المحرك المؤرَّض
 * ============================================================ */
function makeRequest(body: unknown, ip = "1.2.3.4"): Request {
  return new Request("https://app/api/demo/kit", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("المشغل الحي — /api/demo/kit", () => {
  it("يبني عدة كاملة مؤرَّضة لوضعية رسمية (الثورة التحريرية × جيكسو)", async () => {
    const res = await kitPost(
      makeRequest(
        { level: "4AM", subject: "history", situation: "الثورة التحريرية", strategy: "jigsaw" },
        "10.0.0.1",
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.segment).toBe("التاريخ الوطني");
    expect(body.kit.strategyName).toContain("جيكسو");
    /* التأريض: مصدر من المذكرات حاضر */
    expect(body.kit.sourceLabel).toContain("مذكرة");
    /* بطاقات وورقة عمل وسلم — العناصر الثلاثة */
    expect(body.kit.studentCards.length).toBeGreaterThanOrEqual(2);
    const items = (body.kit.worksheet.sections as { items: unknown[] }[]).flatMap((s) => s.items);
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(body.kit.worksheet.answerKey.length).toBeGreaterThanOrEqual(2);
    /* التاريخ الموثوق يظهر (1954) */
    expect(JSON.stringify(body.kit)).toContain("1954");
  });

  it("يرفض وضعية ليست في البرنامج الرسمي", async () => {
    const res = await kitPost(
      makeRequest(
        { level: "4AM", subject: "history", situation: "وضعية مختلقة لا وجود لها", strategy: "jigsaw" },
        "10.0.0.2",
      ),
    );
    expect(res.status).toBe(404);
  });

  it("يرفض استراتيجية غير معروفة", async () => {
    const res = await kitPost(
      makeRequest(
        { level: "1AM", subject: "civics", situation: "تقبل الآخر", strategy: "hack_strategy" },
        "10.0.0.3",
      ),
    );
    expect(res.status).toBe(404);
  });

  it("يحدد المعدل: 30 محاولة في الساعة لكل IP", async () => {
    const ip = "10.9.9.9";
    let lastStatus = 200;
    for (let i = 0; i < 31; i += 1) {
      const res = await kitPost(
        makeRequest(
          { level: "4AM", subject: "history", situation: "الثورة التحريرية", strategy: "role_play" },
          ip,
        ),
      );
      lastStatus = res.status;
      if (i === 0) expect(res.status).toBe(200);
    }
    expect(lastStatus).toBe(429);
  });
});
