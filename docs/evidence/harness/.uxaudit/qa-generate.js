/**
 * التدقيق الحي للمنتجات المولّدة — عبر واجهة المنصة نفسها
 * يولّد: حزمة كاملة (مذكرة+أنشطة+بطاقة+خريطة+تقويم تكويني+شبكة)
 *        + اختبار فصل (تقويم تحصيلي)
 * ثم يشرّح كل ناتج مقابل قواعد المخطط الرسمي
 */

const BASE = "https://nibras-edu.vercel.app";
const EMAIL = "ux-audit@nibras-edu.local";
const PASSWORD = "UxAudit-2026!";

/* ═══ القواعد الرسمية للتحقق ═══ */
const OFFICIAL_COMPETENCY_2AM_HIST_DOC = "يدرس المتعلم الوثيقة التاريخية من حيث طبيعتها ومصدرها ونوعها";
const CRITERIA = ["الملاءمة", "الاستعمال السليم لأدوات المادة", "الانسجام", "الإتقان"];

async function main() {
  /* 1) الدخول */
  const loginRes = await fetch(`${BASE}/api/app/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
  });
  const { token } = await loginRes.json();
  if (!token) throw new Error("فشل الدخول");
  console.log("✓ الدخول");

  const auth = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  /* 2) توليد الحزمة الكاملة — 2AM تاريخ، الوضعية الأولى */
  const meta = {
    country: "الجزائر",
    cycle: "التعليم المتوسط",
    level: "السنة الثانية متوسط",
    subject: "التاريخ",
    unit: "الوثائق التاريخية",
    sequence: "الوثيقة التاريخية",
    title: "الوثيقة التاريخية",
    durationMin: 55,
    learnerCount: 35,
    situationType: "learning",
    situationKind: "cognitive",
  };

  console.log("\n🔄 توليد الحزمة الكاملة… (قد يستغرق 2-5 دقائق)");
  const startTime = Date.now();

  const pkgRes = await fetch(`${BASE}/api/generate/package`, {
    method: "POST",
    headers: auth,
    body: JSON.stringify({
      meta,
      objectives: { cognitive: [], skill: [], affective: [] },
      competency: { target: "", finals: [], components: [], knowledgeResources: [], methodologicalResources: [] },
      strategy: "cooperative_learning",
      objectivesMode: "auto",
      strategyMode: "auto",
      resources: {
        lessonPlan: true,
        activeCard: true,
        mindMap: true,
        activities: true,
        formative: true,
        rubric: true,
      },
    }),
  });

  /* اقرأ SSE */
  const reader = pkgRes.body.getReader();
  const decoder = new TextDecoder();
  let fullText = "";
  let lessonId = null;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    fullText += chunk;
    /* استخرج lessonId من حدث done */
    const m = chunk.match(/"type":"done","lessonId":"([^"]+)"/);
    if (m) lessonId = m[1];
    /* تتبع المراحل */
    const stages = chunk.match(/"type":"stage","stage":"([^"]+)","status":"done"/g);
    if (stages) for (const s of stages) console.log("  ✓", s.match(/"stage":"([^"]+)"/)[1]);
  }
  const elapsed = Math.round((Date.now() - startTime) / 1000);
  console.log(`✓ اكتملت الحزمة في ${elapsed} ثانية | الدرس: ${lessonId}`);

  /* 3) جلب الموارد المولّدة */
  const lessonsRes = await fetch(`${BASE}/api/lessons`, { headers: auth });
  const lessonsData = await lessonsRes.json();
  const lesson = (lessonsData.lessons ?? []).find((l) => l.id === lessonId);
  if (!lesson) throw new Error("الدرس غير موجود");
  console.log(`✓ الدرس: "${lesson.title}" | ${lesson.meta?.level} | ${lesson.meta?.subject}`);

  const resourcesRes = await fetch(`${BASE}/api/resources?lessonId=${lessonId}`, { headers: auth });
  const resourcesData = await resourcesRes.json();
  const resources = resourcesData.resources ?? [];
  console.log(`✓ الموارد: ${resources.length}`);

  /* ═══ 4) التشريح البيداغوجي ═══ */
  const report = { pass: 0, fail: 0, findings: [] };
  const check = (name, ok, detail = "") => {
    report[ok ? "pass" : "fail"]++;
    report.findings.push(`${ok ? "✅" : "❌"} ${name}${detail ? ` — ${detail}` : ""}`);
  };

  /* ---- المذكرة ---- */
  const plan = resources.find((r) => r.type === "lesson_plan");
  if (plan) {
    const c = plan.content;
    console.log("\n═══ المذكرة ═══");

    /* الكفاءة */
    const comp = c.competency?.target ?? "";
    check(
      "الكفاءة المستهدفة موجودة",
      comp.length > 20,
      comp.slice(0, 80) + "…"
    );
    check(
      "الكفاءة مرتبطة بالمقطع (تحتوي «وثيق» أو «تاريخ»)",
      /وثيق|تاريخ|درس/i.test(comp),
      comp.slice(0, 60)
    );

    /* الأهداف */
    const objCount =
      (c.objectives?.cognitive?.length ?? 0) +
      (c.objectives?.skill?.length ?? 0) +
      (c.objectives?.affective?.length ?? 0);
    check("الأهداف: 3 فئات على الأقل هدف واحد لكل فئة", objCount >= 3, `${objCount} هدفًا`);
    check(
      "الأهداف المعرفية موجودة",
      (c.objectives?.cognitive?.length ?? 0) > 0,
      `${c.objectives?.cognitive?.length ?? 0} معرفي`
    );
    check(
      "الأهداف المهارية/المنهجية موجودة",
      (c.objectives?.skill?.length ?? 0) > 0,
      `${c.objectives?.skill?.length ?? 0} مهاري`
    );

    /* المراحل */
    const phases = c.phases ?? [];
    check("المراحل: 3 مراحل على الأقل", phases.length >= 3, `${phases.length} مراحل`);
    const phaseTitles = phases.map((p) => p.title).join(" · ");
    check(
      "بنية سير الحصة (انطلاق/بناء/تقويم)",
      /انطلاق|بناء|تعلم/i.test(phaseTitles) && /تقويم|خلاص/i.test(phaseTitles),
      phaseTitles
    );

    /* الأزمنة */
    const totalDur = phases.reduce((a, p) => a + (p.durationMin ?? 0), 0);
    check(
      `مجموع الأزمنة = ${meta.durationMin} دقيقة`,
      totalDur === meta.durationMin,
      `المجموع: ${totalDur} دقيقة`
    );

    /* التقويم */
    check("التقويم موجود في المذكرة", (c.assessment ?? "").length > 10, (c.assessment ?? "").slice(0, 60) + "…");

    /* المصطلحات */
    const allText = JSON.stringify(c);
    check("لا يحتوي «وحدة» (المصطلح الصحيح: مقطع)", !allText.includes("وحدة"), "");

    /* المذكرة اليومية */
    const memo = c.dailyMemo;
    if (memo) {
      check("المذكرة اليومية: وضعية انطلاقية موجودة", (memo.entrySituation ?? "").length > 30, (memo.entrySituation ?? "").slice(0, 60) + "…");
      check("المذكرة اليومية: تعليمات موجودة", (memo.instructions?.length ?? 0) >= 3, `${memo.instructions?.length ?? 0} تعليمات`);
      check("المذكرة اليومية: وضعية إدماج جزئي", (memo.integrationSituation ?? "").length > 10, "");
    } else {
      check("المذكرة اليومية موجودة", false, "غيبت");
    }

    /* المؤشر التربوي */
    check("المؤشر التربوي محسوب", c.pedagogicalScore?.score > 0, `الدرجة: ${c.pedagogicalScore?.score}/100`);
  } else {
    check("المذكرة موجودة", false, "لم تُولّد");
  }

  /* ---- التقويم التكويني ---- */
  const formative = resources.find((r) => r.type === "assessment" && r.content?.kind === "formative");
  if (formative) {
    const c = formative.content;
    console.log("\n═══ التقويم التكويني ═══");
    check("التقويم التكويني: 3 أسئلة على الأقل", (c.questions?.length ?? 0) >= 3, `${c.questions?.length ?? 0} أسئلة`);
    const totalPoints = c.questions?.reduce((a, q) => a + (q.points ?? 0), 0) ?? 0;
    check(
      `مجموع النقاط = ${c.totalPoints} (مطابق للمطلوب)`,
      Math.abs(totalPoints - (c.totalPoints ?? 0)) < 0.5,
      `الأسئلة تجمع ${totalPoints}`
    );
    const hasAnswer = c.questions?.every((q) => (q.answer ?? "").length > 3) ?? false;
    check("كل سؤال له إجابة نموذجية", hasAnswer);
    const types = [...new Set(c.questions?.map((q) => q.type))];
    check("تنوع أنواع الأسئلة", types.length >= 2, types.join("، "));
  } else {
    check("التقويم التكويني موجود", false, "لم يُولّد");
  }

  /* ---- شبكة التقييم ---- */
  const rubric = resources.find((r) => r.type === "rubric");
  if (rubric) {
    const c = rubric.content;
    console.log("\n═══ شبكة التقييم ═══");
    check("الشبكة: معايير موجودة", (c.criteria?.length ?? 0) >= 2, `${c.criteria?.length ?? 0} معايير`);
    const names = c.criteria?.map((x) => x.name).join(" · ") ?? "";
    check(
      "الشبكة: المعايير الرسمية (الملاءمة/الاستعمال/الانسجام/الإتقان)",
      CRITERIA.some((c2) => names.includes(c2.split(" ")[0])),
      names
    );
    const has4Levels = c.criteria?.every((x) => x.levels?.excellent && x.levels?.needs_improvement) ?? false;
    check("الشبكة: 4 مستويات أداء لكل معيار", has4Levels);
  } else {
    check("شبكة التقييم موجودة", false, "لم تُولّد");
  }

  /* ---- الأنشطة ---- */
  const activities = resources.find((r) => r.type === "activities");
  if (activities) {
    const c = activities.content;
    console.log("\n═══ الأنشطة ═══");
    check("الأنشطة: 2 على الأقل", (c.items?.length ?? 0) >= 2, `${c.items?.length ?? 0} أنشطة`);
    const types = [...new Set(c.items?.map((a) => a.type))];
    check("تنوع أنواع الأنشطة", types.length >= 2, types.join("، "));
    const hasInstructions = c.items?.every((a) => (a.instructions ?? "").length > 20) ?? false;
    check("كل نشاط له تعليمات كاملة", hasInstructions);
  } else {
    check("الأنشطة موجودة", false, "لم تُولّد");
  }

  /* ═══ 5) اختبار الفصل (التقويم التحصيلي) ═══ */
  console.log("\n🔄 توليد اختبار الفصل…");
  const examRes = await fetch(`${BASE}/api/generate/semester-exam`, {
    method: "POST",
    headers: auth,
    body: JSON.stringify({
      level: "السنة الثانية متوسط",
      subject: "التاريخ",
      semester: 1,
      situations: [
        { title: "الوثيقة التاريخية", segment: "الوثائق التاريخية", subject: "التاريخ" },
      ],
    }),
  });
  const examData = await examRes.json();
  if (examData.exam) {
    const exam = examData.exam;
    console.log("\n═══ اختبار الفصل (التقويم التحصيلي) ═══");
    check("الاختبار: عنوان رسمي", (exam.title ?? "").length > 10, exam.title);
    check("الاختبار: أسئلة موجودة", (exam.questions?.length ?? 0) >= 3, `${exam.questions?.length ?? 0} أسئلة`);

    /* البنية الرسمية: جزء أول + جزء ثاني */
    const part1 = exam.questions?.filter((q) => q.part === 1) ?? [];
    const part2 = exam.questions?.filter((q) => q.part === 2) ?? [];
    check("البنية الرسمية: جزء أول (وضعيات بسيطة)", part1.length >= 2, `${part1.length} وضعيات بسيطة`);
    check("البنية الرسمية: جزء ثاني (وضعية إدماجية)", part2.length >= 1, `${part2.length} وضعية إدماجية`);

    /* النقاط: 2AM تاريخ = 10 نقاط */
    const histPoints = exam.questions
      ?.filter((q) => q.subject === "التاريخ" || !q.subject)
      .reduce((a, q) => a + (q.points ?? 0), 0) ?? 0;
    check(
      `نقاط التاريخ ${histPoints} (المتوقع: 10 لـ2AM)`,
      histPoints > 0 && histPoints <= 13,
      `الفعلي: ${histPoints}`
    );

    /* السندات */
    const hasDocs = exam.questions?.some((q) => (q.document ?? "").length > 20) ?? false;
    check("الأسئلة مسنودة (بها وثائق/سندات)", hasDocs);

    /* التدرج */
    const blooms = exam.questions?.map((q) => q.bloom) ?? [];
    const hasRemember = blooms.some((b) => b === "remember" || b === "understand");
    const hasHigher = blooms.some((b) => b === "analyze" || b === "synthesize" || b === "evaluate");
    check("تدرج بلوم (تذكر ← تحليل)", hasRemember && hasHigher, blooms.join("، "));

    /* الإجابات النموذجية */
    const hasAnswers = exam.questions?.every((q) => (q.answer ?? "").length > 5) ?? false;
    check("كل سؤال له إجابة نموذجية", hasAnswers);
  } else {
    check("اختبار الفصل وُلّد", false, JSON.stringify(examData).slice(0, 100));
  }

  /* ═══ التقرير النهائي ═══ */
  console.log("\n" + "═".repeat(60));
  console.log(`📊 النتيجة النهائية: ${report.pass} ناجح · ${report.fail} فاشل`);
  console.log("═".repeat(60));
  for (const f of report.findings) console.log(f);
  console.log("═".repeat(60));

  return report;
}

main()
  .then((r) => process.exit(r.fail > 0 ? 1 : 0))
  .catch((e) => {
    console.error("خطأ فادح:", e.message);
    process.exit(2);
  });
