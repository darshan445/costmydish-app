-- Website only: nutrition per ingredient and per dish, for the calculator and the Nutrition Facts label.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.
CREATE TABLE public.ingredient_nutrition (
  ingredient_id uuid PRIMARY KEY REFERENCES public.ingredients(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  source text NOT NULL CHECK (source IN ('usda', 'packet')),
  fdc_id integer CHECK (fdc_id > 0),
  per_100g jsonb
    CHECK (per_100g IS NULL OR (jsonb_typeof(per_100g) = 'object' AND pg_column_size(per_100g) < 8192)),
  unit_grams jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(unit_grams) = 'object' AND pg_column_size(unit_grams) < 4096),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((source = 'usda' AND fdc_id IS NOT NULL) OR (source = 'packet' AND per_100g IS NOT NULL))
);
COMMENT ON TABLE public.ingredient_nutrition IS 'Website only. The food the person confirmed for a Library ingredient: a USDA FoodData Central id, or numbers typed from the packet (per_100g). unit_grams = weight of one cup, piece and so on when the person typed it.';
CREATE INDEX ingredient_nutrition_user_id_idx ON public.ingredient_nutrition (user_id);

CREATE TABLE public.recipe_nutrition (
  recipe_id uuid PRIMARY KEY REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  servings numeric CHECK (servings > 0),
  finished_grams numeric CHECK (finished_grams > 0),
  label jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(label) = 'object' AND pg_column_size(label) < 16384),
  recipe_fingerprint text CHECK (char_length(recipe_fingerprint) <= 200),
  checked_at timestamptz,
  label_made_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.recipe_nutrition IS 'Website only. finished_grams = weight after baking. label = serving size wording, layout and typed corrections. label_made_at is set the first time a nutrition label is made for the dish (free accounts: one dish).';
CREATE INDEX recipe_nutrition_user_id_idx ON public.recipe_nutrition (user_id);

ALTER TABLE public.ingredient_nutrition ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_nutrition ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ingredient_nutrition, public.recipe_nutrition FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ingredient_nutrition, public.recipe_nutrition TO authenticated;

CREATE POLICY "Users manage own ingredient nutrition" ON public.ingredient_nutrition
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.ingredients i WHERE i.id = ingredient_id AND i.user_id = (SELECT auth.uid()))
  );

CREATE POLICY "Users manage own recipe nutrition" ON public.recipe_nutrition
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.user_id = (SELECT auth.uid()))
  );

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.ingredient_nutrition
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.recipe_nutrition
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();