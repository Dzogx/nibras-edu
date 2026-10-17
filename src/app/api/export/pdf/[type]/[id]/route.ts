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

  /* بوابة التصدير — نفس قواعد DOCX */
  const gate = checkExportGate(resource.content ?? {}, {});
  if (!gate.allowed) {
    return NextResponse.json(
      { error: gate.reason ?? "الوثيقة تحتاج مراجعة قبل التصدير.", code: gate.code },
      { status: gate.httpStatus },
    );
  }

  /* توجيه إلى صفحة الطباعة — الأستاذ يضغط Ctrl+P ثم يحفظ كـ PDF */
  const url = new URL(request.url);
  const origin = url.origin;
  const printType = parsedType.data === "lesson_plan" ? "lesson_plan" : parsedType.data;
  return NextResponse.redirect(`${origin}/print/${printType}/${id}`, 302);
}
