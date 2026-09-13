import type { DataRepository } from "@/lib/data/types";
import { resourceTypeLabels } from "@/schemas/common";

export interface SmartSuggestion {
  id: string;
  message: string;
  actionLabel: string;
  lessonId?: string;
  createType?: "active_card" | "mind_map" | "activities" | "assessment" | "rubric";
}

/**
 * اقتراحات ذكية حقيقية مبنية على بيانات المعلم:
 * دروس بلا موارد معينة، دروس قديمة لم تُحدَّث...
 */
export async function buildSmartSuggestions(
  repo: DataRepository,
  userId: string,
  /** المستويات المسندة للأستاذ — إن وُجدت رُشِّحت الاقتراحات بها (من دخول المؤسسة) */
  assignedLevels?: string[],
): Promise<SmartSuggestion[]> {
  let lessons = await repo.listLessons(userId);
  /* رشّح دروس مستوياته المسندة فقط — لا يقترح عليه ما لا يدرّس */
  if (assignedLevels && assignedLevels.length > 0) {
    const levelOf = (name?: string | null) =>
      name?.includes("الأولى") ? "1AM" : name?.includes("الثانية") ? "2AM" : name?.includes("الثالثة") ? "3AM" : name?.includes("الرابعة") ? "4AM" : "";
    const inScope = lessons.filter((l) => assignedLevels.includes(levelOf(l.meta?.level)));
    if (inScope.length > 0) lessons = inScope;
  }
  const resources = await repo.listResources(userId);
  const byLesson = new Map<string, Set<string>>();
  for (const r of resources) {
    if (!r.lessonId) continue;
    const set = byLesson.get(r.lessonId) ?? new Set<string>();
    set.add(r.type);
    byLesson.set(r.lessonId, set);
  }

  const suggestions: SmartSuggestion[] = [];

  if (lessons.length === 0) {
    return [
      {
        id: "start",
        message: "ابدأ بإنشاء أول حزمة تعليمية — درس واحد يكفي لتوليد كل الموارد.",
        actionLabel: "إنشاء مذكرة درس",
        createType: "active_card",
      },
    ];
  }

  // دروس ناقصة الموارد
  const wanted: { type: "active_card" | "mind_map" | "activities" | "assessment"; label: string }[] = [
    { type: "activities", label: "نشاط" },
    { type: "assessment", label: "تقويم" },
    { type: "mind_map", label: "خريطة ذهنية" },
    { type: "active_card", label: "بطاقة تعلم نشط" },
  ];
  for (const lesson of lessons.slice(0, 30)) {
    const existing = byLesson.get(lesson.id) ?? new Set<string>();
    for (const w of wanted) {
      if (!existing.has(w.type)) {
        suggestions.push({
          id: `${lesson.id}:${w.type}`,
          message: `لديك درس «${lesson.title}» لم يُنشأ له ${w.label} بعد.`,
          actionLabel: `إنشاء ${resourceTypeLabels[w.type]}`,
          lessonId: lesson.id,
          createType: w.type,
        });
        if (suggestions.length >= 4) return suggestions;
        break;
      }
    }
    if (suggestions.length >= 4) break;
  }

  // دروس قديمة
  const monthAgo = Date.now() - 30 * 24 * 3600 * 1000;
  const stale = lessons.find(
    (l) => new Date(l.updatedAt).getTime() < monthAgo && l.status === "complete",
  );
  if (stale && suggestions.length < 4) {
    suggestions.push({
      id: `stale:${stale.id}`,
      message: `لم تُحدِّث درس «${stale.title}» منذ أكثر من شهر — راجعه قبل الحصة.`,
      actionLabel: "فتح الدرس",
      lessonId: stale.id,
    });
  }

  return suggestions;
}
