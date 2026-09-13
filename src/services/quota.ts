import { getRepository } from "@/lib/data";

/* ============================================================
 * حصة التوليد الشهرية — قلب النموذج الاقتصادي وحماية حدود الذكاء
 *
 * نظام واحد يخدم هدفين:
 * 1) حماية الحصص المجانية للذكاء الاصطناعي من الاستنزاف
 *    (كل حزمة ≈ 10 نداءات ذكاء — الحصة سقف استهلاك شهري)
 * 2) أساس نموذج Freemium لاحقًا: الخطة الحرة سقفها هذا الرقم،
 *    وخطة Pro المستقبلية ترفعه (بلا أي تغيير معماري — متغير واحد).
 *
 * الوحدة المحسوبة = الحزمة الكاملة (درس جديد)؛ الموارد الفردية
 * على دروس قائمة تبقى سخية عبر حدود الساعة الموجودة.
 * ============================================================ */

/** حصة الحزم الشهرية للخطة الحرة — قابلة للضبط بلا نشر جديد */
export const MONTHLY_PACKAGE_ALLOWANCE = Number(
  process.env.MONTHLY_PACKAGE_ALLOWANCE ?? 60,
);

const AR_MONTHS = [
  "جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان",
  "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

export interface PackageQuota {
  used: number;
  allowance: number;
  remaining: number;
  monthLabel: string;
}

/** حزم الشهر الجاري = الدروس التي أُنشئت فيه */
export async function getPackageQuota(userId: string): Promise<PackageQuota> {
  const repo = await getRepository();
  const lessons = await repo.listLessons(userId).catch(() => [] as Awaited<ReturnType<typeof repo.listLessons>>);
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const used = lessons.filter((l) => {
    if (!l.createdAt) return false;
    const d = new Date(l.createdAt);
    return d.getFullYear() === year && d.getMonth() === month;
  }).length;
  return {
    used,
    allowance: MONTHLY_PACKAGE_ALLOWANCE,
    remaining: Math.max(0, MONTHLY_PACKAGE_ALLOWANCE - used),
    monthLabel: `${AR_MONTHS[month]} ${year}`,
  };
}
