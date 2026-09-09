import { handleRoute, ok, fail } from "@/lib/api-helpers";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { normalizeArabic, searchMatches as matches, type SearchResults } from "@/lib/search";

export const dynamic = "force-dynamic";

/* ============================================================
 * البحث الشامل — «اعثر على أي شيء»
 * يبحث عبر: الدروس، الموارد، التلاميذ (دفاتر التنقيط)، بنك السندات.
 * يعيد استخدام دوال المستودع القائمة — بلا استعلامات جديدة.
 * ============================================================ */

const LIMIT = 8;

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);

    const raw = new URL(request.url).searchParams.get("q") ?? "";
    const query = raw.trim();
    if (query.length > 100) {
      return fail("استعلام طويل جدًا.", "BAD_REQUEST", 400);
    }
    if (query.length < 2) {
      return ok<SearchResults>({
        query,
        lessons: [],
        resources: [],
        students: [],
        bankTexts: [],
        total: 0,
      });
    }
    const needle = normalizeArabic(query);

    const repo = await getRepository();
    const [lessons, resources, gradebooks, bankTexts] = await Promise.all([
      repo.listLessons(user.id).catch(() => []),
      repo.listResources(user.id).catch(() => []),
      repo.listGradebooks(user.id).catch(() => []),
      repo.listBankTexts(user.id).catch(() => []),
    ]);

    /* الدروس: العنوان، المقطع، المادة، المستوى، الوسوم */
    const matchedLessons = lessons
      .filter(
        (l) =>
          matches(l.title, needle) ||
          matches(l.meta?.unit ?? "", needle) ||
          matches(l.meta?.subject ?? "", needle) ||
          matches(l.meta?.level ?? "", needle) ||
          (l.tags ?? []).some((t) => matches(t, needle)),
      )
      .slice(0, LIMIT)
      .map((l) => ({
        id: l.id,
        title: l.title,
        unit: l.meta?.unit ?? "",
        subject: l.meta?.subject ?? "",
        level: l.meta?.level ?? "",
      }));

    /* الموارد: العنوان ودرسه */
    const matchedResources = resources
      .filter(
        (r) =>
          matches(r.title, needle) ||
          matches(r.lessonTitle ?? "", needle) ||
          (r.tags ?? []).some((t) => matches(t, needle)),
      )
      .slice(0, LIMIT)
      .map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        lessonId: r.lessonId,
        lessonTitle: r.lessonTitle,
      }));

    /* التلاميذ: داخل دفاتر التنقيط */
    const matchedStudents: SearchResults["students"] = [];
    for (const g of gradebooks) {
      if (matchedStudents.length >= LIMIT) break;
      const students = (g.content as { students?: { id: string; name: string }[] } | null)
        ?.students;
      if (!Array.isArray(students)) continue;
      for (const s of students) {
        if (matchedStudents.length >= LIMIT) break;
        if (s?.name && matches(s.name, needle)) {
          matchedStudents.push({
            gradebookId: g.id,
            className: g.className,
            studentId: s.id,
            name: s.name,
          });
        }
      }
    }

    /* بنك السندات: العنوان والمادة والمستوى */
    const matchedBankTexts = bankTexts
      .filter(
        (t) =>
          matches(t.title, needle) ||
          matches(t.subject, needle) ||
          matches(t.level, needle) ||
          matches(t.text.slice(0, 400), needle),
      )
      .slice(0, LIMIT)
      .map((t) => ({ id: t.id, title: t.title, subject: t.subject, level: t.level }));

    return ok<SearchResults>({
      query,
      lessons: matchedLessons,
      resources: matchedResources,
      students: matchedStudents,
      bankTexts: matchedBankTexts,
      total:
        matchedLessons.length +
        matchedResources.length +
        matchedStudents.length +
        matchedBankTexts.length,
    });
  });
}
