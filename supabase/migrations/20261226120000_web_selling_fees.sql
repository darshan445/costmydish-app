-- Website only: what selling costs (card company, Etsy, a table at the market), per recipe, and the fees the next recipe can take over.
-- Additive: two columns with a default on two website-only tables, so the mobile app is unaffected.
ALTER TABLE public.recipe_extra_costs
  ADD COLUMN fees jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD CONSTRAINT recipe_extra_costs_fees_check CHECK (jsonb_typeof(fees) = 'array' AND jsonb_array_length(fees) <= 6 AND pg_column_size(fees) < 4096);
COMMENT ON COLUMN public.recipe_extra_costs.fees IS 'Website only. [{name, percent, amount, per: "sale"|"day", count}]: percent of the price plus amount, per order of count pieces or per day that count are sold.';

ALTER TABLE public.web_cost_settings
  ADD COLUMN fees jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD CONSTRAINT web_cost_settings_fees_check CHECK (jsonb_typeof(fees) = 'array' AND jsonb_array_length(fees) <= 6 AND pg_column_size(fees) < 4096);
COMMENT ON COLUMN public.web_cost_settings.fees IS 'Website only. The selling fees of the last recipe, offered for the next one. Same shape as recipe_extra_costs.fees.';
