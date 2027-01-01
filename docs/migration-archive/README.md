# Migration Archive — Retired Files (DO NOT APPLY)

## `0009_curriculum_map_144.sql` — RETIRED, DO NOT APPLY

This file was moved here from `supabase/migrations/` by the W12 migration
cleanup (Option A). It is **retired**, not active:

- **It was never applied to production.** A read-only production schema
  probe (2026-12-31, owner-authorized; metadata queries only) proved
  production runs `0009_structured_curriculum_map.sql` under its former
  name (now `0010_structured_curriculum_map.sql` after renumbering):
  `level_code…` columns present, no `level_key…` columns, single
  public-read policies. See `docs/W12-F02-MIGRATION-CONFLICT-ANALYSIS.md`.
- Its content is preserved **byte-identical** (SHA-256
  `797c4f5e0d0b1a5cdca7561d53272e23fa996d41d69b535b6cae061e95f2f3b0`)
  for history only. **Do not apply it** to any database: its tables and
  policy names collide with the structured variant.
- The former root-level duplicate `0009_migration.sql` (byte-identical
  to the structured file) was deleted in the same cleanup; git history
  preserves it.

## Rename mapping (this cleanup)

| Old name | New location/name |
|---|---|
| `supabase/migrations/0009_curriculum_map_144.sql` | `docs/migration-archive/0009_curriculum_map_144.sql` (retired) |
| `0009_migration.sql` (repo root) | deleted (byte-identical duplicate) |
| `supabase/migrations/0008_corrections_backfill.sql` | `supabase/migrations/0009_corrections_backfill.sql` |
| `supabase/migrations/0009_structured_curriculum_map.sql` | `supabase/migrations/0010_structured_curriculum_map.sql` |
| `supabase/migrations/0010_extend_curriculum.sql` | `supabase/migrations/0011_extend_curriculum.sql` |
| `supabase/migrations/0011_lesson_pending_resources.sql` | `supabase/migrations/0012_lesson_pending_resources.sql` |
| `supabase/migrations/0012_institution_timetables.sql` | `supabase/migrations/0013_institution_timetables.sql` |

All retained migration contents are byte-identical to before the rename
(SHA-256 verified); only names/locations changed.

## Seed file disposition — recommendation (NOT moved in this change)

`supabase/seed_curriculum_144.sql` (185 lines, 283,048 bytes) was
inspected: it contains `insert into public.curriculum_map_units /
curriculum_map_situations (level_key, level_name, subject_key, …)` rows
for the retired variant only, and **nothing in the repository references
it** (the referenced seed is `supabase/seed.sql`). Its columns do not
exist in the production-proven structured schema, so it cannot apply to a
production-shaped database. **Recommendation: archive it alongside this
file in a follow-up change.** Per the cleanup guardrails it was **not**
deleted or moved here; it remains untouched at its current path pending
separate owner approval of this recommendation.
