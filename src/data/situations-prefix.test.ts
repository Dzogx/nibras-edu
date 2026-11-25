import { SITUATIONS } from "./situations";
import { segmentOrderForLesson } from "@/lib/exam-segments";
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

/* انحدار 2026-11-25: ورقة «مقاطع متعددة» ظهرت كلها من المقطع الأول.
   السبب: اختيار المقطع بالفهرس على كل مادة على حدة. الآن بالاسم الرسمي. */
describe("مقاطع الاختبار المشترك — لكل مادة مقطع لكل فصل", () => {
  it("التاريخ والجغرافيا 4م: ثلاثة مقاطع بأرقام 0/1/2، والاسم يُحلّ إلى رقمه", () => {
    const pairs: [string, string][] = [
      ["sub-hist", "التاريخ"],
      ["sub-geo", "الجغرافيا"],
    ];
    for (const [sid, subj] of pairs) {
      const segments = Object.keys((SITUATIONS as unknown as Record<string, Record<string, Record<string, unknown>>>)["4AM"]?.[sid] ?? {});
      expect(segments.length, subj).toBe(3);
      const orders = segments.map((name) => segmentOrderForLesson(name, subj, "السنة الرابعة متوسط"));
      expect(orders.sort(), subj).toEqual([0, 1, 2]);
    }
  });
});
