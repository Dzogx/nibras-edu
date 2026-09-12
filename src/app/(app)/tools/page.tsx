import { RubricGenerator } from "@/components/tools/rubric-generator";
import { DocumentLab } from "@/components/tools/document-lab";
import { AlgeriaMap } from "@/components/tools/algeria-map";

/**
 * أدوات الأستاذ — ثلاث مختبرات إبداعية:
 * 1. مولّد شبكات المراقبة (طباعة رسمية)
 * 2. معمل الوثائق التفاعلي (سحب وإفلات على خط زمني)
 * 3. خريطة الجزائر الذكية (معطيات + أفكار وضعيات)
 */
export default function ToolsPage() {
  return (
    <div className="page-enter space-y-8">
      <div>
        <h1 className="text-2xl font-black text-ink-900 md:text-3xl">
          أدوات <span className="text-brand-700">الأستاذ</span>
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          مختبرات تفاعلية صُممت خصيصًا لأستاذ الاجتماعيات في الجزائر
        </p>
      </div>

      <RubricGenerator />
      <DocumentLab />
      <AlgeriaMap />
    </div>
  );
}
