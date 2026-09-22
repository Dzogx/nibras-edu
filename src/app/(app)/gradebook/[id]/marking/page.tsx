import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { getRepository } from "@/lib/data";
import { gradebookContentSchema } from "@/schemas/gradebook";
import { MobileMarking } from "@/components/gradebook/mobile-marking";
import type { Metadata } from "next";

/* ============================================================
 * التنقيط الهاتفي — /gradebook/[id]/marking
 * تلميذ واحد في كل مرة: بديل الجدول الكثيف على الشاشات الصغيرة
 * (يُخزَّن عبر نفس PATCH الدفتر — لا خادم جديد)
 * ============================================================ */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "التنقيط الهاتفي",
};

export default async function MobileMarkingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser().catch(() => null);
  if (!user) redirect("/login");

  const { id } = await params;
  const repo = await getRepository();
  const gb = await repo.getGradebook(user.id, id).catch(() => null);
  if (!gb) notFound();

  const parsed = gradebookContentSchema.safeParse(gb.content);
  if (!parsed.success) {
    console.error("marking: content parse failed", parsed.error.issues.slice(0, 2));
    notFound();
  }

  return (
    <MobileMarking
      gradebookId={id}
      className={gb.className}
      level={gb.level}
      semester={gb.semester}
      initialContent={parsed.data}
    />
  );
}
