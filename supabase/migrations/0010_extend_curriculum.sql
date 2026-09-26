-- 0010: توسيع curriculum_situations + curriculum_relations
-- Backward compatible — كل الإضافات IF NOT EXISTS
-- لا DROP، لا تعديل على أعمدة موجودة

-- =========================================
-- 1. توسيع curriculum_situations
-- =========================================
ALTER TABLE curriculum_situations
  ADD COLUMN IF NOT EXISTS problem_situation jsonb,
  ADD COLUMN IF NOT EXISTS supports jsonb,
  ADD COLUMN IF NOT EXISTS instructions jsonb,
  ADD COLUMN IF NOT EXISTS product text,
  ADD COLUMN IF NOT EXISTS partial_integration text,
  ADD COLUMN IF NOT EXISTS concepts jsonb,
  ADD COLUMN IF NOT EXISTS values_list jsonb,
  ADD COLUMN IF NOT EXISTS bloom_tags jsonb;

COMMENT ON COLUMN curriculum_situations.problem_situation IS
  'الوضعية المشكلة الأم والجزئية: { global, partial }';
COMMENT ON COLUMN curriculum_situations.supports IS
  'السندات: { texts, images, maps, tables, other }';
COMMENT ON COLUMN curriculum_situations.instructions IS
  'التعليمات: { first, second, third, fourth, fifth }';
COMMENT ON COLUMN curriculum_situations.concepts IS
  'المفاهيم الأساسية كمصفوفة JSON';
COMMENT ON COLUMN curriculum_situations.values_list IS
  'القيم والمواقف كمصفوفة JSON';
COMMENT ON COLUMN curriculum_situations.bloom_tags IS
  'تصنيف Bloom: [{ element, bloom }]';

-- =========================================
-- 2. جدول curriculum_relations (Graph-Native)
-- =========================================
CREATE TABLE IF NOT EXISTS curriculum_relations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- المصدر
  from_level text NOT NULL,
  from_subject text NOT NULL,
  from_unit int NOT NULL,
  from_situation int NOT NULL,

  -- نوع العلاقة
  relation_type text NOT NULL CHECK (relation_type IN (
    'sibling',
    'prerequisite',
    'extends',
    'uses_resource',
    'assesses_competency',
    'shares_concept'
  )),

  -- الهدف
  to_level text NOT NULL,
  to_subject text NOT NULL,
  to_unit int NOT NULL,
  to_situation int,
  to_resource text,
  to_concept text,

  -- الوزن والتدقيق
  weight numeric NOT NULL DEFAULT 1.0
    CHECK (weight >= 0.0 AND weight <= 1.0),

  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT curriculum_relations_unique UNIQUE (
    from_level, from_subject, from_unit, from_situation,
    relation_type,
    to_level, to_subject, to_unit,
    to_situation, to_concept, to_resource
  )
);

COMMENT ON TABLE curriculum_relations IS
  'علاقات Graph-Native بين الوضعيات والمفاهيم والموارد';

-- =========================================
-- 3. الفهارس
-- =========================================
CREATE INDEX IF NOT EXISTS idx_relations_from
  ON curriculum_relations(from_level, from_subject, from_unit, from_situation);

CREATE INDEX IF NOT EXISTS idx_relations_type
  ON curriculum_relations(relation_type);

CREATE INDEX IF NOT EXISTS idx_relations_creator
  ON curriculum_relations(created_by);

CREATE INDEX IF NOT EXISTS idx_relations_to_segment
  ON curriculum_relations(to_level, to_subject, to_unit);

-- =========================================
-- 4. Trigger updated_at
-- =========================================
CREATE OR REPLACE FUNCTION update_curriculum_relations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_curriculum_relations_updated_at
  ON curriculum_relations;

CREATE TRIGGER trg_curriculum_relations_updated_at
  BEFORE UPDATE ON curriculum_relations
  FOR EACH ROW
  EXECUTE FUNCTION update_curriculum_relations_updated_at();

-- =========================================
-- 5. RLS
-- =========================================
ALTER TABLE curriculum_relations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "read_relations" ON curriculum_relations;
CREATE POLICY "read_relations" ON curriculum_relations
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "insert_relations_authenticated" ON curriculum_relations;
CREATE POLICY "insert_relations_authenticated" ON curriculum_relations
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "update_own_relations" ON curriculum_relations;
CREATE POLICY "update_own_relations" ON curriculum_relations
  FOR UPDATE TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "delete_own_relations" ON curriculum_relations;
CREATE POLICY "delete_own_relations" ON curriculum_relations
  FOR DELETE TO authenticated
  USING (auth.uid() = created_by);
