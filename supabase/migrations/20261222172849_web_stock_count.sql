-- Website only: a simple stock count per Library ingredient, plus saved past counts.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.
CREATE TABLE public.ingredient_stock (
  ingredient_id uuid PRIMARY KEY REFERENCES public.ingredients(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  quantity numeric CHECK (quantity >= 0),
  unit text NOT NULL CHECK (char_length(unit) BETWEEN 1 AND 20),
  low_level numeric CHECK (low_level >= 0),
  counted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.ingredient_stock IS 'Website only. What is left of a Library ingredient. quantity and low_level are both in unit. NULL quantity = never counted, which is not the same as 0.';
CREATE INDEX ingredient_stock_user_id_idx ON public.ingredient_stock (user_id);

CREATE TABLE public.stock_counts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  counted_on date NOT NULL DEFAULT CURRENT_DATE,
  total_value numeric NOT NULL DEFAULT 0 CHECK (total_value >= 0),
  items jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(items) = 'array' AND pg_column_size(items) < 262144),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, counted_on)
);
COMMENT ON TABLE public.stock_counts IS 'Website only. One saved count per day. items = [{name, quantity, unit, value}] as they were that day, so it stays right when the Library changes.';

ALTER TABLE public.ingredient_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_counts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ingredient_stock, public.stock_counts FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ingredient_stock, public.stock_counts TO authenticated;

CREATE POLICY "Users manage own ingredient stock" ON public.ingredient_stock
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.ingredients i WHERE i.id = ingredient_id AND i.user_id = (SELECT auth.uid()))
  );

CREATE POLICY "Users manage own stock counts" ON public.stock_counts
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.ingredient_stock
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.stock_counts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();