import {
  LEVEL_LABELS,
  parseMonthKey,
  monthlyContinuous,
  type MonthlyEntry,
} from "@/schemas/gradebook";

/* ============================================================
 * ورقة طباعة الاستيفائي الشهري للتقويم المستمر — A4 عمودي،
 * خط أميري، وثيقة حيادية بإمضاءين (نفس مخارج Nibras_dz):
 * انضباط/10 + أنشطة/10 = تقويم الشهر /20 + ملاحظة لكل تلميذ.
 * ============================================================ */

interface Props {
  className: string;
  level: string;
  monthKey: string;
  rows: { name: string; entry?: MonthlyEntry }[];
}

export function MonthlyPrintSheet({ className, level, monthKey, rows }: Props) {
  const parsed = parseMonthKey(monthKey);
  const monthLabel = parsed?.label ?? monthKey;
  const yearLabel = parsed?.yearLabel ?? "";
  const SUBJECT = "التاريخ والجغرافيا والتربية المدنية";

  const cell = "border border-black/70 px-1 py-[3px] text-center";
  const head = `${cell} bg-black/[0.04] font-bold`;
  const filled = rows.filter((r) => monthlyContinuous(r.entry) !== null).length;
  const classAvg = (() => {
    const vals = rows
      .map((r) => monthlyContinuous(r.entry))
      .filter((v): v is number => v !== null);
    if (vals.length === 0) return null;
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100;
  })();

  return (
    <div className="text-[11px] leading-snug text-black">
      {/* الترويسة الإدارية — ثلاث خانات */}
      <table className="mb-4 w-full border-b-2 border-black/70">
        <tbody>
          <tr className="align-top">
            <td className="w-1/3 pb-2 text-center text-[11px] font-bold">
              الجمهورية الجزائرية الديمقراطية الشعبية
              <br />
              وزارة التربية الوطنية
            </td>
            <td className="w-1/3 pb-2 text-center">
              <p className="text-[13px] font-bold">الاستيفائي الشهري للتقويم المستمر</p>
              <p className="text-[10.5px]">
                {className || "....."} — {SUBJECT}
              </p>
              <p className="text-[10.5px]">
                {LEVEL_LABELS[level] ?? level} — {monthLabel} {yearLabel}
              </p>
            </td>
            <td className="w-1/3 pb-2 text-center text-[10.5px]">
              عدد التلاميذ المنقّطين: {filled} / {rows.length}
            </td>
          </tr>
        </tbody>
      </table>

      {/* جدول الشهر */}
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={`${head} w-8`}>الرقم</th>
            <th className={`${head} min-w-36 text-right`}>الاسم واللقب</th>
            <th className={head}>الانضباط /5</th>
            <th className={head}>الأدوات /5</th>
            <th className={head}>المشاركة /5</th>
            <th className={head}>الواجبات /5</th>
            <th className={`${head} bg-black/[0.08]`}>تقويم الشهر /20</th>
            <th className={`${head} min-w-28`}>ملاحظات</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const continuous = monthlyContinuous(r.entry);
            return (
              <tr key={i}>
                <td className={cell}>{i + 1}</td>
                <td className={`${cell} text-right font-semibold`}>{r.name}</td>
                <td className={cell}>{r.entry?.discipline ?? ""}</td>
                <td className={cell}>{r.entry?.tools ?? ""}</td>
                <td className={cell}>{r.entry?.participation ?? ""}</td>
                <td className={cell}>{r.entry?.homework ?? ""}</td>
                <td className={`${cell} font-bold`}>{continuous ?? ""}</td>
                <td className={`${cell} text-right text-[10px]`}>{r.entry?.note ?? ""}</td>
              </tr>
            );
          })}
        </tbody>
        {filled > 0 ? (
          <tfoot>
            <tr className="border-t-2 border-black/70">
              <td colSpan={6} className={`${head} text-right`}>
                متوسط القسم في تقويم الشهر
              </td>
              <td className={`${head} bg-black/[0.08]`}>{classAvg ?? "—"}</td>
              <td className={head} />
            </tr>
          </tfoot>
        ) : null}
      </table>

      {/* التوقيعات */}
      <div className="mt-12 flex justify-between text-[11px] font-bold">
        <p>إمضاء الأستاذ(ة)</p>
        <p>إمضاء مدير(ة) المؤسسة</p>
      </div>
    </div>
  );
}
