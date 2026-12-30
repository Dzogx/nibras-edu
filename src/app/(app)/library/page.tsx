"use client";

import * as React from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Copy,
  FileText,
  GitBranch,
  Globe,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  Printer,
  Search,
  Star,
  Table2,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, EmptyState, FavoriteButton, Skeleton } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-controls";
import { Dropdown, DropdownItem } from "@/components/ui/overlay";
import { useToast } from "@/components/ui/toast";
import { resourceTypeLabels, type ResourceType } from "@/schemas/common";
import { assessmentKindLabels } from "@/schemas/assessment";
import { timeAgoAr } from "@/lib/utils";
import { needsDraftExportParam } from "@/lib/document-lifecycle";
import type { ResourceListItem } from "@/schemas/api";

interface LibraryResource extends ResourceListItem {
  lessonId?: string | null;
  /* مسار القائمة يعيد السجلات كاملة وقت التشغيل (بلا تجريد للمحتوى) —
     يُستعمل فقط لحكم معامل المسودة في روابط التصدير، لا للعرض */
  content?: unknown;
}

const typeIcons: Record<ResourceType, React.ComponentType<{ className?: string }>> = {
  lesson_plan: FileText,
  active_card: BookOpen,
  mind_map: GitBranch,
  activities: Lightbulb,
  assessment: ListChecks,
  rubric: Table2,
};

const filterOptions: { value: string; label: string }[] = [
  { value: "all", label: "كل الأنواع" },
  { value: "lesson_plan", label: "المذكرات" },
  { value: "active_card", label: "بطاقات التعلم النشط" },
  { value: "mind_map", label: "الخرائط الذهنية" },
  { value: "activities", label: "الأنشطة" },
  { value: "assessment", label: "التقويمات والاختبارات" },
  { value: "rubric", label: "شبكات التقييم" },
];

export default function LibraryPage() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { push } = useToast();

  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [sort, setSort] = React.useState<"recent" | "oldest" | "title">("recent");
  const [favoriteOnly, setFavoriteOnly] = React.useState(false);
  const [layer, setLayer] = React.useState<"mine" | "shared" | "reference">("mine");

  // نجلب كل الأنواع ثم نرشّح محليًا (أبسط وأسرع للاستعمال التفاعلي)
  const { data, isLoading } = useQuery({
    queryKey: ["library", search, typeFilter, sort, favoriteOnly],
    queryFn: async () => {
      const types = typeFilter === "all" ? undefined : typeFilter;
      const params = new URLSearchParams();
      if (types) params.set("type", types);
      if (search.trim()) params.set("search", search.trim());
      if (favoriteOnly) params.set("favorite", "1");
      params.set("sort", sort);
      const result = await api<{ resources: LibraryResource[] }>(`/api/resources/all?${params.toString()}`);
      void queryClient;
      return result;
    },
  });

  async function toggleFavorite(resource: LibraryResource) {
    try {
      await api(`/api/resources/${resource.type}/${resource.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isFavorite: !resource.isFavorite }),
      });
      await queryClient.invalidateQueries({ queryKey: ["library"] });
    } catch {
      push({ tone: "error", title: "تعذّر تحديث المفضلة" });
    }
  }

  async function duplicate(resource: LibraryResource) {
    try {
      await api(`/api/resources/${resource.type}/${resource.id}/duplicate`, { method: "POST" });
      push({ tone: "success", title: "تم إنشاء نسخة" });
      await queryClient.invalidateQueries({ queryKey: ["library"] });
    } catch {
      push({ tone: "error", title: "تعذّر إنشاء نسخة" });
    }
  }

  async function remove(resource: LibraryResource) {
    if (!window.confirm(`حذف «${resource.title}» نهائيًا؟`)) return;
    try {
      await api(`/api/resources/${resource.type}/${resource.id}`, { method: "DELETE" });
      push({ tone: "success", title: "تم الحذف" });
      await queryClient.invalidateQueries({ queryKey: ["library"] });
    } catch {
      push({ tone: "error", title: "تعذّر الحذف" });
    }
  }

  function openResource(resource: LibraryResource) {
    if (resource.type === "assessment" && (resource.kind === "exam" || (resource as LibraryResource & { content?: { kind?: string } }).content?.kind === "exam")) {
      router.push(`/exam-builder/paper/${resource.id}`);
      return;
    }
    if (resource.lessonId) {
      const tab = resource.type === "assessment" ? (resource.kind ?? "formative") : resource.type;
      router.push(`/lessons/${resource.lessonId}?tab=${tab}&rid=${resource.id}`);
    } else {
      router.push(`/print/${resource.type}/${resource.id}`);
    }
  }

  const allResources = data?.resources ?? [];
  // طبقات المكتبة — مواردي / المشاركة / المراجع (كما في التدقيق)
  const resources = allResources.filter((r) => {
    if (layer === "mine") return true; // الكل حاليًا مواردي — المشاركة والمراجع ستُفلتر لاحقًا عند توفرها
    if (layer === "shared") return (r as unknown as { shared?: boolean }).shared === true;
    return (r as unknown as { isReference?: boolean }).isReference === true;
  });

  return (
    <div className="overflow-x-clip space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-ink-900 md:text-3xl">مكتبتي</h1>
          <p className="mt-1 text-sm text-ink-500">
            {layer === "mine" ? "مواردي" : layer === "shared" ? "مكتبة المشاركة" : "المراجع"} — {resources.length} موردًا
          </p>
        </div>
        <Link href="/generate">
          <Button>مورد جديد</Button>
        </Link>
      </div>

      {/* طبقات المكتبة — مواردي / المشاركة / المراجع */}
      <div className="flex gap-1 rounded-xl bg-sand-100 p-1">
        {[
          { id: "mine", label: "مواردي" },
          { id: "shared", label: "مكتبة المشاركة" },
          { id: "reference", label: "المراجع" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setLayer(tab.id as typeof layer)}
            aria-pressed={layer === tab.id}
            className={`flex-1 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${layer === tab.id ? "bg-white text-ink-900 shadow-soft border border-sand-200" : "text-ink-600 hover:text-ink-900"}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* أدوات الترشيح */}
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 p-4">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-500" aria-hidden />
            <Input
              className="ps-9"
              placeholder="ابحث في مواردك…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="بحث في المكتبة"
            />
          </div>
          <Select
            className="w-full sm:w-44"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="ترشيح بالنوع"
          >
            {filterOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </Select>
          <Select
            className="w-32"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            aria-label="الترتيب"
          >
            <option value="recent">الأحدث</option>
            <option value="oldest">الأقدم</option>
            <option value="title">العنوان</option>
          </Select>
          <Button
            variant={favoriteOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setFavoriteOnly((v) => !v)}
            aria-pressed={favoriteOnly}
          >
            <Star className={favoriteOnly ? "size-4 fill-white" : "size-4"} aria-hidden />
            المفضلة
          </Button>
        </CardContent>
      </Card>

      {/* الشبكة */}
      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i}><CardContent className="p-4"><Skeleton className="h-20 w-full" /></CardContent></Card>
          ))}
        </div>
      ) : resources.length === 0 ? (
        <EmptyState
          icon={<LayoutGrid className="size-7" aria-hidden />}
          title={search || typeFilter !== "all" || favoriteOnly ? "لا نتائج مطابقة" : "مكتبتك فارغة بعد"}
          description={
            search || typeFilter !== "all" || favoriteOnly
              ? "جرّب تغيير كلمات البحث أو الترشيح"
              : "ابدأ بإنشاء أول حزمة تعليمية وستظهر مواردها هنا"
          }
          action={
            <Link href="/generate">
              <Button>إنشاء مورد</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {resources.map((resource) => {
            const Icon = typeIcons[resource.type];
            const isExamPaper = resource.type === "assessment" && (resource.kind === "exam" || (resource.content as { kind?: string } | undefined)?.kind === "exam");
            /* ?draft=1 فقط للوثائق المحجوبة نهائياً والمسموحة مسودةً موسومة
               (بنفس بوابة الخادم) — لا لأوراق الامتحان المعتمدة ولا للسليمة */
            const needsDraft = needsDraftExportParam(resource.content);
            return (
              <Card key={`${resource.type}:${resource.id}`} className="group flex min-w-0 flex-col overflow-hidden transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg">
                <CardContent className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openResource(resource)}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-start"
                    >
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-ink-900">{resource.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-ink-500">
                          {resource.type === "assessment" && resource.kind
                            ? assessmentKindLabels[resource.kind as "formative" | "exam"] ?? resourceTypeLabels[resource.type]
                            : resourceTypeLabels[resource.type]}
                          {resource.lessonTitle ? ` — ${resource.lessonTitle}` : ""}
                        </span>
                      </span>
                    </button>
                    <FavoriteButton active={resource.isFavorite} onClick={() => toggleFavorite(resource)} />
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-1.5 text-[11px] text-ink-500">
                    {resource.tags.map((tag) => (
                      <Badge key={tag} tone="amber">{tag}</Badge>
                    ))}
                    <span className="ms-auto">{timeAgoAr(resource.updatedAt)}</span>
                    <Dropdown
                      trigger={
                        <button
                          type="button"
                          className="rounded-lg px-3 py-2 text-base font-bold text-ink-500 hover:bg-sand-100"
                          aria-label="خيارات المورد"
                        >
                          •••
                        </button>
                      }
                    >
                      {isExamPaper ? (
                        <a href={`/exam-builder/paper/${resource.id}`}>
                          <DropdownItem><FileText className="size-4" aria-hidden />محرر ورقة الاختبار</DropdownItem>
                        </a>
                      ) : null}
                      <DropdownItem onClick={() => openResource(resource)}>
                        <Globe className="size-4" aria-hidden />
                        فتح
                      </DropdownItem>
                      <a href={`/api/export/pdf/${resource.type}/${resource.id}${needsDraft ? "?draft=1" : ""}`} target="_blank" rel="noopener noreferrer">
                        <DropdownItem>
                          <Printer className="size-4" aria-hidden />
                          طباعة / PDF
                        </DropdownItem>
                      </a>
                      <a href={`/api/export/docx/${resource.type}/${resource.id}${needsDraft ? "?draft=1" : ""}`}>
                        <DropdownItem>
                          <FileText className="size-4" aria-hidden />
                          تحميل ملف Word
                        </DropdownItem>
                      </a>
                      <DropdownItem onClick={() => duplicate(resource)}>
                        <Copy className="size-4" aria-hidden />
                        إنشاء نسخة
                      </DropdownItem>
                      <DropdownItem destructive onClick={() => remove(resource)}>
                        <Trash2 className="size-4" aria-hidden />
                        حذف
                      </DropdownItem>
                    </Dropdown>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
