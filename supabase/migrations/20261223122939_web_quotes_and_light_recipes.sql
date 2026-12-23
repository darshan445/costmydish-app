-- Website only: customer quotes, and recipes made for a label or nutrition facts that have no prices yet.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.

-- How many a plan may keep. NULL means no limit.
CREATE FUNCTION public.web_plan_limit(p_user_id uuid, p_free integer, p_hobbyist integer) RETURNS integer
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT CASE p.subscription_tier::text WHEN 'business' THEN NULL WHEN 'hobbyist' THEN p_hobbyist ELSE p_free END
  FROM public.profiles p WHERE p.id = p_user_id
$$;
REVOKE ALL ON FUNCTION public.web_plan_limit(uuid, integer, integer) FROM PUBLIC, anon, authenticated;

-- 1. Recipes with only ingredients and amounts. They become a normal dish once prices are added.
CREATE TABLE public.web_light_recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  rows jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(rows) = 'array' AND pg_column_size(rows) < 32768),
  label jsonb CHECK (label IS NULL OR (jsonb_typeof(label) = 'object' AND pg_column_size(label) < 32768)),
  nutrition jsonb CHECK (nutrition IS NULL OR (jsonb_typeof(nutrition) = 'object' AND pg_column_size(nutrition) < 65536)),
  dish_id uuid REFERENCES public.recipes(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.web_light_recipes IS 'Website only. Ingredients and amounts for a label or nutrition facts, without prices. dish_id is set once it has become a normal dish.';
CREATE INDEX web_light_recipes_user_idx ON public.web_light_recipes (user_id, updated_at DESC);
CREATE INDEX web_light_recipes_dish_idx ON public.web_light_recipes (dish_id) WHERE dish_id IS NOT NULL;

ALTER TABLE public.web_light_recipes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_light_recipes FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.web_light_recipes TO authenticated;
CREATE POLICY "Users manage own light recipes" ON public.web_light_recipes
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND (dish_id IS NULL OR EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = dish_id AND r.user_id = (SELECT auth.uid())))
  );
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.web_light_recipes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Free keeps 3, Hobbyist 15, Business any number. Editing what is already there always works.
CREATE FUNCTION public.web_light_recipes_limit() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_limit integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('web_light_recipes:' || NEW.user_id::text, 0));
  v_limit := public.web_plan_limit(NEW.user_id, 3, 15);
  IF v_limit IS NOT NULL AND (SELECT count(*) FROM public.web_light_recipes w
      WHERE w.user_id = NEW.user_id AND w.dish_id IS NULL) >= v_limit THEN
    RAISE EXCEPTION 'plan_limit_light_recipes' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.web_light_recipes_limit() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER plan_limit BEFORE INSERT ON public.web_light_recipes
  FOR EACH ROW EXECUTE FUNCTION public.web_light_recipes_limit();

-- 2. What stays the same on every quote: business details and the running number.
CREATE TABLE public.web_quote_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  business jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(business) = 'object' AND pg_column_size(business) < 8192),
  last_number integer NOT NULL DEFAULT 0 CHECK (last_number >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.web_quote_settings IS 'Website only. business = details printed on every quote. last_number is kept by the database.';
ALTER TABLE public.web_quote_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_quote_settings FROM anon, authenticated;
GRANT SELECT ON public.web_quote_settings TO authenticated;
GRANT INSERT (user_id, business), UPDATE (user_id, business) ON public.web_quote_settings TO authenticated;
CREATE POLICY "Users manage own quote settings" ON public.web_quote_settings
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.web_quote_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Quotes. A dish on a quote is copied into doc, so later price changes never alter a sent quote.
CREATE TABLE public.web_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  number integer NOT NULL DEFAULT 0,
  kind text NOT NULL DEFAULT 'quote' CHECK (kind IN ('quote', 'invoice')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'declined', 'paid')),
  customer_name text NOT NULL DEFAULT '' CHECK (length(customer_name) <= 200),
  needed_on date,
  total numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total >= 0),
  doc jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(doc) = 'object' AND pg_column_size(doc) < 65536),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, number)
);
COMMENT ON TABLE public.web_quotes IS 'Website only. Customer quotes and the invoices made from them. doc holds the lines, extras and private costs.';
CREATE INDEX web_quotes_user_idx ON public.web_quotes (user_id, updated_at DESC);

ALTER TABLE public.web_quotes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_quotes FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.web_quotes TO authenticated;
CREATE POLICY "Users manage own quotes" ON public.web_quotes
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.web_quotes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Free keeps 2 quotes, paid plans any number. Numbers never repeat, also after a quote is deleted.
CREATE FUNCTION public.web_quotes_before_insert() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_limit integer;
BEGIN
  IF NEW.user_id IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('web_quotes:' || NEW.user_id::text, 0));
  v_limit := public.web_plan_limit(NEW.user_id, 2, NULL);
  IF v_limit IS NOT NULL AND (SELECT count(*) FROM public.web_quotes q WHERE q.user_id = NEW.user_id) >= v_limit THEN
    RAISE EXCEPTION 'plan_limit_quotes' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.web_quote_settings AS s (user_id, last_number) VALUES (NEW.user_id, 1)
    ON CONFLICT (user_id) DO UPDATE SET last_number = s.last_number + 1
    RETURNING s.last_number INTO NEW.number;
  RETURN NEW;
END;
$$;
CREATE FUNCTION public.web_quotes_keep_number() RETURNS trigger
  LANGUAGE plpgsql SET search_path = ''
AS $$ BEGIN NEW.number := OLD.number; NEW.user_id := OLD.user_id; RETURN NEW; END; $$;
REVOKE ALL ON FUNCTION public.web_quotes_before_insert() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.web_quotes_keep_number() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER number_and_limit BEFORE INSERT ON public.web_quotes
  FOR EACH ROW EXECUTE FUNCTION public.web_quotes_before_insert();
CREATE TRIGGER keep_number BEFORE UPDATE ON public.web_quotes
  FOR EACH ROW EXECUTE FUNCTION public.web_quotes_keep_number();
