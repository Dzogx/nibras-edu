import { handleRoute, fail } from "@/lib/api-helpers";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { SITUATIONS } from "@/data/situations";

export const dynamic = "force-dynamic";

/* ============================================================
 * الخط الزمني الحي — يولّد صفحة HTML مستقلة (تُشارك عبر واتساب)
 * تُظهر وضعيات المقطع كمحطات على خط زمني قابل للتمرير،
 * كل محطة: العنوان + المفاهيم + سؤال تحفيزي.
 * ============================================================ */

interface TimelineEvent {
  title: string;
  subtitle: string;
  concepts: string[];
  question: string;
  isIntegration?: boolean;
}

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const url = new URL(request.url);
    const level = url.searchParams.get("level") ?? "";
    const subjectKey = url.searchParams.get("subject") ?? "";

    if (!SITUATIONS[level]?.[subjectKey]) {
      return fail("مستوى أو مادة غير معروفة.", "BAD_REQUEST", 400);
    }

    const repo = await getRepository();
    const levelName =
      level === "1AM" ? "السنة الأولى متوسط"
      : level === "2AM" ? "السنة الثانية متوسط"
      : level === "3AM" ? "السنة الثالثة متوسط"
      : "السنة الرابعة متوسط";
    const subjectName =
      subjectKey === "sub-hist" ? "التاريخ"
      : subjectKey === "sub-geo" ? "الجغرافيا"
      : "التربية المدنية";

    /* جلب كل المذكرات لهذا المستوى/المادة لاستخراج المفاهيم */
    const allLessons = await repo.listLessons(user.id);
    const relevant = allLessons.filter(
      (l) => l.meta?.level === levelName && l.meta?.subject === subjectName,
    );

    /* بناء المحطات من وضعيات المقطع */
    const segments = SITUATIONS[level]![subjectKey]!;
    const events: TimelineEvent[] = [];

    for (const [segName, situations] of Object.entries(segments)) {
      for (const situation of situations) {
        /* ابحث عن الدرس المطابق لاستخراج المفاهيم */
        const lesson = relevant.find((l) => l.title === situation.title);
        let concepts: string[] = [];
        if (lesson) {
          const resources = await repo.listResources(user.id, { lessonId: lesson.id });
          const plan = resources.find((r) => r.type === "lesson_plan");
          if (plan) {
            try {
              const content = plan.content as { keyTerms?: { term: string; definition: string }[] };
              concepts = content.keyTerms?.map((t) => t.term) ?? [];
            } catch { /* */ }
          }
        }

        events.push({
          title: situation.title,
          subtitle: segName,
          concepts: concepts.slice(0, 5),
          question: situation.integration
            ? "هل تستطيع ربط كل ما تعلمته في هذا المقطع في وضعية واحدة؟"
            : `ما هو المفهوم الأساسي في «${situation.title}»؟`,
          isIntegration: situation.integration,
        });
      }
    }

    /* بناء HTML مستقل */
    const stations = events
      .map(
        (e, i) => `
        <div class="station ${e.isIntegration ? "station-integration" : ""}" id="st-${i}">
          <div class="dot ${e.isIntegration ? "dot-integration" : ""}"></div>
          <div class="line"></div>
          <div class="card">
            <span class="seg">${e.subtitle}</span>
            <h3>${e.title}</h3>
            ${e.concepts.length > 0 ? `<div class="terms">${e.concepts.map((c) => `<span class="term">${c}</span>`).join("")}</div>` : ""}
            <p class="q">💬 ${e.question}</p>
          </div>
        </div>`,
      )
      .join("");

    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>الخط الزمني — ${subjectName} ${levelName}</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'Segoe UI',Tahoma,'Noto Naskh Arabic',sans-serif;background:#f5f2ea;color:#1c1917;padding:20px}
.header{text-align:center;padding:20px 10px;border-bottom:3px solid #1f7060;margin-bottom:30px}
.header h1{font-size:1.4rem;color:#174a41}
.header p{font-size:0.85rem;color:#57534e;margin-top:5px}
.timeline{max-width:640px;margin:0 auto;position:relative;padding-right:30px}
.timeline::before{content:"";position:absolute;right:14px;top:0;bottom:0;width:3px;background:linear-gradient(to bottom,#1f7060,#c9a227,#1f7060)}
.station{position:relative;margin-bottom:30px;padding-right:30px}
.dot{position:absolute;right:-22px;top:8px;width:14px;height:14px;border-radius:50%;background:#1f7060;border:3px solid #fff;box-shadow:0 0 0 3px #1f706040}
.dot-integration{background:#c9a227;box-shadow:0 0 0 3px #c9a22740}
.card{background:#fff;border-radius:16px;padding:18px;border:1px solid #e7e5e4;box-shadow:0 4px 12px rgba(28,25,23,.08);transition:transform .3s}
.station-integration .card{border:2px solid #c9a227;background:#fffbeb}
.card:hover{transform:translateY(-3px)}
.seg{display:inline-block;font-size:0.7rem;font-weight:700;color:#1f7060;background:#f3f9f7;padding:2px 10px;border-radius:99px;margin-bottom:8px}
h3{font-size:1.05rem;color:#1c1917;margin-bottom:8px}
.terms{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.term{font-size:0.72rem;font-weight:700;color:#174a41;background:#ccfbf1;padding:3px 10px;border-radius:99px}
.q{font-size:0.82rem;color:#57534e;line-height:1.6}
.station-integration .q{color:#92400e;font-weight:600}
.footer{text-align:center;padding:20px;font-size:0.75rem;color:#a8a29e}
.footer b{color:#1f7060}
</style>
</head>
<body>
<div class="header">
<h1>🗺️ الخط الزمني — ${subjectName}</h1>
<p>${levelName} · ${events.length} محطة · مرّر واستكشف رحلة المقطع</p>
</div>
<div class="timeline">${stations}</div>
<div class="footer">أُنشئ بواسطة <b>نبراس</b> — nibras-edu.vercel.app 🌿</div>
</body>
</html>`;

    return new NextResponse(html, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  });
}
