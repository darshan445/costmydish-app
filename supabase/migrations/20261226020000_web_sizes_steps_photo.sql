-- Website only: one recipe sold in several sizes, each with its own packaging, plus the steps and a photo of a recipe.
-- Additive: no column, function or policy the mobile app uses changes. What a size sells for and how many a batch makes stay in recipe_selling_formats, which the app shows too.

-- sizes = [{unit: selling unit name, holds: how many single ones are in it, packaging: [{name, cost, quantity}], each: true when the single ones keep their own packaging inside it}]
ALTER TABLE public.recipe_extra_costs
  ADD COLUMN sizes jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(sizes) = 'array' AND pg_column_size(sizes) < 16384);
COMMENT ON COLUMN public.recipe_extra_costs.sizes IS 'Website only. Packaging of the other sizes the recipe is sold in. A size belongs to the selling format with the same unit that holds as many.';

-- Packaging rows with a new name and price where they still had the old ones
CREATE FUNCTION public.web_packaging_rows(p_rows jsonb, p_old_name text, p_old_cost numeric, p_name text, p_cost numeric) RETURNS jsonb
LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT coalesce(jsonb_agg(
    CASE WHEN lower(t.item->>'name') = lower(p_old_name) AND t.item->'cost' = to_jsonb(p_old_cost)
      THEN t.item || jsonb_build_object('name', p_name, 'cost', p_cost) ELSE t.item END
    ORDER BY t.n), '[]'::jsonb)
  FROM jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) WITH ORDINALITY AS t(item, n)
$$;
REVOKE ALL ON FUNCTION public.web_packaging_rows(jsonb, text, numeric, text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.web_packaging_rows(jsonb, text, numeric, text, numeric) TO authenticated;

-- As before, and now also in the sizes
CREATE OR REPLACE FUNCTION public.web_packaging_follow() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public' AS $$
BEGIN
  UPDATE public.recipe_extra_costs e
    SET packaging = public.web_packaging_rows(e.packaging, OLD.name, OLD.cost, NEW.name, NEW.cost),
        sizes = (
          SELECT coalesce(jsonb_agg(s.item || jsonb_build_object('packaging', public.web_packaging_rows(s.item->'packaging', OLD.name, OLD.cost, NEW.name, NEW.cost)) ORDER BY s.n), '[]'::jsonb)
          FROM jsonb_array_elements(e.sizes) WITH ORDINALITY AS s(item, n)
        )
    WHERE e.user_id = NEW.user_id
      AND EXISTS (
        SELECT 1 FROM (
          SELECT t.item FROM jsonb_array_elements(e.packaging) AS t(item)
          UNION ALL
          SELECT t.item FROM jsonb_array_elements(e.sizes) AS s(size) CROSS JOIN LATERAL jsonb_array_elements(coalesce(s.size->'packaging', '[]'::jsonb)) AS t(item)
        ) AS used
        WHERE lower(used.item->>'name') = lower(OLD.name) AND used.item->'cost' = to_jsonb(OLD.cost)
      );
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.web_packaging_follow() FROM PUBLIC, anon, authenticated;

-- One small photo per recipe, made small in the browser. Kept with the recipe so that deleting the recipe, or the account, always deletes the photo too.
CREATE TABLE public.web_recipe_method (
  recipe_id uuid PRIMARY KEY REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  steps text NOT NULL DEFAULT '' CHECK (char_length(steps) <= 20000),
  photo text CHECK (photo ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' AND char_length(photo) <= 400000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.web_recipe_method IS 'Website only. steps: one step per line. photo: a data URL of at most 400 KB.';
CREATE INDEX web_recipe_method_user_id_idx ON public.web_recipe_method (user_id);
ALTER TABLE public.web_recipe_method ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_recipe_method FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.web_recipe_method TO authenticated;
CREATE POLICY "Users manage own recipe method" ON public.web_recipe_method
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.user_id = (SELECT auth.uid()))
  );
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.web_recipe_method
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
