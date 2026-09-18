import { Suspense } from "react";
import { GeneratorWizard } from "@/components/generator/wizard";
import { SingleGenerator } from "@/components/generator/single-generator";
import { Skeleton } from "@/components/ui/card";

export default async function GeneratePage({
  searchParams,
}: {
  searchParams: Promise<{ resource?: string; kind?: string; chain?: string }>;
}) {
  const { resource, kind, chain } = await searchParams;
  const singleTypes = ["active_card", "mind_map", "activities", "assessment", "rubric", "learning_situation"];

  if (resource && singleTypes.includes(resource)) {
    return <SingleGenerator defaultType={resource} defaultKind={kind} chain={chain === "1"} />;
  }

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <GeneratorWizard />
    </Suspense>
  );
}
