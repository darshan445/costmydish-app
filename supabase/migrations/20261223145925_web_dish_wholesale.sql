-- Website only: a second price per dish, for shops and other wholesale customers.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.
CREATE TABLE public.web_dish_prices (
  recipe_id uuid PRIMARY KEY REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  wholesale_price numeric NOT NULL CHECK (wholesale_price > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.web_dish_prices IS 'Website only. wholesale_price = price of one item of the main selling format when sold to a shop.';
CREATE INDEX web_dish_prices_user_id_idx ON public.web_dish_prices (user_id);

ALTER TABLE public.web_dish_prices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_dish_prices FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.web_dish_prices TO authenticated;

CREATE POLICY "Users manage own dish prices" ON public.web_dish_prices
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.user_id = (SELECT auth.uid()))
  );

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.web_dish_prices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
