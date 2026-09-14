import { describe, expect, it } from "vitest";
import { POST as demoPost } from "./route";

/* ============================================================
 * «جرّب الآن» — التوليد العام بلا حساب (المحرك المحلي فقط)
 * ============================================================ */

function makeRequest(body: unknown, ip = "1.2.3.4"): Request {
  return new Request("https://app/api/demo/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("جرّب الآن — التوليد العام", () => {
  it("يولّد مذكرة تاريخ كاملة: وضعية انطلاقية وتعليمات وإدماج جزئي", async () => {
    const res = await demoPost(makeRequest({ subject: "history" }, "10.0.0.1"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.subject).toBe("التاريخ");
    expect(body.level).toContain("الرابعة");
    expect(body.dailyMemo.entrySituation.length).toBeGreaterThan(40);
    expect(body.dailyMemo.instructions.length).toBeGreaterThanOrEqual(3);
    /* وضعية الإدماج الآن من وضعية BEM حقيقية (دورة فعلية) — أفضل من القالب العام */
    expect(body.dailyMemo.integrationSituation).toMatch(/إدماج|BEM|مكتسبات/);
    expect(body.phases.length).toBeGreaterThanOrEqual(4);
    expect(body.pedagogicalScore).toBeGreaterThan(0);
    expect(body.note).toContain("محلية");
  });

  it("يولّد للجغرافيا والمدنية بمذكرات مختلفة", async () => {
    const geo = await (await demoPost(makeRequest({ subject: "geography" }, "10.0.0.2"))).json();
    const civ = await (await demoPost(makeRequest({ subject: "civics" }, "10.0.0.3"))).json();
    expect(geo.subject).toBe("الجغرافيا");
    expect(civ.subject).toBe("التربية المدنية");
    expect(geo.title).not.toBe(civ.title);
  });

  it("يرفض مادة غير معروفة", async () => {
    const res = await demoPost(makeRequest({ subject: "physics" }, "10.0.0.4"));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("اختر مادة");
  });

  it("يحد المعدل بعد 12 محاولة لكل عنوان", async () => {
    const ip = "10.9.9.9";
    let last = 200;
    for (let i = 0; i < 13; i++) {
      const res = await demoPost(makeRequest({ subject: "history" }, ip));
      last = res.status;
    }
    expect(last).toBe(429);
    const body = await (await demoPost(makeRequest({ subject: "history" }, ip))).json();
    expect(body.error).toContain("حد التجربة");
  });
});
