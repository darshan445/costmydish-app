-- Website only: "Profit you want" of a dish, and the one a new dish starts with.
-- Additive: two empty columns on two website-only tables, so the mobile app is unaffected.
ALTER TABLE public.recipe_extra_costs
  ADD COLUMN profit_type text,
  ADD COLUMN profit_value numeric,
  ADD CONSTRAINT recipe_extra_costs_profit_check CHECK (
    (profit_type IS NULL AND profit_value IS NULL)
    OR (profit_type = 'percent' AND profit_value > 0 AND profit_value < 100)
    OR (profit_type = 'amount' AND profit_value > 0)
  );
COMMENT ON COLUMN public.recipe_extra_costs.profit_type IS 'percent = share of the price, amount = money on one item. NULL: priced from recipes.target_food_cost_percent, which always holds the target that gives the same price.';

ALTER TABLE public.web_cost_settings
  ADD COLUMN profit_type text,
  ADD COLUMN profit_value numeric,
  ADD CONSTRAINT web_cost_settings_profit_check CHECK (
    (profit_type IS NULL AND profit_value IS NULL)
    OR (profit_type = 'percent' AND profit_value > 0 AND profit_value < 100)
    OR (profit_type = 'amount' AND profit_value > 0)
  );
COMMENT ON COLUMN public.web_cost_settings.profit_type IS 'The profit she chose last; a new dish starts with it.';
