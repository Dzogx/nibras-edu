# 📊 دفتر التنقيط — نقاط الفروض والتقويم المستمر

> بديل «كشف التنقيط» القديم: دفتر ورقي رقمي بسيط، لكل قسم وفصل، فيه نقاط **الفروض**
> ونقاط **التقويم المستمر** فقط — والمعدل يُحسب تلقائيًا.

---

## 1️⃣ خطوة واحدة قبل أول استعمال (تشغيل السكربت)

دفتر التنقيط يحتاج جدولًا جديدًا في قاعدة بيانات Supabase. **مرة واحدة فقط:**

1. افتح [supabase.com](https://supabase.com) وسجّل الدخول.
2. افتح مشروعك (نفس الذي ربطته بنبراس).
3. من القائمة الجانبية اضغط **SQL Editor**.
4. اضغط **New query**.
5. الصق السكربت التالي كاملًا ثم اضغط **Run**:

```sql
create table if not exists public.gradebooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  class_name text not null default '',
  level text not null default '4AM',
  semester int not null default 1 check (semester in (1, 2, 3)),
  content jsonb not null default '{"columns":[],"students":[]}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gradebooks_user_idx
  on public.gradebooks (user_id, updated_at desc);
alter table public.gradebooks enable row level security;
drop policy if exists "gradebooks_select_own" on public.gradebooks;
create policy "gradebooks_select_own" on public.gradebooks
  for select using (auth.uid() = user_id);
drop policy if exists "gradebooks_insert_own" on public.gradebooks;
create policy "gradebooks_insert_own" on public.gradebooks
  for insert with check (auth.uid() = user_id);
drop policy if exists "gradebooks_update_own" on public.gradebooks;
create policy "gradebooks_update_own" on public.gradebooks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "gradebooks_delete_own" on public.gradebooks;
create policy "gradebooks_delete_own" on public.gradebooks
  for delete using (auth.uid() = user_id);
```

> 💡 إن فتحت صفحة الدفتر قبل تشغيل السكربت ستظهر لك نفس الخطوات مع زر «نسخ السكربت» —
> انسخ منها مباشرة.

---

## 2️⃣ الاستعمال اليومي

### إنشاء دفتر قسم
من القائمة الجانبية: **دفتر التنقيط ← دفتر قسم جديد**:
- **القسم**: مثال `4/1` أو `1/2`
- **المستوى**: من الأولى إلى الرابعة متوسط
- **الفصل**: الأول / الثاني / الثالث

يُنشأ الدفتر جاهزًا بثلاثة أعمدة: **التقويم المستمر + الفرض الأول + الفرض الثاني**.

### إدخال التلاميذ
- **فرادى**: اكتب الاسم واضغط Enter.
- **دفعة واحدة**: افتح «لصق قائمة التلاميذ» والصق القائمة (سطر لكل تلميذ) —
  تُزال الأرقام التلقائية (مثل `1. محمد`) ويُتجاهل المكرر.

### إدخال النقاط
- انقر الخانة واكتب النقطة من 20 (بربع نقطة: 12.25 مثلًا) ثم Enter.
- امسح الخانة لحذف النقطة.
- **الحفظ تلقائي** (مؤشر «محفوظ ✓» أعلى الصفحة).

### الأعمدة
- **＋ فرض** / **＋ تقويم مستمر**: إضافة عمود جديد (الفرض الثالث، التقويم المستمر 2…).
- انقر عنوان العمود لتعديله (مثال: «فرض 12 نوفمبر»).
- × لحذف عمود أو تلميذ.

### المعدلات (تُحسب فورًا)
| العمود | المعنى |
|---|---|
| م. التقويم | معدل نقاط أعمدة التقويم المستمر |
| م. الفروض | معدل نقاط الفروض |
| **المعدل** | **(معدل الفروض + معدل التقويم المستمر) ÷ 2** |
| معدل القسم | أسفل الجدول لكل عمود ولكل معدل |

### من مساعد التصحيح (تلقائي)
بعد تصحيح ورقة تلميذ في **مساعد التصحيح**، ستظهر في بطاقة النتيجة خانة
**«سجّل النقطة في دفتر التنقيط»**: اختر القسم ونوع النقطة (فرض/تقويم مستمر) واضغط
**تسجيل** — تُحوَّل العلامة تلقائيًا إلى سلم 20 وتُوضع في أول عمود فارغ من نفس النوع.

### الطباعة الرسمية
زر **«طباعة الورقة الرسمية»** يفتح ورقة A4 أفقيًا بخط أميري:
الترويسة الرسمية + القسم والمستوى والفصل + الجدول كاملًا + معدل القسم + توقيع الأستاذ
وتأشير المفتش. اختر «حفظ PDF» من نافذة الطباعة.

---

## أسئلة شائعة

**أين تُحفظ النقاط؟** في Supabase داخل جدول `gradebooks` (صف لكل قسم/فصل) —
بياناتك خاصة بك وحدها (RLS).

**هل يتغير الدفتر بين الدروس؟** لا — الدفتر مرتبط بالقسم والفصل لا بالدرس،
فتجد نقاط الفصل كاملة مهما تنقلت بين دروسك.

**تلميذ ليس له نقاط فرض؟** معدله = معدل تقويمه المستمر حتى تدخل الفروض.
