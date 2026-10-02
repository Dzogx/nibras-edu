# Teacher Journey Proof — نبراس v1.0 (2026-10-02)

**السؤال المركزي:** هل يحوّل نبراس معرفة الأستاذ وممارسته إلى ذاكرة تشغيلية وسير عمل مستمر، أم مولد وثائق مرتبط بقاعدة؟
**منهج:** الكود الحالي والقاعدة الحالية فقط؛ لا ميزات جديدة؛ كل ادعاء مصنّف؛ المعطيات اختبارية معزولة؛ الجلسات جديدة في كل مرحلة حساسة.
**أدوات الاختبار (موثقة، خارج منطق المنتج):** معلمون اختباريون مؤكَّدون إداريًا (حارس تسجيل المنصة سليم ومقصود)؛ حقن `lesson.meta.corrections` بصيغة السجل الموحد الذي يكتبه منتج نفسه (`/api/correct`)؛ لا تعديل منطق منتج. إذا اختلف مخزن عن المتوقع سُجّل اكتشافًا لا التفافًا (اكتشاف: التشخيص يقرأ `lesson.meta.corrections` لا جدول `corrections` — P4.3 «المصدر الموحد»).

## المعلم الاختباري وحالته الأولية
- TEST_TEACHER_VALUE_PROOF_001 = `vp001-1790942764883@nibras-edu.dz` · user_id `0a3a568e…`
- Baseline قبل أي توليد: api_lessons=0 · db_lessons=0 · db_corrections=0 (مطبوع حيًا).

## TEST A — SOURCE → LESSON 🟢 LIVE PROVEN (بعلاقة مفتاح مخزون، لا FK)
- S001: `curriculum_situations e0fbc017-145c-4d1e-bd10-593b4a4be0fe` («سلطات الدولة الجزائرية»، source_ref «مذكرة رقم 02 — عبدالحميد»، verified_from مخزون).
- L001: `lessons 66169469-b0a0-4633-b4ad-d43a664f2192` · owner `0a3a568e` · meta[level=السنة الأولى متوسط|subject=التربية المدنية|unit=3|title=سلطات الدولة الجزائرية] = مفتاح S001 الرباعي حرفيًا.
- العلاقة المخزونة: meta quadruple + source_ref/verified_from في صف المصدر. **لا عمود FK situation_id** — يُعلن صراحة: العلاقة بمفتاح رباعي مخزون قابل للحل حتميًا، لا بتشابه نصي.

## TEST B — LESSON → ASSESSMENT + سلبي التسرب 🟢 LIVE PROVEN
- A001 `assessments 89c81cb6…` → lesson_id=L001؛ A002 `9bc54857…` → L002 (S002 `8bf0d380…`).
- 8 أسئلة لكل تقويم؛ **تطابق حرفي بين أسئلة S001 وS002 = 0**؛ كل تقويم يحمل سياق وضعيته («السلطات» مقابل «الحاكم»). لا cache ولا prompt ثابت.

## TEST C — RESULTS معلومة مسبقًا 🟢 LIVE PROVEN (بيانات اختبارية بمعايير المنتج الفعلية)
- المعايير الفعلية: relevanceScore/toolsScore/coherenceScore/masteryScore (`class-diagnosis.ts`).
- Dataset A (5 تلاميذ VP-T1..5): relevance 4,4,3,4,4 · **tools 1,0,1,0,1** · coherence 3,3,2,3,2 · mastery 3,4,3,4,3.
- محفوظ في: جدول `corrections` (2a3dd1bd,78cc4283,551ed852,363495c0,8ede80c6) + `lesson.meta.corrections` (المصدر الموحد).

## TEST D — RESULTS → DIAGNOSIS 🟢 LIVE PROVEN (حسابيًا، جلسة جديدة)
- جلسة جديدة؛ طلب `{lessonId}` فقط؛ خرج: weakest=`الاستعمال السليم لأدوات المادة` weakCount=1.
- snapshot.criteriaAvgs المخزونة في مورد المعالجة = **3.8 / 0.6 / 2.6 / 3.4 = حسابي اليدوي حرفيًا** → weakest خرج من الأرقام لا من prompt.
- diagnosis_id كي مستقل: **لا يوجد**؛ التشخيص كائن محسوب (حتمي) ولقطته تُخزن داخل مورد المعالجة (remediationMeta) — 🟠 PARTIAL كيانيًا، 🟢 حسابيًا.

## TEST E — DIAGNOSIS → REMEDIATION 🟢 LIVE PROVEN
- RM-A `lesson_plans(kind=remediation) 088aad8f…` · teacher `0a3a568e` · snapshot.assessmentId=A001 · المحتوى يستهدف المعيار المحسوب («أدوات المادة») ويحمل assessmentId اللقطة. العلاقة بيانات فعلية (snapshot) لا ذكر نصي فقط.

## TEST F — COUNTERFACTUAL 🟢 LIVE PROVEN
- Dataset B (قلب الضعف إلى relevance): جلسة جديدة → weakest=`الوجاهة (فهم التعليمة)`؛ avgs=0.6/4/2.6/3.4 (معكوسة حرفيًا)؛ RM-B `1da7c1fc…` يستهدفها. تغيّر الهدف بتغيّر البيانات = المعالجة driven by student data.

## TEST G — NEXT LESSON ⚪ NOT IMPLEMENTED (بصراحة)
- جلسة جديدة «حضّر الحصة التالية»: L003 `f3aa13d0…` تولّد بلا أي رابط أبوي: لا parent_id، لا follows، ولا حقن التشخيص السابق في محتوى الحصة (كلمة «معالجة» قالب مراحل وليست ذاكرة — قورنت بدريس معلم بلا تصحيحات). TeacherContext يُحقن في prompt بالكود (`lesson-plan.ts:113`) لكنه غير ملاحظ في المخرج → لا يُدّعى.

## TEST H — TEACHER ISOLATION 🟢 LIVE PROVEN (DB+API+RLS+output)
- vpA (tools ضعيف) → weakest tools؛ vpB (relevance ضعيف) → weakest relevance.
- RLS: A→درس B = **404**؛ قائمة A ترى درسه وحده؛ لا تصحيح يعبر. التسريب = صفر.

## TEST I — SOURCE PROVENANCE 🟠 PARTIAL
- sentinel `SOURCE_SENTINEL_VALUE_PROOF_8472` في `meta.regionNotes` → حاضر في محتوى الحصة المولدة **ومخزون في lessons.meta** (source→lesson مثبت بمعرّف الصف).
- لم يتابع Sentinel إلى assessment/generated doc (لا يحمله التقويم) → السلسلة الكاملة source→…→doc بالـsentinel غير مثبتة؛ بالعلاقات: مصدر→وضعية→حصة→تقويم مثبتة في A/B بمفاتيح مخزونة.

## TEST J — EXPORT GATE 🟢 LIVE PROVEN (دورة كاملة)
- نهائي قبل الاعتماد **403** بقضايا صريحة → مسودة **200** موسومة داخل الـDOCX → اعتماد الأستاذ عبر مسار الحفظ الرسمي `PATCH /api/resources/assessment/{id}` **200** → نهائي بعده **200**. الفرق مثبت حيًا 403→200.

## TEST K — AI FALLBACK 🟠 PARTIAL
- المحرك المحلي القاعدي حي بدون AI: `/api/demo/memo` **200** 🟢.
- فشل مزود مُتحكَّم به → مراقبة الانتقال: **⚪ NOT PROVEN** (يتطلب تعديل بيئة/مفاتيح — ممنوع بقواعد المهمة).

## TEST L — AI IS NOT THE MEMORY 🟢 LIVE PROVEN
- كل عمليات D/E/F جرت في جلسات جديدة بكعكات جديدة وبأجسام بلا أي بيانات نتائج؛ المصدر = `lesson.meta.corrections` + `corrections` (persistent).
- درس بلا تصحيحات → معالجة **400** (لا تصنيع من سياق محادثة). ذاكرة المحادثة غير مستخدمة بنيويًا.

## TRACE الكامل (العقد الموجودة فعليًا فقط)
SOURCE `curriculum_situations e0fbc017` (source_ref مذكرة 02) · public · enriched
↓ (مفتاح رباعي مخزون في meta)
SITUATION S001 = e0fbc017 · 1AM/مدنية/م3/و2
↓
LESSON L001 `lessons 66169469` · teacher 0a3a568e · 2026-10-02T12:08Z · parent=— · status active
↓ (assessments.lesson_id)
ASSESSMENT A001 `assessments 89c81cb6` · teacher 0a3a568e · parent=L001
↓ (corrections.assessment_id + meta.corrections)
RESULTS R001..R005 `corrections 2a3dd1bd…` · teacher 0a3a568e · parent=A001 · dataset A ثم B
↓ (buildClassDiagnosis حتمي)
DIAGNOSIS D001 = لقطة داخل RM-A · weakest=A:toolsScore(0.6) / B:relevanceScore(0.6) · avgs مطابقة للحساب
↓
REMEDIATION RM-A `lesson_plans 088aad8f`(tools) · RM-B `1da7c1fc`(relevance) · teacher 0a3a568e · parent=L001+A001 عبر اللقطة
✗ NEXT LESSON L003 `f3aa13d0`: مولّد بجلسة جديدة **بلا حافة follows** — العقدة توجد، العلاقة لا (NOT IMPLEMENTED).


## MUTATION TEST 2 — REMEDIATION → NEXT LESSON (اختبار الخبير الحاسم) ⚪ NOT IMPLEMENTED (إثبات غياب سلوكي)
- **الحالة A:** Dataset A (tools الأضعح) → جلسة جديدة → تشخيص/معالجة: weakest=`الاستعمال السليم لأدوات المادة` → طلب «الحصة التالية» (توليد جديد بنفس القسم): المحتوى **لا يذكر** المعيار الأضعف (false/false)، الاستراتيجية جيكسو.
- **الحالة B:** قلب البيانات (relevance الأضعح) → جلسة جديدة → weakest=`الوجاهة (فهم التعليمة)` → حصة تالية جديدة: المحتوى **لا يذكر** الوجاهة ولا أدوات المادة (false/false)، الاستراتيجية جيكسو.
- **الحكم:** محتوى الحصة التالية لا يتغير تبعًا لتغير المعيار الأضعح → لا حلقة سلوكية REMEDIATION→NEXT LESSON في v1.0.
- **مثلث دليل الغياب:** (1) كود: `teacherContextPromptSection` (teacher-context.ts:374) لا يحتوي أي سطر تصحيح/تشخيص/معالجة/معيار — الحقن المستقبلي مستحيل بنيويًا؛ (2) TEST G سابقًا؛ (3) هذا الاختبار التفاضلي الحي. لا يُكتفى بوجود علاقة في قاعدة البيانات ولا يُدّعى ما لم يُقَس.

## ازدواجية التخزين — تصريح صارم وقاعدة مصدر (ملاحظة الخبير معتمدة)
- **المصدر التشغيلي للتشخيص = `lesson.meta.corrections` وحده** (P4.3 المصدر الموحد؛ `buildClassDiagnosis` يقرأ منه).
- **جدول `corrections` ليس مصدر الخوارزمية**؛ دوره فهرس بحث عبر الدروس (تعليق المسار: «المصدر يبقى lesson.meta.corrections؛ الجدول للبحث عبر الدروس») — كاتبهما معًا مسار `/api/correct` وحده.
- **خطر الانحراف (divergence) معلوم ومعلن:** أي كاتب خارج مسار التصحيح الرسمي (كما فعلت أداة الاختبار هذه عن قصد) يكسر التطابق دون أن تلاحظه الخوارزمية. القاعدة الموصى بها للمرحلة القادمة: كاتب واحد (correct route)، قارئ تشخيص واحد (meta)، وفحص parity دوري بين المخزنين يُضاف إلى kb-lint — **توصية لا تنفيذ** (لا ميزات جديدة في هذا النطاق).


## إغلاق الحلقة Remediation → Next Lesson (تنفيذ 2026-10-02 بعد حكم الخبير) — 🟢 LIVE PROVEN
**البناء الحدّي (بلا ميزات جانبية):** كيان تشخيص مستقل `lesson_plans.kind=diagnosis`؛ `remediationMeta.diagnosisId` يربط المعالجة به؛ الحصة التالية تقرأ آخر معالجة/تشخيص للقسم من المخزن الدائم (`loadClassContinuity`) وتحمل `content.continuity` بالمعرّفات + هدف تعزيز حتمي باسم المعيار الأضعف + حقن الذاكرة في المطالبة. لا شيء من تاريخ المحادثة.
**السلسلة A (Dataset A: tools الأضعح):** R `2249f901` → D `8d49e70a` (D داخل R ✓، A001 داخل D ✓) → LN_A `05e094e6` يحمل continuity.prevRemediationId=R_A وprevDiagnosisId=D_A وweakestCriterion=«الاستعمال السليم لأدوات المادة» وهدف تعزيز يذكره.
**السلسلة B (Dataset B: relevance الأضعف):** R `79227b15` → D `77b72a41` → LN_B `1b11529a` يحمل معرّفات B و«الوجاهة (فهم التعليمة)»؛ LN_B لا يذكر معيار A → **Mutation Test 2 PASS باختلاف جوهري قابل للإرجاع**.
**Session Independence:** كل عقدة بجلسة جديدة وكعكات جديدة وبأجسام بلا بيانات؛ المصدر = صفوف DB (المعرّفات مطابقة) — 🟢.
**Teacher Isolation على الحلقة:** معلمان X/Y بسلسلتين متكاملتين؛ continuity كل حصة تالية يشير لمعالجة معلمه فقط؛ X→حصة Y = 404 (RLS) — 🟢.
**Regression:** السويت الكاملة 1088/0 بعد مواءمة ثلاثة اختبارات مع حالتين مقررتين (قيم 1ج + قائمة الحرس للإبداع) موثقة commit منفصل؛ بوابة الإصدار خضراء؛ seed-parity انحراف 0؛ الإنتاج على sha الكود المختبر 1e82c30.
**إذن يُقال الآن، وبالبيانات لا بالتسويق:** الدورة التربوية مغلقة ومثبتة من SOURCE حتى NEXT LESSON.
## الجدول الختامي الواحد
| Capability | Live test | Evidence | Result | Confidence |
|---|---|---|---|---|
| Source → Lesson | توليد حي + قراءة DB | meta quadruple = مفتاح S001 + source_ref | 🟢 PASS (مفتاح مخزون، لا FK) | عالية |
| Lesson → Assessment | تقويمان لوضعيتين | assessments.lesson_id + صفر تسرب أسئلة | 🟢 PASS | عالية |
| Assessment → Results | 5 تصحيحات بمعايير المنتج | corrections + meta.corrections ids | 🟢 PASS | عالية |
| Results → Diagnosis | جلسة جديدة body={lessonId} | avgs الخادم = الحساب اليدوي حرفيًا | 🟢 PASS (كي التشخيص لقطة لا جدول: 🟠) | عالية |
| Diagnosis → Remediation | لقطة snapshot داخل المورد | RM-A يستهدف المحسوب ويحمل assessmentId | 🟢 PASS | عالية |
| Counterfactual remediation | قلب Dataset A→B | weakest.tools→relevance وRM-B يتبع | 🟢 PASS | عالية |
| New-session continuity | جلسات جديدة لكل مرحلة | بيانات من DB لا محادثة؛ L بلا تصحيحات=400 | 🟢 PASS (ذاكرة تشغيلية) | عالية |
| Next-lesson relation | طلب «الحصة التالية» | لا parent_id ولا حقن ملاحظ | ⚪ NOT IMPLEMENTED | مؤكدة |
| Mutation Test 2 (Remediation→Next Lesson) | حالتان تفاضليتان A/B بجلسات جديدة | continuity ids + هدف التعزيز ينقلبان مع البيانات | 🟢 PASS (بعد إغلاق الحلقة) | عالية |
| Remediation → Next Lesson (provenance) | توليد حصة تالية بجلسة جديدة | content.continuity = R/D/A ids من المخزن | 🟢 PASS | عالية |
| Teacher isolation | معلمان بنفس الوضعية | RLS 404 + weaks مختلفة + لا عبور | 🟢 PASS | عالية |
| Source provenance | sentinel في regionNotes | حاضر بالمحتوى ومخزون بالmeta؛ لا يكمل للتقويم | 🟠 PARTIAL | متوسطة |
| Export gate | 403→مسودة→اعتماد→200 | دورة كاملة على معلم معزول | 🟢 PASS | عالية |
| AI fallback | demo محلي حي 200 | فشل مزود مُتحكَّم به غير قابل للاختبار بلا تعديل بيئة | 🟠 PARTIAL / ⚪ للفشل المُتحكم | عالية/مؤكدة |

## الخلاصة الإلزامية (بصياغة الخبير المحكم المعتمدة)
**YES** — أثبت الاختبار الحي أن نبراس يتجاوز نموذج «مولّد الوثائق المرتبط بقاعدة معرفة»؛ إذ يحافظ على حالة تعليمية مستمرة تشمل الحصة والتقويم ونتائج المتعلمين والتشخيص والمعالجة عبر جلسات مستقلة. **وبتنفيذ 2026-10-02 أُغلقت الحلقة الأخيرة Remediation → Next Lesson وأُثبتت بالمعرّفات والـprovenance وMutation Test 2 واستقلال الجلسات وعزل المعلمين** — الدورة التربوية مغلقة ومقيسة من SOURCE حتى NEXT LESSON.
قيمة نبراس المثبتة ليست «رفع المذكرة إلى نبراس بدل ChatGPT»، بل: **ما ينتجه الأستاذ اليوم يصبح حالة تشغيلية يعتمد عليها ما ينتجه غدًا.** الفروق المثبتة حيًا فقط:
1) **ذاكرة تشغيلية دائمة**: تصحيحات/لقطات/معالجات تبقى عبر جلسات جديدة وتسترجعها المنصة بدون أي سياق محادثة (D/E/F/L).
2) **سير عمل بياناتي مغلق**: نتائج→تشخيص محسوب→معالجة تستهدف المحسوب، وينقلب الهدف بانقلاب البيانات (F).
3) **عزل معلمين على مستوى RLS/API/DB/مخرج** (H).
4) **بوابة تصدير تعتمد المراجعة/الاعتماد** بدورة 403→مسودة→200 (J).
5) **مصدر رسمي مخزون بمفاتيح ومراجع** يغذي التوليد بلا إعادة تزويد (A/B/I جزئيًا).
**الحدود المعلنة:** لا علاقة «حصة تالية» مخزونة (G ⚪)، ولا إثبات حي لانتقال مزود فاشل (K ⚪)، وكي التشخيص لقطة داخل المعالجة لا جدول مستقل (D 🟠)، وسلسلة الـsentinel لا تبلغ التقويم (I 🟠).
