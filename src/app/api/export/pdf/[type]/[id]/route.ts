import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { resourceTypeSchema } from "@/schemas/common";
import { checkExportGate } from "@/lib/document-lifecycle";

export const dynamic = "force-dynamic";

/* ============================================================
 * P9 — تصدير PDF: توجيه إلى صفحة الطباعة
 *
 * pdfmake لا يدعم العربية RTL بشكل صحيح (نص مقطوع/معكوس).
 * الحل الصحيح: فتح صفحة الطباعة HTML/CSS ← Ctrl+P ← حفظ كـ PDF
 * — النتيجة مثالية: خط أميري، ألوان، فواصل صفحات ذكية.
 * ============================================================ */

export async function GET(
  request: Request,
  { params }: { params: Promise<{ type: string; id: string }> },
) {
  const user = await requireUser(request).catch(() => null);
  if (!user) return NextResponse.json({ error: "الجلسة منتهية." }, { status: 401 });
  const { type, id } = await params;
  const parsedType = resourceTypeSchema.safeParse(type);
  if (!parsedType.success) {
    return NextResponse.json({ error: "نوع غير معروف." }, { status: 400 });
  }
  const repo = await getRepository();
  const resource = await repo.getResource(user.id, parsedType.data, id).catch(() => null);
  if (!resource) {
    return NextResponse.json({ error: "الوثيقة غير موجودة." }, { status: 404 });
  }

  /* بوابة التصدير — المسودة لا تصدر إلا بطلب صريح draft=1 */
  const url = new URL(request.url);
  const draftRequested = url.searchParams.get("draft") === "1";
  const gate = checkExportGate(resource.content ?? {}, { draftRequested });
  if (!gate.allowed) {
    return NextResponse.json(
      { error: gate.reason ?? "الوثيقة تحتاج مراجعة قبل التصدير.", code: gate.code },
      { status: gate.httpStatus },
    );
  }

  /* توجيه إلى صفحة الطباعة — المصدر نفسه الذي يعرضه محرر الورقة.
     Chrome يتيح الحفظ كـ PDF من نافذة الطباعة مع الترويسات والتذييل. */
  const printType = parsedType.data === "lesson_plan" ? "lesson_plan" : parsedType.data;
  const target = new URL(`/print/${printType}/${id}`, url.origin);
  if (draftRequested) target.searchParams.set("draft", "1");
  if (url.searchParams.get("answerKey") === "1") target.searchParams.set("answerKey", "1");
  return NextResponse.redirect(target, 302);
}
