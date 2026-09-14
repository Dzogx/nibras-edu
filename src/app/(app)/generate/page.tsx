import { Suspense } from "react";
import Link from "next/link";
import { Layers } from "lucide-react";
import { GeneratorWizard } from "@/components/generator/wizard";
import { SingleGenerator } from "@/components/generator/single-generator";
import { Skeleton } from "@/components/ui/card";

export default async function GeneratePage({
  searchParams,
}: {
  searchParams: Promise<{ resource?: string; kind?: string }>;
}) {
  const { resource, kind } = await searchParams;
  const singleTypes = ["active_card", "mind_map", "activities", "assessment", "rubric"];

  if (resource && singleTypes.includes(resource)) {
    return <SingleGenerator defaultType={resource} defaultKind={kind} />;
  }

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <div className="mb-4 px-4 pt-4 sm:px-6">
        <Link
          href="/generate/segment"
          className="group flex items-center justify-between gap-3 rounded-2xl border border-gold-300 bg-gradient-to-l from-gold-100/80 to-white px-4 py-3 shadow-soft transition-colors hover:border-gold-400"
        >
          <span className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-700 text-white shadow-soft">
              <Layers className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-black text-ink-900">
                سلسلة المقطع — مقطع كامل بضغطة واحدة
              </span>
              <span className="block text-[11px] text-ink-500">
                الوضعيات الثلاث + الإدماج الكلي + اختبار المقطع، بالتسلسل الرسمي وجاهزة للطبع حزمة واحدة
              </span>
            </span>
          </span>
          <span className="text-xs font-black text-brand-700 group-hover:underline">ابدأ ←</span>
        </Link>
      </div>
      <GeneratorWizard />
    </Suspense>
  );
}
