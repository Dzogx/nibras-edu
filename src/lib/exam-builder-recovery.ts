/**
 * إنقاذ التوليد عند انقطاع الاتصال:
 * مسار التوليد يُكمَل على الخادم ويلمّ النتيجة حتى لو ماتت جلسة المتصفّح —
 * وهذه الدوال تحدّد المورد الجديد من صورة «قبل التوليد» أو من الطابع الزمني.
 */

export interface RecoverableResource {
  id: string;
  createdAt?: string;
}

/**
 * يختار أول مورد مولَّد بعد بدء التوليد:
 * - حين توجد صورة القائمة قبل التوليد (knownIds): أي معرّف غير مألوف = مورد جديد.
 * - حين لا توجد صورة (knownIds = null): لا نقارن المعرّفات (كلها «جديدة» زائفًا)،
 *   ونعتمد الطابع الزمني وحده بهامش 15 ثانية لتفاوت الساعات.
 */
export function findFreshResource<T extends RecoverableResource>(
  resources: T[],
  knownIds: string[] | null,
  startedAtMs: number,
): T | null {
  const usable = resources.filter((r) => Boolean(r?.id));
  if (knownIds === null) {
    for (const r of usable) {
      const created = r.createdAt ? Date.parse(r.createdAt) : NaN;
      if (Number.isFinite(created) && created >= startedAtMs - 15000) return r;
    }
    return null;
  }
  for (const r of usable) {
    if (!knownIds.includes(r.id)) return r;
  }
  return null;
}
