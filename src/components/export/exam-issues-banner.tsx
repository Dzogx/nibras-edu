import * as React from "react";
import { ShieldAlert } from "lucide-react";

/**
 * W6: شريط قضايا التحقق في محرر ورقة الاختبار — يعرض كل عناصر
 * `documentStatus.issues` المتاحة (بحدّها الأقصى من دورة الحياة) بترتيبها،
 * مع عدّاد صريح للبقية عند وجودها. `moreIssues` عدّادٌ فقط لا قائمة.
 * كان المحرر يعرض `issues[0]` وحده ويتجاهل البقية والعدّاد بصمت.
 */
export function ExamIssuesBanner({
  issues,
  moreIssues,
}: {
  issues: string[];
  moreIssues: number;
}) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>
        <span>
          <b>هذه مسودة تحتاج مراجعتك.</b> تحرير الشكل أو تصدير Word لا يزيل حالة المراجعة ولا يعتمد
          الاختبار.
        </span>
        {issues.length > 0 ? (
          <ul className="mt-1 list-inside list-disc space-y-0.5">
            {issues.map((issue, i) => (
              <li key={i}>{issue}</li>
            ))}
            {moreIssues > 0 ? <li className="text-amber-800">+ {moreIssues} إشكالات أخرى</li> : null}
          </ul>
        ) : (
          <span className="mt-1 block">راجع محتوى الأسئلة والسندات.</span>
        )}
      </div>
    </div>
  );
}
