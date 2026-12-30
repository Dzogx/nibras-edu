import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import * as React from "react";
import { ApiClientError } from "@/lib/api-client";
import {
  ExamPreviewPanel,
  isValidPreviewResponse,
  toPreviewErrorMessage,
} from "./preview-panel";

/* W4: فشل GET المعاينة يجب أن يظهر كخطأ مع رسالته وزر إعادة محاولة —
   لا كقائمة فارغة («لا وضعيات»). الفراغ الحقيقي بعد نجاح يبقى فراغًا. */

const EMPTY_TEXT = "لا وضعيات في هذا المقطع";

function renderPanel(props: {
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  isEmpty?: boolean;
  hasCachedData?: boolean;
  children?: React.ReactNode;
}) {
  return renderToStaticMarkup(
    <ExamPreviewPanel
      loading={props.loading ?? false}
      errorMessage={props.errorMessage ?? null}
      onRetry={props.onRetry ?? (() => undefined)}
      isEmpty={props.isEmpty ?? false}
      hasCachedData={props.hasCachedData ?? false}
    >
      {props.children ?? <p>قائمة الوضعيات التجريبية</p>}
    </ExamPreviewPanel>,
  );
}

function collectOnClicks(node: React.ReactNode, acc: Array<() => void> = []): Array<() => void> {
  if (Array.isArray(node)) {
    for (const child of node) collectOnClicks(child, acc);
    return acc;
  }
  if (node && typeof node === "object" && "props" in node) {
    const el = node as React.ReactElement<{ onClick?: unknown; children?: React.ReactNode }>;
    if (typeof el.props?.onClick === "function") acc.push(el.props.onClick as () => void);
    collectOnClicks(el.props?.children, acc);
  }
  return acc;
}

describe("ExamPreviewPanel — حالات المعاينة الأربع", () => {
  it("التحميل: مؤشر تحميل فقط — لا فراغ ولا خطأ", () => {
    const html = renderPanel({ loading: true });
    expect(html).toContain("يُحمّل");
    expect(html).not.toContain(EMPTY_TEXT);
    expect(html).not.toContain("تعذّر تحميل الوضعيات");
    expect(html).not.toContain("إعادة المحاولة");
  });

  it("فشل الطلب: رسالة الخطأ وزر إعادة المحاولة — ولا رسالة فراغ", () => {
    const html = renderPanel({
      errorMessage: "الجلسة منتهية — سجّل الدخول من جديد.",
    });
    expect(html).toContain("تعذّر تحميل الوضعيات");
    expect(html).toContain("الجلسة منتهية — سجّل الدخول من جديد.");
    expect(html).toContain("إعادة المحاولة");
    expect(html).not.toContain(EMPTY_TEXT);
  });

  it("فشل إعادة الجلب مع بيانات مخزنة: تنبيه غير حاجب والقائمة السابقة باقية ظاهرة", () => {
    const html = renderPanel({
      errorMessage: "تعذّر الاتصال بالخادم. تحقق من اتصالك.",
      hasCachedData: true,
    });
    expect(html).toContain("تعذّر تحديث المعاينة");
    expect(html).toContain("تعذّر الاتصال بالخادم. تحقق من اتصالك.");
    expect(html).toContain("إعادة المحاولة");
    expect(html).toContain("قائمة الوضعيات التجريبية");
    expect(html).not.toContain(EMPTY_TEXT);
    expect(html).not.toContain("تعذّر تحميل الوضعيات");
  });

  it("الفشل الأولي دون بيانات: لوحة الخطأ الحاجبة وحدها دون القائمة", () => {
    const html = renderPanel({
      errorMessage: "الجلسة منتهية — سجّل الدخول من جديد.",
      hasCachedData: false,
    });
    expect(html).toContain("تعذّر تحميل الوضعيات");
    expect(html).toContain("الجلسة منتهية — سجّل الدخول من جديد.");
    expect(html).toContain("إعادة المحاولة");
    expect(html).not.toContain("قائمة الوضعيات التجريبية");
    expect(html).not.toContain(EMPTY_TEXT);
  });

  it("ربط إعادة المحاولة: onClick الزر هو الدالة الممرَّرة (refetch)", () => {
    const onRetry = vi.fn();
    const tree = ExamPreviewPanel({
      loading: false,
      errorMessage: "تعذّر الاتصال بالخادم. تحقق من اتصالك.",
      onRetry,
      isEmpty: false,
      hasCachedData: false,
      children: null,
    });
    const clicks = collectOnClicks(tree);
    expect(clicks).toContain(onRetry);
    clicks.forEach((fn) => fn());
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("نجاح حقيقي فارغ: رسالة الفراغ الأصلية — ولا زر إعادة محاولة", () => {
    const html = renderPanel({ isEmpty: true });
    expect(html).toContain(EMPTY_TEXT);
    expect(html).toContain("تحقق من اختيار المستوى والمادة");
    expect(html).not.toContain("تعذّر تحميل الوضعيات");
    expect(html).not.toContain("إعادة المحاولة");
    expect(html).not.toContain("قائمة الوضعيات التجريبية");
  });

  it("نجاح ببيانات: تُعرض القائمة (children) دون رسالتي الخطأ والفراغ", () => {
    const html = renderPanel({ isEmpty: false });
    expect(html).toContain("قائمة الوضعيات التجريبية");
    expect(html).not.toContain(EMPTY_TEXT);
    expect(html).not.toContain("تعذّر تحميل الوضعيات");
  });
});

describe("toPreviewErrorMessage — رسالة خطأ آمنة للعرض", () => {
  it("يحفظ رسالة ApiClientError (HTTP/شبكة/غير صالحة)", () => {
    expect(
      toPreviewErrorMessage(new ApiClientError("الجلسة منتهية — سجّل الدخول من جديد.", "UNAUTHORIZED", 401)),
    ).toBe("الجلسة منتهية — سجّل الدخول من جديد.");
    expect(
      toPreviewErrorMessage(new ApiClientError("تعذّر الاتصال بالخادم. تحقق من اتصالك.", "NETWORK", 0)),
    ).toBe("تعذّر الاتصال بالخادم. تحقق من اتصالك.");
  });

  it("لا يسرّب رسائل أخطاء خام غير ApiClientError", () => {
    const out = toPreviewErrorMessage(new Error("boom: internal stack detail"));
    expect(out).not.toContain("boom");
    expect(out.length).toBeGreaterThan(0);
    expect(toPreviewErrorMessage(null)).toBe(out);
    expect(toPreviewErrorMessage(undefined)).toBe(out);
    expect(toPreviewErrorMessage("string failure")).toBe(out);
  });
});

describe("isValidPreviewResponse — بنية استجابة GET", () => {
  it("يقبل الاستجابة الصالحة الكاملة والحدّية", () => {
    expect(isValidPreviewResponse({ bySemester: {}, officialBySemester: {} })).toBe(true);
    expect(
      isValidPreviewResponse({
        bySemester: { "1": [], "2": [] },
        officialBySemester: { "1": [{ title: "x" }] },
        catalogBySemester: { "1": [] },
        segmentNames: ["الأول", "الثاني", "الثالث"],
        unassigned: [],
        total: 0,
      }),
    ).toBe(true);
  });

  it("يرفض الغياب/اللاشكل/الحقول الأساسية الناقصة", () => {
    expect(isValidPreviewResponse(null)).toBe(false);
    expect(isValidPreviewResponse(undefined)).toBe(false);
    expect(isValidPreviewResponse([])).toBe(false);
    expect(isValidPreviewResponse("ok")).toBe(false);
    expect(isValidPreviewResponse({})).toBe(false);
    expect(isValidPreviewResponse({ bySemester: {} })).toBe(false);
    expect(isValidPreviewResponse({ officialBySemester: {} })).toBe(false);
  });

  it("يرفض القواميس الفاسدة: مصفوفات بدل سجلات، قيم غير مصفوفات، حقول اختيارية فاسدة", () => {
    expect(isValidPreviewResponse({ bySemester: [], officialBySemester: {} })).toBe(false);
    expect(isValidPreviewResponse({ bySemester: { "1": "nope" }, officialBySemester: {} })).toBe(false);
    expect(
      isValidPreviewResponse({ bySemester: {}, officialBySemester: {}, catalogBySemester: 42 }),
    ).toBe(false);
    expect(
      isValidPreviewResponse({ bySemester: {}, officialBySemester: {}, segmentNames: "الأول" }),
    ).toBe(false);
    expect(
      isValidPreviewResponse({ bySemester: {}, officialBySemester: {}, unassigned: "x" }),
    ).toBe(false);
  });
});
