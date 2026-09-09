import { describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";

/* ============================================================
 * وثيقة طباعة التوزيع السنوي — رسمية A4 لا تطبع واجهة التطبيق
 * ============================================================ */

const mocks = vi.hoisted(() => ({
  getProfile: vi.fn(async () => ({
    id: "u1",
    fullName: "الأستاذ التجريبي",
    settings: { timetable: { slots: [], schoolName: "متوسطة نبراس" } },
  })),
}));

vi.mock("@/lib/data", () => ({
  getRepository: async () => ({ getProfile: mocks.getProfile }),
}));
vi.mock("@/lib/auth/session", () => ({
  requireUser: async () => ({ id: "u1", fullName: "الأستاذ التجريبي" }),
}));

import { GET as schedulePrint } from "./route";

function makeRequest(q = ""): NextRequest {
  return {
    url: `https://app/api/schedule/print${q}`,
    headers: new Headers(),
  } as unknown as NextRequest;
}

describe("طباعة التوزيع السنوي", () => {
  it("يعيد وثيقة HTML رسمية كاملة بالترويسة والجدول والتوقيعين", async () => {
    const res = await schedulePrint(makeRequest("?level=4AM&subject=sub-hist"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/html");
    const html = await res.text();

    /* الترويسة الرسمية */
    expect(html).toContain("الجمهورية الجزائرية الديمقراطية الشعبية");
    expect(html).toContain("التوزيع السنوي لمادة التاريخ");
    expect(html).toContain("السنة الرابعة متوسط");
    expect(html).toContain("متوسطة نبراس");
    expect(html).toContain("الأستاذ التجريبي");
    expect(html).toContain("السنة الدراسية: 2026/2027");

    /* الجدول: كل المقاطع والوضعيات */
    expect(html).toContain("الوثائق التاريخية");
    expect(html).toContain("★ وضعية الإدماج الكلي");
    expect(html).toContain("المجموع السنوي");
    expect(html).toContain("30 سا"); /* 4AM تاريخ: 10+10+10 */

    /* التوقيعان + الطباعة التلقائية */
    expect(html).toContain("توقيع الأستاذ(ة)");
    expect(html).toContain("تأشير المفتش(ة)");
    expect(html).toContain("window.print()");
  });

  it("يعمل لكل المستويات والمواد", async () => {
    const geo = await schedulePrint(makeRequest("?level=1AM&subject=sub-geo"));
    expect(geo.status).toBe(200);
    expect(await geo.text()).toContain("الجغرافيا");

    const civ = await schedulePrint(makeRequest("?level=3AM&subject=sub-civ"));
    expect(civ.status).toBe(200);
    expect(await civ.text()).toContain("التربية المدنية");
  });

  it("يرفض مدخلات غير معروفة", async () => {
    expect((await schedulePrint(makeRequest("?level=XX&subject=sub-hist"))).status).toBe(400);
    expect((await schedulePrint(makeRequest("?level=1AM"))).status).toBe(400);
  });
});
