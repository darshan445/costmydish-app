-- Website only: food label saved per dish, what a bought ingredient is made of, and the maker's own details.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.
CREATE TABLE public.recipe_labels (
  recipe_id uuid PRIMARY KEY REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  label jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(label) = 'object' AND pg_column_size(label) < 16384),
  recipe_fingerprint text CHECK (char_length(recipe_fingerprint) <= 200),
  checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.recipe_labels IS 'Website only. label = the maker''s choices (allergens, net weight, dates, price, sheet). recipe_fingerprint = the recipe when the label was last checked; a different one means check again.';
CREATE INDEX recipe_labels_user_id_idx ON public.recipe_labels (user_id);

CREATE TABLE public.ingredient_label_info (
  ingredient_id uuid PRIMARY KEY REFERENCES public.ingredients(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  made_of text NOT NULL DEFAULT '' CHECK (char_length(made_of) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.ingredient_label_info IS 'Website only. Sub-ingredients copied from the packet, reused on every label.';
CREATE INDEX ingredient_label_info_user_id_idx ON public.ingredient_label_info (user_id);

CREATE TABLE public.web_label_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  business text NOT NULL DEFAULT '' CHECK (char_length(business) <= 500),
  home_kitchen boolean NOT NULL DEFAULT false,
  statement text CHECK (char_length(statement) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.web_label_settings IS 'Website only. Business name, address and home-kitchen wording reused on new labels.';

ALTER TABLE public.recipe_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredient_label_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web_label_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.recipe_labels, public.ingredient_label_info, public.web_label_settings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipe_labels, public.ingredient_label_info, public.web_label_settings TO authenticated;

CREATE POLICY "Users manage own recipe labels" ON public.recipe_labels
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.user_id = (SELECT auth.uid()))
  );

CREATE POLICY "Users manage own ingredient label info" ON public.ingredient_label_info
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.ingredients i WHERE i.id = ingredient_id AND i.user_id = (SELECT auth.uid()))
  );

CREATE POLICY "Users manage own web label settings" ON public.web_label_settings
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.recipe_labels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.ingredient_label_info
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.web_label_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();