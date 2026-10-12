# R4 طور 2 — دليل التشغيل (هجرة 0012 + التحقق + التراجع)

**ما يُضاف:** جدولا `institution_timetables` و`institution_slots` بسياسة RLS:
المسودة لصاحبها وحده، والمنشور يقرأه كل حسابٍ اسمُ مدرسته مطابق (عرض رسمي).
الكود جاهز ومختبر: `src/services/institution-draft.ts` (+اختباراته)، ومسارا
`/api/timetable/institution/draft` و`/…/publish`، ولوحة المنسّق في صفحة الجدول.

## 1) تطبيق الهجرة (لدقيقة واحدة، بلوحة Supabase)

1. افتح لوحة مشروع Supabase ← SQL Editor.
2. الصق كامل ملف `supabase/migrations/0012_institution_timetables.sql`.
3. نفّذ. الجمل كلها `if not exists` + سياسات بأسماء جديدة → آمنة إعادة التشغيل.

## 2) التحقق بعد التطبيق

```sql
select table_name from information_schema.tables
 where table_schema='public' and table_name in ('institution_timetables','institution_slots');
-- المتوقع: سطران

select polname from pg_policy where polrelid = 'public.institution_slots'::regclass;
-- المتوقع: institution_slots_via_timetable
```

ثم قياس من المنصة: ادخل بحساب له اسم مدرسة في جدوله ← صفحة «الجدول الأسبوعي»
← لوحة «تنسيق جدول المؤسسة» ← الصق سطرين ← «حفظ مسودة» (200) ← «نشر وربط»
(200 مع عدّادات الربط). قبل الهجرة تعاد 503 برسالة صريحة لا صمت.

## 3) التراجع (إن ظهر خلل ميداني)

```sql
drop policy if exists institution_slots_via_timetable on public.institution_slots;
drop policy if exists institution_timetables_published_school_read on public.institution_timetables;
drop policy if exists institution_timetables_owner_all on public.institution_timetables;
drop table if exists public.institution_slots;
drop table if exists public.institution_timetables;
```
المنصة بلا الهجرة تبقى تعمل: اللوحة تعلن 503 صريحًا وبقية الجدول untouched.

## 4) قواعد الربط (مرجّع المنسّق)

- اسم الأستاذ يطابق اسمه في حسابه بعد تطبيع بشري (همزات/تاء مربوطة/تشكيل) — لا مطابقة جزئية.
- الخانة تطابق يوم+قسم+صف الورقة في جدوله **الموسوم مشاركًا** فقط.
- سطر بلا أستاذ مطابق = «غير مرتبط» صريح؛ وأستاذ معروف بخانة خارج جدوله = مثله.
- التعارضات (قاعة/قسم في نفس الخانة) تُحسب بقواعد الطور 1 نفسها وتُعرض حمراء.
