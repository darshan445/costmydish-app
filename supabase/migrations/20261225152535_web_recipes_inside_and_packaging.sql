-- Website only: a recipe used as an ingredient of other dishes, and packaging that is saved once.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected. To the app a recipe used
-- as an ingredient is an ordinary Library item; the website keeps its price in step with the recipe.

CREATE TABLE public.web_made_ingredients (
  ingredient_id uuid PRIMARY KEY REFERENCES public.ingredients(id) ON DELETE CASCADE,
  recipe_id uuid NOT NULL UNIQUE REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  makes_quantity numeric NOT NULL CHECK (makes_quantity > 0),
  makes_unit public.measurement_unit NOT NULL,
  base_grams numeric CHECK (base_grams > 0),
  base_makes numeric CHECK (base_makes > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.web_made_ingredients IS 'Website only. This Library item is made from this recipe. makes_*: what one batch gave when the recipe''s ingredients weighed base_grams and it made base_makes, so a bigger recipe gives more.';
CREATE INDEX web_made_ingredients_user_id_idx ON public.web_made_ingredients (user_id);

CREATE TABLE public.web_packaging (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (btrim(name) <> '' AND char_length(name) <= 80),
  cost numeric NOT NULL CHECK (cost >= 0),
  pack_price numeric CHECK (pack_price >= 0),
  pack_quantity numeric CHECK (pack_quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.web_packaging IS 'Website only. cost is for one of it. A dish (recipe_extra_costs.packaging) follows it while its name and cost are the same.';
CREATE UNIQUE INDEX web_packaging_user_name_idx ON public.web_packaging (user_id, lower(name));

ALTER TABLE public.web_made_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web_packaging ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_made_ingredients, public.web_packaging FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.web_made_ingredients TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.web_packaging TO authenticated;

CREATE POLICY "Users manage own made ingredients" ON public.web_made_ingredients
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.ingredients i WHERE i.id = ingredient_id AND i.user_id = (SELECT auth.uid()))
    AND EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.user_id = (SELECT auth.uid()))
  );
CREATE POLICY "Users manage own packaging" ON public.web_packaging
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.web_made_ingredients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.web_packaging
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- The Library item of a recipe and its link, both or neither. Runs as the person, so the policies above decide what is allowed.
CREATE FUNCTION public.web_save_made_ingredient(
  p_recipe_id uuid, p_name text, p_price numeric, p_quantity numeric, p_unit text, p_base_grams numeric, p_base_makes numeric
) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public' AS $$
DECLARE
  v_id uuid;
BEGIN
  SELECT ingredient_id INTO v_id FROM public.web_made_ingredients WHERE recipe_id = p_recipe_id;
  IF v_id IS NULL THEN
    INSERT INTO public.ingredients (user_id, name, purchase_price, purchase_quantity, purchase_unit, waste_percent)
      VALUES (auth.uid(), p_name, p_price, p_quantity, p_unit::public.measurement_unit, 0)
      RETURNING id INTO v_id;
    INSERT INTO public.web_made_ingredients (ingredient_id, recipe_id, user_id, makes_quantity, makes_unit, base_grams, base_makes)
      VALUES (v_id, p_recipe_id, auth.uid(), p_quantity, p_unit::public.measurement_unit, p_base_grams, p_base_makes);
  ELSE
    UPDATE public.ingredients
      SET name = p_name, purchase_price = p_price, purchase_quantity = p_quantity, purchase_unit = p_unit::public.measurement_unit
      WHERE id = v_id;
    UPDATE public.web_made_ingredients
      SET makes_quantity = p_quantity, makes_unit = p_unit::public.measurement_unit, base_grams = p_base_grams, base_makes = p_base_makes
      WHERE ingredient_id = v_id;
  END IF;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.web_save_made_ingredient(uuid, text, numeric, numeric, text, numeric, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.web_save_made_ingredient(uuid, text, numeric, numeric, text, numeric, numeric) TO authenticated;

-- A new price or name reaches every dish that uses this packaging at the saved price. A dish with its own price keeps it.
CREATE FUNCTION public.web_packaging_follow() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO 'public' AS $$
BEGIN
  UPDATE public.recipe_extra_costs e
    SET packaging = (
      SELECT jsonb_agg(
        CASE WHEN lower(t.item->>'name') = lower(OLD.name) AND t.item->'cost' = to_jsonb(OLD.cost)
          THEN t.item || jsonb_build_object('name', NEW.name, 'cost', NEW.cost) ELSE t.item END
        ORDER BY t.n)
      FROM jsonb_array_elements(e.packaging) WITH ORDINALITY AS t(item, n)
    )
    WHERE e.user_id = NEW.user_id
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(e.packaging) AS t(item)
        WHERE lower(t.item->>'name') = lower(OLD.name) AND t.item->'cost' = to_jsonb(OLD.cost)
      );
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.web_packaging_follow() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER dishes_follow AFTER UPDATE OF name, cost ON public.web_packaging
  FOR EACH ROW WHEN (OLD.name IS DISTINCT FROM NEW.name OR OLD.cost IS DISTINCT FROM NEW.cost)
  EXECUTE FUNCTION public.web_packaging_follow();

-- Packaging typed on dishes before today, once per name with its newest price. The dishes themselves don't change.
INSERT INTO public.web_packaging (user_id, name, cost)
SELECT DISTINCT ON (e.user_id, lower(btrim(t.item->>'name'))) e.user_id, btrim(t.item->>'name'), (t.item->>'cost')::numeric
FROM public.recipe_extra_costs e CROSS JOIN LATERAL jsonb_array_elements(e.packaging) AS t(item)
WHERE jsonb_typeof(t.item->'cost') = 'number' AND (t.item->>'cost')::numeric > 0
  AND btrim(coalesce(t.item->>'name', '')) NOT IN ('', 'Packaging') AND char_length(btrim(t.item->>'name')) <= 80
ORDER BY e.user_id, lower(btrim(t.item->>'name')), e.updated_at DESC;
