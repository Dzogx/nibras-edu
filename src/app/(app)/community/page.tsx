"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Eye, Globe2, Users } from "lucide-react";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";

/* ============================================================
 * مكتبة المشاركة — مذكرات معتمدة يشاركها الأساتذة
 * (تنشر من صفحة الدرس بعد الاعتماد)
 * ============================================================ */

interface SharedItem {
  id: string;
  title: string;
  subject: string;
  level: string;
  unit: string;
  author: string;
  approvalDate: string;
  downloads: number;
}

interface MyLessonsResponse {
  lessons: { id: string; title: string; meta?: { subject?: string; level?: string } }[];
}

export default function CommunityPage() {
  const { push } = useToast();
  const [subject, setSubject] = React.useState("");
  const [publishing, setPublishing] = React.useState<string | null>(null);

  const { data, refetch } = useQuery({
    queryKey: ["community", subject],
    queryFn: () =>
      api<{ items: SharedItem[] }>(
        `/api/community${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`,
      ),
  });

  const { data: myLessons } = useQuery({
    queryKey: ["lessons"],
    queryFn: () => api<MyLessonsResponse>("/api/lessons"),
  });

  async function publish(lessonId: string) {
    setPublishing(lessonId);
    try {
      await api("/api/community", { method: "POST", body: JSON.stringify({ lessonId }) });
      push({ tone: "success", title: "نُشر فيت المكتبة المشتركة 🌍", description: "شكرًا لمساهمتك في خدمة الزملاء" });
      await refetch();
    } catch (e) {
      push({
        tone: "error",
        title: "تعذّر النشر",
        description: e instanceof Error ? e.message : "الدرس يجب أن يحتوي مذكرة معتمدة أولًا",
      });
    } finally {
      setPublishing(null);
    }
  }

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-brand-200 bg-gradient-to-l from-brand-50 to-sand-50 p-5">
        <h1 className="flex items-center gap-2 text-xl font-black text-ink-900">
          <Globe2 className="size-6 text-brand-700" aria-hidden />
          مكتبة المشاركة
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-600">
          مذكرات <b>معتمدة ✓</b> يشاركها أساتذة الاجتماعيات مع زملائهم — جاهزة للإلهام والتكييف مع
          واقع كل قسم. انشر مذكراتك المعتمدة ليستفيد منها زملاؤك في كل ولايات الوطن.
        </p>
      </div>

      {/* نشر مذكراتي */}
      <Card className="border-emerald-300">
        <CardContent className="p-5">
          <h2 className="mb-1 flex items-center gap-2 text-base font-black text-ink-900">
            <Users className="size-5 text-emerald-700" aria-hidden />
            شارك مذكراتك المعتمدة
          </h2>
          <p className="mb-3 text-xs text-ink-500">
            يظهر هنا دروسك التي تحوي مذكرة معتمدة ✓ — اختر ما تشترك به (يبقى اسمك صاحب الفضل)
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(myLessons?.lessons ?? []).slice(0, 6).map((l) => (
              <div
                key={l.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-sand-200 bg-white p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ink-900">{l.title}</p>
                  <p className="text-[11px] text-ink-500">{l.meta?.subject} • {l.meta?.level}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  loading={publishing === l.id}
                  disabled={publishing !== null}
                  onClick={() => publish(l.id)}
                >
                  <Globe2 className="size-3.5" aria-hidden />
                  نشر
                </Button>
              </div>
            ))}
            {(myLessons?.lessons ?? []).length === 0 ? (
              <p className="text-sm text-ink-500">لا دروس بعد — أولّد مذكرتك واعتمدها ثم شاركها</p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* تصفية */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-bold text-ink-600">تصفية حسب المادة:</span>
        {["", "التاريخ", "الجغرافيا", "التربية المدنية"].map((s) => (
          <button
            key={s || "all"}
            type="button"
            onClick={() => setSubject(s)}
            aria-pressed={subject === s}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
              subject === s
                ? "border-brand-700 bg-brand-700 text-white"
                : "border-sand-300 bg-white text-ink-700 hover:bg-sand-100"
            }`}
          >
            {s || "الكل"}
          </button>
        ))}
      </div>

      {/* المذكرات المنشورة */}
      {items.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-sm text-ink-500">
            المكتبة في بدايتها — كن أول من يشارك مذكرة معتمدة 🌱
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id} className="hover:border-brand-400">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-black text-ink-900">{item.title}</p>
                    <p className="mt-0.5 text-[11px] text-ink-500">
                      {item.subject} • {item.level} • {item.unit}
                    </p>
                  </div>
                  <Badge tone="default">
                    <CheckCircle2 className="me-1 inline size-3" aria-hidden />
                    معتمدة
                  </Badge>
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-ink-500">
                  <span>👨‍🏫 {item.author}</span>
                  <span className="flex items-center gap-2">
                    <Eye className="size-3.5" aria-hidden /> {item.downloads} استفادة
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
