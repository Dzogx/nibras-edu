import { redirect } from "next/navigation";

/**
 * استراتيجيات النشط — دُمجت في مختبر الاستراتيجيات
 * (المختبر يشمل المرجع الكامل + الترشيح حسب الوضعية + العدة القابلة للطباعة)
 * نحوّل الزيارات القديمة والروابط المحفوظة تلقائيًا.
 */
export default function StrategiesRedirectPage() {
  redirect("/strategies-lab");
}
