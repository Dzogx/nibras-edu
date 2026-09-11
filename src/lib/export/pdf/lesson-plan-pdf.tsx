import path from "path";
import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
} from "@react-pdf/renderer";
import type { LessonPlanContent } from "@/schemas/lesson";

/* ============================================================
 * تصدير PDF — عربي RTL بالكامل عبر @react-pdf/renderer
 * يعمل خادميًا على Vercel serverless مع خط Cairo مضمّن
 * ============================================================ */

// تسجيل الخطوط مرة واحدة (مسارات الملفات من public/)
const FONTS_DIR = path.join(process.cwd(), "public", "fonts");
Font.register({
  family: "Cairo",
  fonts: [
    { src: path.join(FONTS_DIR, "Cairo-400.ttf"), fontWeight: 400 },
    { src: path.join(FONTS_DIR, "Cairo-700.ttf"), fontWeight: 700 },
  ],
});

const BRAND = "#0d9488";
const INK = "#12302b";
const MUTED = "#5c6b7a";
const LIGHT = "#e6f5f3";

const s = StyleSheet.create({
  page: {
    fontFamily: "Cairo",
    fontSize: 10,
    color: INK,
    padding: 36,
    direction: "rtl",
    backgroundColor: "#ffffff",
  },

  // ── الترويسة ──
  header: {
    alignItems: "center",
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: BRAND,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: 700,
    color: BRAND,
  },
  headerSub: {
    fontSize: 9,
    color: MUTED,
    marginTop: 2,
  },

  // ── جدول المعلومات ──
  infoRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  infoLabel: {
    width: "18%",
    backgroundColor: LIGHT,
    padding: 4,
    fontSize: 9,
    fontWeight: 700,
    color: BRAND,
    borderRadius: 3,
    marginLeft: 4,
  },
  infoValue: {
    flex: 1,
    padding: 4,
    fontSize: 9,
    color: INK,
  },

  // ── العناوين ──
  section: {
    fontSize: 12,
    fontWeight: 700,
    color: BRAND,
    marginTop: 16,
    marginBottom: 6,
    paddingBottom: 3,
    borderBottomWidth: 1,
    borderBottomColor: "#e7e0cf",
  },

  // ── النصوص ──
  body: {
    fontSize: 10,
    lineHeight: 1.8,
    color: INK,
    marginBottom: 4,
  },
  muted: {
    fontSize: 9,
    color: MUTED,
    lineHeight: 1.6,
  },

  // ── بطاقة الوضعية ──
  situation: {
    backgroundColor: "#fdfaf3",
    borderWidth: 1,
    borderColor: "#f3d9a4",
    borderRadius: 6,
    padding: 10,
    marginBottom: 8,
  },

  // ── جدول المراحل ──
  phaseRow: {
    flexDirection: "row",
    marginBottom: 6,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  phaseNum: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: BRAND,
    color: "#ffffff",
    fontSize: 9,
    fontWeight: 700,
    textAlign: "center",
    paddingTop: 4,
    marginLeft: 6,
  },
  phaseBody: {
    flex: 1,
  },
  phaseTitle: {
    fontSize: 10,
    fontWeight: 700,
    color: INK,
  },
  phaseDesc: {
    fontSize: 9,
    color: MUTED,
    lineHeight: 1.5,
  },
  phaseTime: {
    fontSize: 8,
    color: BRAND,
    fontWeight: 700,
  },

  // ── التذييل ──
  footer: {
    position: "absolute",
    bottom: 24,
    left: 36,
    right: 36,
    textAlign: "center",
    fontSize: 7,
    color: "#9db0c4",
    borderTopWidth: 1,
    borderTopColor: "#e7e0cf",
    paddingTop: 6,
  },
});

/** وثيقة مذكرة الدرس — PDF جاهز للطبع */
export function LessonPlanPdf({ plan }: { plan: LessonPlanContent }) {
  const m = plan.meta;
  return (
    <Document>
      <Page size="A4" style={s.page}>
        {/* الترويسة */}
        <View style={s.header} fixed>
          <Text style={s.headerTitle}>
            {m.subject} — {m.level}
          </Text>
          <Text style={s.headerSub}>
            {m.unit} · {m.title} · {m.durationMin} دقيقة
          </Text>
        </View>

        {/* المعلومات العامة */}
        <View style={s.infoRow}>
          <Text style={s.infoLabel}>الكفاءة</Text>
          <Text style={s.infoValue}>{plan.competency.target}</Text>
        </View>
        <View style={s.infoRow}>
          <Text style={s.infoLabel}>الهدف</Text>
          <Text style={s.infoValue}>
            {plan.objectives.cognitive[0]?.text ?? "—"}
          </Text>
        </View>

        {/* بطاقة الوضعية */}
        {plan.dailyMemo?.entrySituation ? (
          <View>
            <Text style={s.section}>بطاقة الوضعية</Text>
            <View style={s.situation}>
              <Text style={s.body}>{plan.dailyMemo.entrySituation}</Text>
            </View>
          </View>
        ) : null}

        {/* السير البيداغوجي */}
        <Text style={s.section}>السير البيداغوجي ({m.durationMin} د)</Text>
        {plan.phases.map((p, i) => (
          <View key={i} style={s.phaseRow} wrap={false}>
            <Text style={s.phaseNum}>{i + 1}</Text>
            <View style={s.phaseBody}>
              <Text style={s.phaseTitle}>
                {p.title} <Text style={s.phaseTime}>({p.durationMin} د)</Text>
              </Text>
              <Text style={s.phaseDesc}>
                {[p.teacherRole, p.learnerRole, p.activity].filter(Boolean).join(" — ")}
              </Text>
            </View>
          </View>
        ))}

        {/* التقويم */}
        {plan.assessment ? (
          <View>
            <Text style={s.section}>التقويم</Text>
            <Text style={s.body}>{String(plan.assessment)}</Text>
          </View>
        ) : null}

        {/* تذييل */}
        <Text style={s.footer} fixed>
          أُنشئ بواسطة منصة نبراس التعليمية — nibras-edu.vercel.app
        </Text>
      </Page>
    </Document>
  );
}

/** تحويل الوثيقة إلى Buffer قابل للإرسال */
export async function renderPdf(plan: LessonPlanContent): Promise<Buffer> {
  const { renderToBuffer } = await import("@react-pdf/renderer");
  return await renderToBuffer(<LessonPlanPdf plan={plan} />);
}
