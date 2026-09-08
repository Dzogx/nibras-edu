-- ============================================================
-- Nibras Edu — Migration 0007
-- عمود الإعدادات في الملف الشخصي (يخزن الجدول الأسبوعي وغيره)
-- ============================================================

alter table public.profiles add column if not exists settings jsonb default '{}'::jsonb;
