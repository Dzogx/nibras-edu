import { describe, expect, it } from "vitest";
import { POST as memoPost } from "./route";

/* ============================================================
 * «المشغّل الحي» — منتجات المذكرة وBEM العامة
 * ============================================================ */
function makeRequest(body: unknown, ip = "1.2.3.4"): Request {
  return new Request("https://app/api/demo/memo", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(body),
  });
}

describe("المشغل الحي — مذكرة الزائر", () => {
  it("يبني مذكرة مؤرَّضة لوضعية رسمية: كفاءة ومراحل ووضعية انطلاق", async () => {
    const res = await memoPost(
      makeRequest(
        { product: "memo", level: "4AM", subject: "history", situation: "الثورة التحريرية" },
        "10.0.0.11",
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.product).toBe("memo");
    expect(body.memo.meta.unit).toBe("التاريخ الوطني");
    expect(body.memo.competency.target.length).toBeGreaterThan(15);
    expect(body.memo.phases.length).toBeGreaterThanOrEqual(3);
    /* التأريض: وضعية انطلاقية وافية ومصدر من الميدان */
    expect(body.memo.dailyMemo.entrySituation.length).toBeGreaterThan(30);
    expect(body.sourceLabel).toContain("مذكرة");
  });

  it("المذكرة تُؤرَّض بتعليمات المذكرة الأصلية إن وجدت", async () => {
    const res = await memoPost(
      makeRequest(
        { product: "memo", level: "4AM", subject: "civics", situation: "المؤسسات القضائية" },
        "10.0.0.12",
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.memo.meta.unit).toBe("الحياة الجماعية");
    /* تعليمات المذكرة (من الميدان) أو قوالب المحرك — المهم بنيوية سليمة */
    expect(Array.isArray(body.memo.dailyMemo.instructions)).toBe(true);
  });

  it("BEM: وضعية رسمية فعلية للسنة الرابعة مع تغطية السنوات", async () => {
    const res = await memoPost(
      makeRequest(
        { product: "bem", level: "4AM", subject: "history", situation: "الثورة التحريرية" },
        "10.0.0.13",
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.product).toBe("bem");
    expect(body.bem.year).toBeGreaterThanOrEqual(2007);
    expect(body.bem.context.length).toBeGreaterThan(40);
    expect(body.bem.instruction.length).toBeGreaterThan(30);
    expect(body.coverage.count).toBeGreaterThanOrEqual(5);
  });

  it("BEM مرفوض خارج السنة الرابعة، والمذكرة تعمل لكل المستويات", async () => {
    const resBem = await memoPost(
      makeRequest(
        { product: "bem", level: "1AM", subject: "history", situation: "دراسة الآثار" },
        "10.0.0.14",
      ),
    );
    expect(resBem.status).toBe(400);
    const resMemo = await memoPost(
      makeRequest(
        { product: "memo", level: "1AM", subject: "history", situation: "دراسة الآثار" },
        "10.0.0.15",
      ),
    );
    expect(resMemo.status).toBe(200);
  });

  it("يرفض الوضعيات غير الرسمية", async () => {
    const res = await memoPost(
      makeRequest(
        { product: "memo", level: "2AM", subject: "geography", situation: "وضعية وهمية" },
        "10.0.0.16",
      ),
    );
    expect(res.status).toBe(404);
  });
});
