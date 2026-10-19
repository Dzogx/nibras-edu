import Link from "next/link";

const S = {
  card: "rounded-2xl border border-sand-200 bg-white p-5 shadow-sm",
  h2: "mb-3 text-lg font-extrabold text-teal-900",
  p: "leading-8 text-sand-800",
  li: "mb-2 leading-7 text-sand-800",
  code: "rounded bg-sand-100 px-1.5 py-0.5 text-[0.85em] font-bold text-teal-900",
};

export const metadata = { title: "دليل الأستاذ — نبراس" };

export default function HelpPage() {
  return (
    <main dir="rtl" className="min-h-screen bg-sand-50 text-sand-900" style={{ fontFamily: '"Segoe UI","Noto Naskh Arabic",Tahoma,Arial,sans-serif' }}>
      <header className="border-b-2 border-teal-800 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-5">
          <div>
            <h1 className="text-2xl font-black text-teal-900">نبراس — دليل الأستاذ</h1>
            <p className="mt-1 text-sm text-sand-700">منصة الاجتماعيات للمعلم الجزائري · المقاربة بالكفاءات · وضعيات رسمية 144</p>
          </div>
          <Link href="/" className="rounded-xl border border-teal-700 px-4 py-2 text-sm font-bold text-teal-800 hover:bg-teal-50">
            دخول المنصة
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
        <nav className={S.card} aria-label="فهرس الدليل">
          <h2 className={S.h2}>الفهرس</h2>
          <ol className="list-decimal pr-5 text-sm leading-8 text-teal-800">
            <li><a href="#falsafa">فلسفة المنصة في فقرة</a></li>
            <li><a href="#cycle">دورتك اليومية في ست خطوات</a></li>
            <li><a href="#docs">وثائقك الرسمية</a></li>
            <li><a href="#export">التصدير: نهائي أم مسودة؟ ولماذا؟</a></li>
            <li><a href="#kb">قاعدة المعرفة: ماذا تعني وثوقها؟</a></li>
            <li><a href="#quota">الحصة، والأنترنت المنقطع، والنسخ الاحتياطي</a></li>
            <li><a href="#faq">أسئلة سريعة</a></li>
          </ol>
        </nav>

        <section id="falsafa" className={S.card}>
          <h2 className={S.h2}>1) فلسفة المنصة في فقرة</h2>
          <p className={S.p}>
            نبراس لا تكتب لك «نص ذكاء اصطناعي» لتلصقه: إنها تبني <b>حزمة تعليمية كاملة</b> حول وضعية التعلم الرسمية التي تدخلها
            (المستوى، المادة، المقطع، العنوان): مذكرة يومية بمراحل وأزمنة، بطاقة تعلم نشط، خريطة ذهنية، أنشطة، تقويمًا بشبكة
            تصحيح، وملخصًا بمفاهيم — كل مورد <b>محرر تفاعلي</b> قبل التصدير. الوضعيات الـ144 (36 مقطعًا × 4) مأخوذة من
            المخططات السنوية الرسمية، ومثراة من مذكرات الميدان موثقة السند: سند كل تعليمة ومضمونها المعرفي كما في مذكرة
            الأستاذ، لا كما يتخيله نموذج لغوي.
          </p>
        </section>

        <section id="cycle" className={S.card}>
          <h2 className={S.h2}>2) دورتك اليومية في ست خطوات</h2>
          <ol className="list-decimal pr-5">
            <li className={S.li}><b>إنشاء:</b> من «إنشاء مورد» تدخل ثلاثة حقول (مستوى/مادة/عنوان) وتقترح المنصة الباقي قابلًا للتعديل، ثم تولّد الحزمة.</li>
            <li className={S.li}><b>الوضعيات المشكلة:</b> تُصمَّم إبداعًا أصيلًا من سياق مذكرة الميدان (الافتراضي منذ 2026-10-02): المذكرة للاستئناس لا للنسخ، وكل حزمة تحمل وسمة <span className={S.code}>situationOrigin</span> تعلن مصدر وضعيتها (creative / memo / memo-fallback). اختر <span className={S.code}>situationOrigin: memo</span> في معلومات الدرس لاسترجاع نص المذكرة حرفيًا.</li>
            <li className={S.li}><b>تحرير:</b> كل مورد محرر كامل: مراحل، أزمنة، أسئلة، معايير، إعادة ترتيب، وتاريخ نسخ واسترجاع.</li>
            <li className={S.li}><b>تصدير:</b> PDF للطباعة (A4 بتنسيق رسمي RTL)، DOCX لوورد، PNG للخريطة، أو ZIP للحزمة كاملة.</li>
            <li className={S.li}><b>تقويم وتصحيح:</b> ورقات التقويم تُصحَّح عبر «مساعد التصحيح» (نص أو صورة الورقة)، فيُحفظ سجل التصحيح لكل تلميذ.</li>
            <li className={S.li}><b>معالجة:</b> من سجل التصحيح تُبنى <b>خطة معالجة بيداغوجية</b> تستهدف أضعف معيار فعلي عند تلاميذك — لا قالبًا عامًا.</li>
            <li className={S.li}><b>إثراء:</b> «تحدي» يولّد وضعية إثرائية للمتفوقين من درسك نفسه، و«اختبار الفصل» يبني امتحانًا من وضعيات المقطع الرسمية.</li>
          </ol>
        </section>

        <section id="docs" className={S.card}>
          <h2 className={S.h2}>3) وثائقك الرسمية</h2>
          <ul className="list-disc pr-5">
            <li className={S.li}><b>التوزيع السنوي</b> (<span className={S.code}>/schedule</span>): جدول الفصول والمقاعد بالساعات والأسابيع، مع ★ لوضعيات الإدماج الكلي والمجموع السنوي وتوقيعك وتأشير المفتش.</li>
            <li className={S.li}><b>ملف التفتيش</b> (<span className={S.code}>/inspection</span>): غلاف رسمي + فهرس الوضعيات + مذكراتك كاملة بترتيب المخطط + سجل التقويم + خانة تأشير المفتش، في وثيقة واحدة.</li>
            <li className={S.li}><b>اختبار الفصل</b> (<span className={S.code}>/exam-builder</span>): تختار الوضعيات وعناصر البرنامج ثم تُولَّد ورقة A4 المعتمدة. التواريخ والسندات تُراجع آليًا قبل الاعتماد. مفتاح الأستاذ (اختياري) يضم شبكة الإدماج الأربع — لا يُوزَّع على التلاميذ.</li>
            <li className={S.li}><b>دفتر التنقيط</b> (<span className={S.code}>/gradebook</span>) و<b>تحليلات الفصل</b> (<span className={S.code}>/analytics</span>): نقاط وحضور ومخططات، وتصدير Excel شامل RTL.</li>
            <li className={S.li}><b>الجدول الأسبوعي</b> (<span className={S.code}>/timetable</span>) و<b>يوم الأستاذ</b> (<span className={S.code}>/today</span>): حصصك وتذكيراتك الذكية في مكان واحد.</li>
          </ul>
        </section>

        <section id="export" className={S.card}>
          <h2 className={S.h2}>4) التصدير: نهائي أم مسودة؟ ولماذا؟</h2>
          <p className={S.p}>
            وثيقة لم تمر بمراجعة تُصدَّر <b>مسودة موسومة</b> لا وثيقة نهائية — حماية لتوقيعك أمام المفتش: بوابة التحقق تمنع
            التصدير النهائي حين تحمل الوثيقة قضية مفتوحة (مثل تعليمات أقل من اثنتين في بطاقة إدماج، أو مستوى بلوم غير مؤكد
            في تقويم). المراجعة أو اعتمادك الصريح («اعتماد») يفتحان التصدير النهائي. الموارد الموجودة تبقى قابلة للتحرير
            والطباعة دائمًا حتى لو بلغت حصة التوليد حدّها.
          </p>
        </section>

        <section id="kb" className={S.card}>
          <h2 className={S.h2}>5) قاعدة المعرفة: ماذا تعني وثوقها؟</h2>
          <ul className="list-disc pr-5">
            <li className={S.li}>كل وضعية من 144 تحمل: الوضعية المشكلة (الأم والجزئية)، السندات، التعليمات بسنداتها ومضامينها، المنتوج، الإدماج الجزئي، والمفاهيم — مستخرجة من مذكرات الميدان بتحقق مزدوج (نص + قراءة بصرية عند الفساد).</li>
            <li className={S.li}>الأرقام المصححة من مصادر موثوقة موثقة في تقارير الأدلة؛ وما فُقد في الأصل يبقى موسومًا «غير متوفر في المرجع» بلا اختلاق.</li>
            <li className={S.li}>بطاقات الإدماج الكلي لا تحمل حقل «إدماج جزئي» التزامًا بالتصميم الرسمي؛ سياقها يُطبع داخل خانة الوضعية الانطلاقية.</li>
          </ul>
        </section>

        <section id="quota" className={S.card}>
          <h2 className={S.h2}>6) الحصة، والأنترنت المنقطع، والنسخ الاحتياطي</h2>
          <ul className="list-disc pr-5">
            <li className={S.li}><b>الحصة:</b> 60 حزمة توليد شهريًا لكل أستاذ (تتجدد أول الشهر). توليد الموارد الفردية من دروسك القائمة (تقويم، معالجة، تحدي…) لا يستهلك الحصة.</li>
            <li className={S.li}><b>حساب جديد؟</b> التسجيل يتطلب تأكيد بريدك الإلكتروني برابط يصلك فورًا؛ حساباتكم القائمة لا تتأثر. رسائل التحقق محدودة بالساعة منعًا للإغراق — إن تأخرت رسالتك دقائق فأعد المحاولة.</li>
            <li className={S.li}><b>بلا أنترنت:</b> «حقيبة بلا أنترنت» (<span className={S.code}>/reserve</span>) تجهّز مواردك للعمل دون اتصال، والمنصة تعمل PWA كتطبيق مستقل على هاتفك.</li>
            <li className={S.li}><b>نسخك الاحتياطي:</b> من <span className={S.code}>/backup</span> تنزل بياناتك كاملة (دروس، دفاتر، تصحيحات) بملف واحد في أي لحظة.</li>
          </ul>
        </section>

        <section id="faq" className={S.card}>
          <h2 className={S.h2}>7) أسئلة سريعة</h2>
          <ul className="list-disc pr-5">
            <li className={S.li}><b>لماذا وثيقتي «مسودة»؟</b> لأنها تحمل قضية تحقق مفتوحة؛ راجعها أو اعتمدها صراحةً فيصبح التصدير نهائيًا.</li>
            <li className={S.li}><b>لماذا رفضت المنصة خطة معالجة؟</b> المعالجة تُبنى من تصحيحات محفوظة؛ صحّح ورقات قليلة أولًا بمساعد التصحيح.</li>
            <li className={S.li}><b>هل يعدل الذكاء الاصطناعي منائي رسميًا؟</b> لا: الحقول الرسمية (عناوين، مدد، كفاءات) لا تُمس؛ الإثراء يضيف خانات المذكرة فقط.</li>
            <li className={S.li}><b>أين بياناتي؟</b> في قاعدة بيانات محمية بسياسات صفية (RLS): لا يرى درسك إلا أنت، وقاعدة المعرفة وحدها قراءة عامة.</li>
            <li className={S.li}><b>نسخت خطأ؟</b> لكل مورد تاريخ نسخ واسترجاع من محرره.</li>
            <li className={S.li}><b>انقطعت الأنترنت وسط حصة؟</b> حقيبة الاحتياط وPWA يغطيان العرض والتصفح؛ التوليد الجديد ينتظر اتصالًا.</li>
          </ul>
        </section>

        <footer className="pb-10 pt-2 text-center text-xs text-sand-600">
          نبراس — مساعد أستاذ الاجتماعيات · الجزائر · هذا الدليل جزء من المنصة ويُحدَّث معها
        </footer>
      </div>
    </main>
  );
}
