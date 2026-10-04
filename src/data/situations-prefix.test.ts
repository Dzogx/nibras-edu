import { describe, expect, it } from "vitest";
import { getSituations, SITUATIONS } from "./situations";

/* بلاغ الأستاذ 2026-10-04: عناوين الوضعيات لا تظهر في /generate —
 * السبب: عناوين مقاطع القاعدة بصيغة «المقطع الأول: …» بترتيب عربي لا رقمي */

describe("getSituations: بادئات المقاطع", () => {
  it("«المقطع الأول: المجال الجغرافي» يعيد وضعيات المقطع الأربع", () => {
    const s = getSituations("1AM", "sub-geo", "المقطع الأول: المجال الجغرافي");
    expect(s.length).toBe(4);
    expect(s[0]!.title).toBe("المعالم والإحداثيات الجغرافية");
  });
  it("الاسم المجرد يبقى كما هو (توافق خلفي)", () => {
    expect(getSituations("1AM", "sub-geo", "المجال الجغرافي").length).toBe(4);
  });
  it("رقم مقطع صرف (3) = المقطع الثالث بترتيب القائمة", () => {
    const keys = Object.keys(SITUATIONS["1AM"]!["sub-civ"]!);
    const byNum = getSituations("1AM", "sub-civ", "3");
    expect(byNum).toEqual(SITUATIONS["1AM"]!["sub-civ"]![keys[2]!]);
  });
  it("عنوان ليس مقطعًا لا يعيد شيئًا (لا تخمين)", () => {
    expect(getSituations("1AM", "sub-geo", "عنوان ليس من المخطط").length).toBe(0);
  });
});
