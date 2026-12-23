-- Website only: ingredients of a saved dish that still need a price, or that only have an estimated price.
-- They are kept apart from recipe_ingredients so an estimate never becomes a real price in the Library.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.
CREATE TABLE public.recipe_open_rows (
  recipe_id uuid PRIMARY KEY REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  rows jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(rows) = 'array' AND pg_column_size(rows) < 32768),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.recipe_open_rows IS 'Website only. rows = ingredients left without a confirmed price: name, amount, unit and an optional estimate.';
CREATE INDEX recipe_open_rows_user_id_idx ON public.recipe_open_rows (user_id);

ALTER TABLE public.recipe_open_rows ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.recipe_open_rows FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipe_open_rows TO authenticated;
CREATE POLICY "Users manage own open rows" ON public.recipe_open_rows
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.user_id = (SELECT auth.uid()))
  );
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.recipe_open_rows
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
