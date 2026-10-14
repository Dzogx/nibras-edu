"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Check, Printer, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/form-controls";
import { api } from "@/lib/api-client";
import { useToast } from "@/components/ui/toast";
import {
  applyHomography,
  bubbleGrid,
  detectCorners,
  homographyFromQuad,
  readBubbles,
  DEFAULT_SHEET,
  type BubbleRead,
  type OmrSheetSpec,
  type Pt,
} from "@/lib/omr";

/* ============================================================
 * قارئ الأوراق بالضوء — الإعداد، التصوير، القراءة، التأكيد
 * ------------------------------------------------------------
 * الورقة تُطبع من /print/omr؛ تُصوَّر بالهاتف؛ تُرفع هنا؛ تُصحَّح
 * المنظورة من مربعات التسجيل (أو يدويًا بسحب الزوايا إن خافت العين)؛
 * تُعرض المعاينة فوق الصورة (أخضر=واثق، كهرماني=مريب، رمادي=فارغ)؛
 * الأستاذ يصحح أي خلية بنقرة؛ والتأكيد يكتب العمود في الدفتر.
 * ============================================================ */

const LETTERS = ["أ", "ب", "ج", "د"];

interface GradebookRecord {
  id: string;
  className: string;
  level: string;
  content: {
    students: { id: string; name: string; marks: Record<string, number> }[];
    columns: { id: string; kind: string; label: string }[];
    omr?: { draft?: { title: string; questions: number; key: string[]; createdAt: string }; history?: unknown[] };
  };
}

export default function OmrPage() {
  const { gbId } = useParams<{ gbId: string }>();
  const { push } = useToast();
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["gradebook", gbId],
    queryFn: () => api<{ gradebook: GradebookRecord }>(`/api/gradebooks/${gbId}`),
  });
  const gb = data?.gradebook;
  const draft = gb?.content?.omr?.draft;
  const students = gb?.content?.students ?? [];

  /* ── الإعداد ── */
  const [title, setTitle] = React.useState("فرض 1");
  const [questions, setQuestions] = React.useState(6);
  const [key, setKey] = React.useState<string[]>(Array(12).fill("أ"));
  const [busy, setBusy] = React.useState(false);

  async function saveDraft() {
    if (!gb) return;
    setBusy(true);
    try {
      const content = {
        ...gb.content,
        omr: {
          ...(gb.content.omr ?? {}),
          draft: { title, questions, key: key.slice(0, questions), createdAt: new Date().toISOString() },
        },
      };
      await api(`/api/gradebooks/${gb.id}`, { method: "PATCH", body: JSON.stringify({ content }) });
      push({ tone: "success", title: "حُفظت الجلسة — اطبع الورقة الآن" });
      qc.invalidateQueries();
    } catch (e) {
      push({ tone: "error", title: "تعذّر الحفظ", description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  /* ── المسح والقراءة ── */
  const [img, setImg] = React.useState<HTMLImageElement | null>(null);
  const [corners, setCorners] = React.useState<Pt[] | null>(null);
  const [autoDetected, setAutoDetected] = React.useState(false);
  const [matrix, setMatrix] = React.useState<(number | null)[][] | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const dragRef = React.useRef<number | null>(null);
  const calRef = React.useRef<{ dx: number; dy: number; affine?: boolean; affineFn?: (u: number, v: number) => Pt }>({ dx: 0, dy: 0 });

  const spec: OmrSheetSpec | null = draft ? { questions: draft.questions, students: students.length, ...DEFAULT_SHEET } : null;

  function grayFrom(imgEl: HTMLImageElement) {
    const c = document.createElement("canvas");
    c.width = imgEl.naturalWidth;
    c.height = imgEl.naturalHeight;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(imgEl, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const W = c.width;
    const H = c.height;
    const atPx = (x: number, y: number) => {
      const xi = Math.max(0, Math.min(W - 1, Math.round(x)));
      const yi = Math.max(0, Math.min(H - 1, Math.round(y)));
      const i = (yi * W + xi) * 4;
      return (0.299 * d[i]! + 0.587 * d[i + 1]! + 0.114 * d[i + 2]!) / 255;
    };
    return { atPx, W, H };
  }

  function decode(imgEl: HTMLImageElement, cs: Pt[]) {
    if (!spec) return;
    const { atPx, W, H } = grayFrom(imgEl);
    /* ترتيب كشف الزوايا: [أعلى-يمين، أعلى-يسار، أسفل-يسار، أسفل-يمين] (ورقة RTL).
       مراكز مربعات التسجيل خارج إطار الفقاعات بنصف مربّع: ex أفقيًا وey عموديًا —
       مراسلتها بإحداثيات الورقة بدقة، لا باعتبارها زوايا الإطار. */
    const ex = 3 / 190;
    const ey = 3 / 240;
    const unit: Pt[] = [
      { x: 1 + ex, y: -ey },
      { x: -ex, y: -ey },
      { x: -ex, y: 1 + ey },
      { x: 1 + ex, y: 1 + ey },
    ];
    const h = homographyFromQuad(unit, cs.map((p) => ({ x: p.x / W, y: p.y / H })));
    /* المعايرة الأفينية: ثلاثة أقراص مطبوعة بمواضع ورقة معروفة؛ نُوجد مركز
       كل قرص بثقل الظلام حول تخمين الهولوغرافي، ثم نبني تحويلًا أفينيًا
       دقيقًا (دوران+مقياس+إزاحة) — لا تعتمد العين على المربعات وحدها. */
    const FID: Pt[] = [
      { x: 0.02, y: 0.5 },
      { x: 0.5, y: 0.015 },
      { x: 0.5, y: 0.985 },
    ];
    const fidPx: Pt[] = FID.map((f) => {
      const g = applyHomography(h, f);
      let gx = g.x * W;
      let gy = g.y * H;
      for (let iter = 0; iter < 3; iter++) {
        let sw = 0;
        let sx = 0;
        let sy = 0;
        const R = 14;
        for (let y = Math.round(gy - R); y <= gy + R; y++)
          for (let x = Math.round(gx - R); x <= gx + R; x++) {
            const wv = 1 - atPx(x, y);
            if (wv > 0.5) {
              sw += wv;
              sx += x * wv;
              sy += y * wv;
            }
          }
        if (sw > 0) {
          gx = sx / sw;
          gy = sy / sw;
        }
      }
      return { x: gx, y: gy };
    });
    /* أفيني: [x,y] = M·[u,v] + t من ثلاث مراسلات */
    const [f1, f2, f3] = fidPx;
    const [s1, s2, s3] = FID;
    const det = (s2!.x - s1!.x) * (s3!.y - s1!.y) - (s3!.x - s1!.x) * (s2!.y - s1!.y);
    const a11 = ((f2!.x - f1!.x) * (s3!.y - s1!.y) - (f3!.x - f1!.x) * (s2!.y - s1!.y)) / det;
    const a12 = ((f3!.x - f1!.x) * (s2!.x - s1!.x) - (f2!.x - f1!.x) * (s3!.x - s1!.x)) / det;
    const a21 = ((f2!.y - f1!.y) * (s3!.y - s1!.y) - (f3!.y - f1!.y) * (s2!.y - s1!.y)) / det;
    const a22 = ((f3!.y - f1!.y) * (s2!.x - s1!.x) - (f2!.y - f1!.y) * (s3!.x - s1!.x)) / det;
    const tx = f1!.x - a11 * s1!.x - a12 * s1!.y;
    const ty = f1!.y - a21 * s1!.x - a22 * s1!.y;
    const affine = (u: number, v: number): Pt => ({ x: a11 * u + a12 * v + tx, y: a21 * u + a22 * v + ty });
    calRef.current = { dx: 0, dy: 0, affine: true, affineFn: affine };
    const grayCal = (u: number, v: number, radius: number) => {
      let ssum = 0;
      let n = 0;
      const rpx = radius * W;
      const c = affine(u, v);
      for (let ddy = -2; ddy <= 2; ddy++)
        for (let ddx = -2; ddx <= 2; ddx++) {
          ssum += 1 - atPx(c.x + (ddx * rpx) / 2.2, c.y + (ddy * rpx) / 2.2);
          n++;
        }
      return ssum / n;
    };
        const r = readBubbles(grayCal, spec, 0.008);
    setMatrix(
      students.map((_, sIdx) =>
        Array.from({ length: draft!.questions }, (_, q) => {
          const rd = r.find((x) => x.student === sIdx && x.question === q);
          return rd && rd.choice >= 0 ? rd.choice : null;
        }),
      ),
    );
    drawOverlay(imgEl, cs, r);
  }

  function drawOverlay(imgEl: HTMLImageElement, cs: Pt[], r: BubbleRead[]) {
    const cv = canvasRef.current;
    if (!cv || !spec) return;
    cv.width = imgEl.naturalWidth;
    cv.height = imgEl.naturalHeight;
    const ctx = cv.getContext("2d")!;
    ctx.clearRect(0, 0, cv.width, cv.height);
    /* ترتيب كشف الزوايا: [أعلى-يمين، أعلى-يسار، أسفل-يسار، أسفل-يمين] (ورقة RTL).
       مراكز مربعات التسجيل خارج إطار الفقاعات بنصف مربّع: ex أفقيًا وey عموديًا —
       مراسلتها بإحداثيات الورقة بدقة، لا باعتبارها زوايا الإطار. */
    const ex = 3 / 190;
    const ey = 3 / 240;
    const unit: Pt[] = [
      { x: 1 + ex, y: -ey },
      { x: -ex, y: -ey },
      { x: -ex, y: 1 + ey },
      { x: 1 + ex, y: 1 + ey },
    ];
    const h = homographyFromQuad(unit, cs.map((p) => ({ x: p.x / cv.width, y: p.y / cv.height })));
    for (const rd of r) {
      const b = bubbleGrid(spec).find((g) => g.student === rd.student && g.question === rd.question && g.choice === Math.max(0, rd.choice));
      const pos = bubbleGrid(spec).find((g) => g.student === rd.student && g.question === rd.question);
      const anchor = b ?? pos;
      if (!anchor) continue;
      const p = calRef.current.affineFn ? calRef.current.affineFn(anchor.x, anchor.y) : applyHomography(h, { x: anchor.x, y: anchor.y });
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = rd.choice === -1 ? (rd.fills.some((f) => f > 1.2) ? "#f59e0b" : "#9ca3af") : rd.confidence > 0.5 ? "#16a34a" : "#f59e0b";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    for (const c of cs) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 12, 0, Math.PI * 2);
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }

  function onFile(f: File) {
    const url = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => {
      setImg(im);
      const { atPx, W, H } = grayFrom(im);
      const found = detectCorners((x, y) => 1 - atPx(x * W, y * H), W, H);
      if (found) {
        setCorners(found);
        setAutoDetected(true);
        decode(im, found);
      } else {
        const fallback: Pt[] = [
          { x: 0.93 * W, y: 0.06 * H },
          { x: 0.07 * W, y: 0.06 * H },
          { x: 0.07 * W, y: 0.94 * H },
          { x: 0.93 * W, y: 0.94 * H },
        ];
        setCorners(fallback);
        setAutoDetected(false);
        decode(im, fallback);
      }
    };
    im.src = url;
  }

  function cycle(sIdx: number, q: number) {
    setMatrix((m) => {
      if (!m) return m;
      const next = m.map((row) => [...row]);
      const cur = next[sIdx]![q] ?? null;
      next[sIdx]![q] = cur === null ? 0 : cur >= 3 ? null : cur + 1;
      return next;
    });
  }

  const scores = React.useMemo(() => {
    if (!matrix || !draft) return [];
    return matrix.map((row) => {
      let correct = 0;
      let answered = 0;
      row.forEach((ch, q) => {
        if (ch !== null) {
          answered++;
          if (LETTERS[ch] === draft.key[q]) correct++;
        }
      });
      return { correct, answered, mark: Math.round((correct / draft.questions) * 20 * 10) / 10 };
    });
  }, [matrix, draft]);

  async function confirm() {
    if (!gb || !draft || !matrix) return;
    setBusy(true);
    try {
      const columnId = `omr-${Date.now().toString(36)}`;
      const marksByStudent: Record<string, Record<string, number>> = {};
      students.forEach((st, i) => {
        marksByStudent[st.id] = { [columnId]: scores[i]!.mark };
      });
      const content = {
        ...gb.content,
        columns: [...gb.content.columns, { id: columnId, kind: "devoir", label: draft.title, date: new Date().toISOString().slice(0, 10) }],
        students: students.map((st) => ({ ...st, marks: { ...st.marks, ...marksByStudent[st.id] } })),
        omr: {
          history: [...(gb.content.omr?.history ?? []), { ...draft, columnId }],
        },
      };
      await api(`/api/gradebooks/${gb.id}`, { method: "PATCH", body: JSON.stringify({ content }) });
      push({ tone: "success", title: `كُتبت علامات «${draft.title}» في الدفتر` });
      qc.invalidateQueries();
      setImg(null);
      setMatrix(null);
    } catch (e) {
      push({ tone: "error", title: "تعذّر التأكيد", description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  }

  if (!gb) return <p className="p-8 text-center text-sm font-bold text-ink-500">جارٍ تجهيز الدفتر…</p>;

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-ink-900">📷 قارئ الأوراق بالضوء — {gb.className}</h1>
          <p className="mt-1 text-xs font-bold text-ink-500">
            الورقة هي الجهاز: اطبع الشبكة، صوّرها بهاتفك، والعلامة تدخل الدفتر بلا إدخال يدوي.
          </p>
        </div>
        <Link href="/gradebook">
          <Button variant="outline">← الدفتر</Button>
        </Link>
      </div>

      {!draft ? (
        <Card>
          <CardContent className="space-y-4 p-5">
            <h2 className="text-base font-black text-ink-900">1) جهّز جلسة التصحيح</h2>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs font-black text-ink-700">
                عنوان العمود
                <Input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 h-9 w-40" />
              </label>
              <label className="text-xs font-black text-ink-700">
                عدد الأسئلة (≤12)
                <Input
                  type="number"
                  min={1}
                  max={12}
                  value={questions}
                  onChange={(e) => setQuestions(Math.max(1, Math.min(12, Number(e.target.value) || 1)))}
                  className="mt-1 h-9 w-24"
                />
              </label>
              <span className="text-xs font-bold text-ink-500">{students.length} تلميذًا في الورقة</span>
            </div>
            <div>
              <p className="mb-1 text-xs font-black text-ink-700">مفتاح الإجابات الصحيحة</p>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: questions }, (_, q) => (
                  <div key={q} className="rounded-xl border border-sand-200 bg-white p-1.5 text-center">
                    <p className="text-[10px] font-black text-ink-500">س{q + 1}</p>
                    <div className="mt-0.5 flex gap-0.5">
                      {LETTERS.map((L) => (
                        <button
                          key={L}
                          type="button"
                          onClick={() => setKey((k) => k.map((v, i) => (i === q ? L : v)))}
                          className={`size-7 rounded-lg text-xs font-black ${
                            key[q] === L ? "bg-brand-700 text-white" : "bg-sand-100 text-ink-600 hover:bg-sand-200"
                          }`}
                        >
                          {L}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <Button onClick={() => void saveDraft()} disabled={busy}>
              حفظ الجلسة
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card className="border-brand-200">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-black text-ink-900">
                  الجلسة: {draft.title} · {draft.questions} أسئلة · المفتاح {draft.key.slice(0, draft.questions).join("،")}
                </p>
                <p className="mt-0.5 text-xs font-bold text-ink-500">
                  {autoDetected ? "✓ قرأتُ مربعات التسجيل تلقائيًا" : "لم تثق العين بالزوايا — اسحب الدوائر الزرقاء إلى المربعات السوداء"}
                </p>
              </div>
              <div className="flex gap-2">
                <Link href={`/print/omr/${gb.id}`} target="_blank">
                  <Button variant="outline">
                    <Printer className="size-4" aria-hidden /> اطبع الورقة
                  </Button>
                </Link>
                <label className="inline-flex">
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onFile(f);
                    }}
                  />
                  <span className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-brand-700 px-4 py-2 text-sm font-black text-white hover:bg-brand-800">
                    <Camera className="size-4" aria-hidden /> صوّر/ارفع الورقة
                  </span>
                </label>
              </div>
            </CardContent>
          </Card>

          {img ? (
            <Card>
              <CardContent className="space-y-4 p-4">
                <div className="relative mx-auto" style={{ maxWidth: 700 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.src} alt="ورقة التصحيح المصوَّرة" className="w-full rounded-xl border border-sand-200" />
                  <canvas
                    ref={canvasRef}
                    className="absolute inset-0 size-full touch-none"
                    onPointerDown={(e) => {
                      if (!corners) return;
                      const r = (e.target as HTMLCanvasElement).getBoundingClientRect();
                      const x = ((e.clientX - r.left) / r.width) * img.naturalWidth;
                      const y = ((e.clientY - r.top) / r.height) * img.naturalHeight;
                      let best = -1;
                      let bd = 40;
                      corners.forEach((c, i) => {
                        const d = Math.hypot(c.x - x, c.y - y);
                        if (d < bd) {
                          bd = d;
                          best = i;
                        }
                      });
                      if (best >= 0) dragRef.current = best;
                    }}
                    onPointerMove={(e) => {
                      if (dragRef.current === null || !corners) return;
                      const r = (e.target as HTMLCanvasElement).getBoundingClientRect();
                      const x = ((e.clientX - r.left) / r.width) * img.naturalWidth;
                      const y = ((e.clientY - r.top) / r.height) * img.naturalHeight;
                      const next = corners.map((c, i) => (i === dragRef.current ? { x, y } : c));
                      setCorners(next);
                      decode(img, next);
                    }}
                    onPointerUp={() => {
                      dragRef.current = null;
                    }}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <Button variant="outline" onClick={() => img && corners && decode(img, corners)}>
                    <RefreshCw className="size-4" aria-hidden /> إعادة القراءة
                  </Button>
                  <p className="text-xs font-bold text-ink-500">أخضر واثق · كهرماني مريب (انقر خليته في الجدول لتصححه) · رمادي فارغ</p>
                </div>
              </CardContent>
            </Card>
          ) : null}

          {matrix ? (
            <Card>
              <CardContent className="space-y-3 p-4">
                <h2 className="text-base font-black text-ink-900">2) راجع القراءة ثم أكّد</h2>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr>
                        <th className="border border-sand-200 bg-sand-50 p-1.5 text-right font-black">التلميذ</th>
                        {Array.from({ length: draft.questions }, (_, q) => (
                          <th key={q} className="border border-sand-200 bg-sand-50 p-1.5 font-black">
                            س{q + 1}
                          </th>
                        ))}
                        <th className="border border-sand-200 bg-sand-50 p-1.5 font-black">العلامة /20</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((st, sIdx) => (
                        <tr key={st.id}>
                          <td className="border border-sand-200 p-1.5 font-bold">{st.name}</td>
                          {matrix[sIdx]!.map((ch, q) => (
                            <td key={q} className="border border-sand-200 p-0 text-center">
                              <button
                                type="button"
                                onClick={() => cycle(sIdx, q)}
                                className={`block w-full p-1.5 font-black ${
                                  ch === null ? "text-ink-300" : LETTERS[ch] === draft.key[q] ? "text-emerald-700" : "text-red-700"
                                }`}
                              >
                                {ch === null ? "·" : LETTERS[ch]}
                              </button>
                            </td>
                          ))}
                          <td className="border border-sand-200 p-1.5 text-center font-black">{scores[sIdx]?.mark}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex items-center gap-3">
                  <Button onClick={() => void confirm()} disabled={busy}>
                    <Check className="size-4" aria-hidden /> تأكيد وكتابة العلامات في الدفتر
                  </Button>
                  <span className="text-xs font-bold text-ink-500">
                    سيُنشأ عمود «{draft.title}» بنوع فرض وتُكتب العلامات المستديرة لعشرٍ.
                  </span>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </>
      )}
    </div>
  );
}
