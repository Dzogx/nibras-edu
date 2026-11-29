/* بنك تعريفات مقتبسة من كتب المذكرات الرسمية للمفاهيم التي تخلو منها قاعدة المعرفة */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const books = JSON.parse(readFileSync(resolve(process.cwd(), "docs/evidence/corpus-books.json"), "utf8")) as { level: string; text: string }[];
const map = JSON.parse(readFileSync(resolve(process.cwd(), "src/data/curriculum-map.json"), "utf8")) as Record<string, Record<string, { units: { situations: { concepts?: string[] }[] }[] }>>;

const norm = (s: string) => s.replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ");
const bank: Record<string, { definition: string; level: string }> = {};

const terms = new Set<string>();
for (const subjects of Object.values(map)) for (const sub of Object.values(subjects)) for (const u of sub.units) for (const s of u.situations) for (const c of s.concepts ?? []) terms.add(c.trim());

for (const term of terms) {
  const nt = norm(term);
  if (nt.length < 3) continue;
  for (const b of books) {
    const tb = norm(b.text);
    /* محاولتان: المصطلح كما هو مطبَّعًا، ثم بلا «ال» التعريف.
       بعض الكتب تكتب «آثار» و«الآثار» في موضعين مختلفين. */
    const ntNoAl = nt.replace(/^ال/, "");
    let i = tb.indexOf(nt);
    if (i < 0 && ntNoAl.length >= 3) i = tb.indexOf(ntNoAl);
    if (i < 0) continue;
    const matched = tb.startsWith(nt, i) ? nt : ntNoAl;
    /* جملة تحتوي المصطلح: من آخر فاصل قبله إلى أول فاصل بعده */
    let from = i; /* يُعاد ضبطه أدناه: البداية عند المصطلح نفسه */
    /* العيب (2026-10-17): كان القصّ عند i+150 بلا فحص لحدّ جملة أو كلمة،
       فانتهت 130 من 133 تعريفًا في وسط كلمة («…معاهده الت»). القاعدة الآن:
       نهاية الجملة أولًا، وإن لم توجد في المدى ننسحب إلى آخر حدّ كلمة. */
    /* البحث عن نهاية جملة يمتد إلى 320 حرفًا لأن جمل التعريف في الكتب
       المدرسية تطول؛ ثم يُقصّ الناتج عند 200 حرفًا على حدّ كلمة. */
    const SEARCH_LIMIT = 320;
    const to0 = Math.min(tb.length, i + nt.length + SEARCH_LIMIT);
    /* الخلل الثالث (2026-10-17): كانت النافذة تبدأ 90 حرفًا **قبل** المصطلح،
       فيُقتطع من منتصف جملة سابقة ويظهر فعلُ كفاءةٍ أو وصفُ وثيقة كأنه تعريف
       («يوظف الآثار بشكل منهجي…»، «وثائق تشكيلية عبارة عن…»). القاعدة الآن:
       التعريف يبدأ **بالمصطلح نفسه** ثم «:» أو «هو/هي»، أو يبدأ المصطلح
       الجملةَ بعد فاصل. لا شيء قبل المصطلح يدخل. */
    from = i;
    const afterTerm = tb.slice(i + matched.length, i + matched.length + 8);
    const sepMatch = /^\s*(?::|：|،|-|–|—)\s*/.exec(afterTerm);
    if (sepMatch) from = i; // المصطلح ثم فاصل: نبدأ منه
    /* النهاية: أول علامة جملة بعد المصطلح، وإلا أول فاصلة، وإلا آخر مسافة */
    const sentenceEnd = (() => {
      for (const mark of [".", "؟", "!"]) {
        const at = tb.indexOf(mark, i + matched.length);
        if (at > 0 && at < to0) return at + 1;
      }
      return -1;
    })();
    let to: number;
    if (sentenceEnd > 0) {
      to = sentenceEnd;
    } else {
      const clauseEnd = (() => {
        const at = tb.indexOf("،", i + matched.length);
        return at > 0 && at < to0 ? at : -1;
      })();
      if (clauseEnd > 0) {
        to = clauseEnd;
      } else {
        const raw = tb.slice(from, to0);
        const lastSpace = raw.lastIndexOf(" ");
        to = lastSpace > i + matched.length ? from + lastSpace : to0;
      }
    }
    const frag = tb.slice(from, to).replace(/\s+/g, " ").trim();
    /* محارف تالفة من استخراج PDF (ಋ ౫ಋ …) — تُرفض الجملة كلها لا تُنقّى:
       لا نعرف ما الحرف الأصلي، والتخمين في نص تربوي أسوأ من غيابه. */
    const hasCorrupt = /[\u0C80-\u0CFF\u0D00-\u0D7F\u0E00-\u0E7F]|\uFFFD/.test(frag);
    /* نهاية معلّقة: آخر كلمة وصلية أو شرطة مفتوحة = جملة بُترت */
    const danglingEnd = /(?:^|\s)(?:من|في|على|إلى|الي|عن|أن|ان|الذي|التي|ب|ل|و|ف)\s*$/.test(frag) || /[-–—]\s*$/.test(frag);
    /* جملة تشرح مفهومًا آخر (يظهر مفهوم آخر بعد المصطلح) ليست تعريفًا له */
    const otherConcept = /:\s*هو|:\s*هي|هي الفرق بين|هو التعارض بين/.test(frag.slice(nt.length + 4));
    const notDefinition = /المفاهيم الاساسيه|الكفاءه|كفاءات|وثائق|التعليمه|مؤشر|الوضعيه/.test(frag) || otherConcept;
    const bad = /المفاهيم الاساسيه|المفاهيم الأساسية/.test(frag) || (frag.match(/[-–—]/g) ?? []).length >= 3 || hasCorrupt || danglingEnd || notDefinition;
    /* العيب الثاني (2026-10-17): كان defLike يقبل «هو/هي» في أي موضع، فدخلت
       جملٌ من تصنيف الكفاءات («يوظف الآثار بشكل منهجي…») ووصفُ الوثائق
       («وثائق تشكيلية عبارة عن معالم أثرية…»)، وهي ليست تعريفات للمصطلح.
       القاعدة الجديدة: التعريف يبدأ بالمصطلح نفسه أو بصيغة تعريف متصلة به. */
    /* المقارنة بـ matched: قد يكون النص بلا «ال» */
    const fragHead = frag.slice(0, 60);
    const termFirst =
      fragHead.startsWith(matched) ||
      fragHead.startsWith("«" + nt) ||
      /* بعض الكتب تكتب المصطلح ثم نقطتين ثم التعريف */
      new RegExp("^" + nt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[:：]\\s*(?:هو|هي|هما)").test(frag);
    const explicitDef = /^(?:هو|هي|هما|يعني|يقصد|تطلق|يسمى|تسمى|يمثل|تمثل|تعرف|يعرف|عبارة عن|ذلك)\s/.test(
      frag.replace(new RegExp("^" + nt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[:،-]?\\s*"), ""),
    );
    const defLike = termFirst || explicitDef;
    /* جمل لا تُقبل تعريفًا حتى لو بدأت بالمصطلح */
    if (frag.length >= 25 && frag.includes(nt) && !bad && defLike) {
      /* سقف القراءة النهائي: 200 حرفًا على حدّ كلمة — لا قصّ في وسط كلمة */
      let out = frag;
      if (out.length > 200) {
        const cut = out.slice(0, 200);
        const sp = cut.lastIndexOf(" ");
        out = (sp > 60 ? cut.slice(0, sp) : cut).trim().replace(/[،-–—:]+$/, "").trim() + "…";
      }
      bank[term] = { definition: out, level: b.level };
      break;
    }
  }
}
/* الخلل الرابع (2026-10-17): كان السكربت يكتب concept-definitions.json
   بينما التطبيق يستورد concept-definitions.ts. فكان كل إصلاح في السكربت
   لا يصل إلى الإنتاج أبدًا، وظل الملف المستعمل يحمل النصوص المقطوعة.
   الآن يُكتب **الملف المستورد نفسه**. */
const tsSource = `/* تعريفات مقتبسة حرفيًا من كتب المذكرات الرسمية المودعة (docs/evidence/corpus-books.json)
 * بُنيت آليًا بسكربت build-concept-definitions — الاقتباس مصدره الكتاب لا اختلاق.
 * لا تُحرَّر يدويًا: أعِد تشغيل السكربت بعد أي تغيير في المصدر. */
export const CONCEPT_DEFINITIONS: Record<string, { definition: string; level: string }> = ${JSON.stringify(bank, null, 1)};
`;
writeFileSync(resolve(process.cwd(), "src/data/concept-definitions.ts"), tsSource);
/* نُبقي .json متوافقًا للقراءة الآلية ولأي مستهلك قديم */
writeFileSync(resolve(process.cwd(), "src/data/concept-definitions.json"), JSON.stringify(bank, null, 1));
console.log("تعريفات مقتبسة:", Object.keys(bank).length, "من", terms.size, "مفهومًا");
