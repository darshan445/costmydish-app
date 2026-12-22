-- Website only: packaging, labour and overhead per dish, plus the saved hourly rate.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.
CREATE TABLE public.recipe_extra_costs (
  recipe_id uuid PRIMARY KEY REFERENCES public.recipes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  packaging jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(packaging) = 'array' AND pg_column_size(packaging) < 16384),
  labour_minutes numeric CHECK (labour_minutes >= 0),
  labour_hourly_rate numeric CHECK (labour_hourly_rate >= 0),
  overhead_type text NOT NULL DEFAULT 'amount' CHECK (overhead_type IN ('amount', 'percent')),
  overhead_value numeric CHECK (overhead_value >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.recipe_extra_costs IS 'Website only. packaging = [{name, cost, quantity, per: "item"|"batch"}]. Never part of food cost %.';
CREATE INDEX recipe_extra_costs_user_id_idx ON public.recipe_extra_costs (user_id);

CREATE TABLE public.web_cost_settings (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  labour_hourly_rate numeric CHECK (labour_hourly_rate >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.web_cost_settings IS 'Website only. Default hourly rate reused on new dishes.';

ALTER TABLE public.recipe_extra_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web_cost_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.recipe_extra_costs, public.web_cost_settings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipe_extra_costs, public.web_cost_settings TO authenticated;

CREATE POLICY "Users manage own recipe extra costs" ON public.recipe_extra_costs
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (SELECT 1 FROM public.recipes r WHERE r.id = recipe_id AND r.user_id = (SELECT auth.uid()))
  );

CREATE POLICY "Users manage own web cost settings" ON public.web_cost_settings
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.recipe_extra_costs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.web_cost_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
