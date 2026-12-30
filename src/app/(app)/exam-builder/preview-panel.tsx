import * as React from "react";
import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api-client";

/**
 * W4: حالات عرض معاينة وضعيات الاختبار — تحميل / فشل / فراغ حقيقي / قائمة.
 * كان فشل طلب GET ينهار إلى «لا وضعيات» لأن حالة خطأ الاستعلام لم تُقرأ
 * أصلًا في الصفحة. هذا المكوّن العرضي يفصل الحالات الأربع صراحة،
 * بحيث لا يظهر الفراغ إلا بعد طلب ناجح فعلًا بقائمة فارغة.
 */

export interface ExamPreviewPanelProps {
  loading: boolean;
  /** رسالة خطأ آمنة للعرض (من `toPreviewErrorMessage`) أو null عند غياب الخطأ */
  errorMessage: string | null;
  /** بيانات صالحة مخزنة في الكاش: فشل إعادة الجلب تنبيه غير حاجب فوق القائمة السابقة، لا لوحة خطأ تخفيها */
  hasCachedData: boolean;
  onRetry: () => void;
  /** نجاح فعلي مع قائمة فارغة — لا يُستعمل عند وجود خطأ */
  isEmpty: boolean;
  children: React.ReactNode;
}

const PREVIEW_ERROR_FALLBACK = "حدث خطأ غير متوقع أثناء تحميل المعاينة. حاول مرة أخرى.";

/**
 * رسالة عرض آمنة: رسائل `ApiClientError` (من الخادم عبر عميل API، أو
 * الشبكة، أو الاستجابة غير الصالحة) مصممة للمستخدم فتُحفظ كما هي؛
 * أي خطأ آخر يُستبدل برسالة عامة حتى لا تتسرّب تفاصيل تقنية خام.
 */
export function toPreviewErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError && error.message.trim()) {
    return error.message;
  }
  return PREVIEW_ERROR_FALLBACK;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isArrayRecord(value: unknown): value is Record<string, unknown[]> {
  return isRecord(value) && Object.values(value).every((entry) => Array.isArray(entry));
}

/**
 * تحقق بنيوي من استجابة GET المعاينة داخل نطاق استعلام الصفحة (لا في
 * عميل API العام): يجب أن تكون كائنًا يحمل على الأقل `bySemester` و
 * `officialBySemester` كسجلّات قوائم؛ الحقول الاختيارية (`catalogBySemester`
 * / `segmentNames` / `unassigned`) إن حضرت وجب أن تكون سليمة البنية.
 * ما دون ذلك استجابة غير صالحة تُعامَل كخطأ — لا كنجاح فارغ.
 */
export function isValidPreviewResponse(body: unknown): boolean {
  if (!isRecord(body)) return false;
  if (!isArrayRecord(body.bySemester) || !isArrayRecord(body.officialBySemester)) return false;
  if (body.catalogBySemester !== undefined && !isArrayRecord(body.catalogBySemester)) return false;
  if (body.segmentNames !== undefined && !Array.isArray(body.segmentNames)) return false;
  if (body.unassigned !== undefined && !Array.isArray(body.unassigned)) return false;
  return true;
}

export function ExamPreviewPanel({
  loading,
  errorMessage,
  hasCachedData,
  onRetry,
  isEmpty,
  children,
}: ExamPreviewPanelProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-sand-200 bg-sand-50 p-4 text-sm text-ink-500">يُحمّل…</div>
    );
  }
  if (errorMessage) {
    /* فشل إعادة جلب مع بيانات صالحة مخزنة: تنبيه غير حاجب فوق القائمة
       السابقة — تبقى ظاهرة مع زر إعادة المحاولة، ولا فراغ كاذب */
    if (hasCachedData) {
      return (
        <>
          <div role="alert" className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-bold">تعذّر تحديث المعاينة</p>
            <p className="mt-1 text-xs">{errorMessage} — تُعرض البيانات السابقة كما هي حتى ينجح التحديث.</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetry}>
              إعادة المحاولة
            </Button>
          </div>
          {children}
        </>
      );
    }
    /* فشل التحميل الأولي دون أي بيانات: لوحة الخطأ الحاجبة */
    return (
      <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
        <p className="font-bold">تعذّر تحميل الوضعيات</p>
        <p className="mt-1 text-xs">{errorMessage}</p>
        <Button type="button" variant="outline" size="sm" className="mt-3" onClick={onRetry}>
          إعادة المحاولة
        </Button>
      </div>
    );
  }
  if (isEmpty) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <p className="font-bold">لا وضعيات في هذا المقطع</p>
        <p className="mt-1 text-xs">تحقق من اختيار المستوى والمادة — أو تواصل إن كان المقطع غير ظاهر.</p>
      </div>
    );
  }
  return <>{children}</>;
}
