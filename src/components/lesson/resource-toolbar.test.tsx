import { describe, expect, it } from "vitest";
import { ApiClientError } from "@/lib/api-client";
import { approvalFailureDescription } from "./resource-toolbar";

/* W5: فشل اعتماد الشريط يجب أن يحمل سبب رفض الخادم (409) كما هو في وصف
   التنبيه — لا ابتلاعًا برسالة عامة صامتة. الأخطاء الخام لا تتسرّب أبدًا. */

const GENERIC = "أعد المحاولة.";

describe("approvalFailureDescription — سبب رفض الاعتماد في تنبيه الشريط", () => {
  it("NEEDS_REVIEW_ACK: رسالة الخادم كما هي (العدد + أول قضية)", () => {
    const message = "لا يُعتمد التقويم قبل إقرارك بكل قضية (2 بلا إقرار). أولها: مجموع التاريخ 12ن ≠ 13ن الرسمية";
    const err = new ApiClientError(message, "NEEDS_REVIEW_ACK", 409, {
      issues: ["مجموع التاريخ 12ن ≠ 13ن الرسمية"],
      missing: ["مجموع التاريخ 12ن ≠ 13ن الرسمية"],
    });
    expect(approvalFailureDescription(err)).toBe(message);
  });

  it("NEEDS_GROUNDING: رسالة الخادم كما هي", () => {
    const message = "لا يُعتمد التقويم وفيه سند أو تاريخ بلا أصل. راجعه: سند وثيقة بلا مصدر موثق";
    const err = new ApiClientError(message, "NEEDS_GROUNDING", 409);
    expect(approvalFailureDescription(err)).toBe(message);
  });

  it("خطأ غير ApiClientError: النص العام الآمن دون أي تسريب", () => {
    const out = approvalFailureDescription(new Error("boom: internal stack detail"));
    expect(out).toBe(GENERIC);
    expect(out).not.toContain("boom");
  });

  it("ApiClientError برسالة فارغة/بيضاء: النص العام الآمن", () => {
    expect(approvalFailureDescription(new ApiClientError("", "HTTP_ERROR", 500))).toBe(GENERIC);
    expect(approvalFailureDescription(new ApiClientError("   ", "HTTP_ERROR", 500))).toBe(GENERIC);
  });

  it("غياب الخطأ أصلًا: النص العام الآمن", () => {
    expect(approvalFailureDescription(null)).toBe(GENERIC);
    expect(approvalFailureDescription(undefined)).toBe(GENERIC);
    expect(approvalFailureDescription("string failure")).toBe(GENERIC);
  });
});
