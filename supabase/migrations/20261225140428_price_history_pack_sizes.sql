-- Price history: keep the pack next to each price, so $14.80 for 4 lb and $4.37 for 1 lb can be compared per pound.
-- Additive: the new columns are nullable and the old ones are written as before, so the mobile app is unaffected.
-- Rows recorded before this have no pack sizes: they can't be known afterwards, so they stay empty.
ALTER TABLE public.ingredient_price_history
  ADD COLUMN IF NOT EXISTS old_quantity numeric,
  ADD COLUMN IF NOT EXISTS old_unit public.measurement_unit,
  ADD COLUMN IF NOT EXISTS new_quantity numeric,
  ADD COLUMN IF NOT EXISTS new_unit public.measurement_unit;

COMMENT ON COLUMN public.ingredient_price_history.old_quantity IS 'Pack size old_price was for. NULL on rows from before 2026-12-25.';
COMMENT ON COLUMN public.ingredient_price_history.new_quantity IS 'Pack size new_price is for. NULL on rows from before 2026-12-25.';

CREATE OR REPLACE FUNCTION public.record_ingredient_price_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF OLD.purchase_price IS NOT NULL
     AND NEW.purchase_price IS NOT NULL
     AND OLD.purchase_price IS DISTINCT FROM NEW.purchase_price THEN
    INSERT INTO public.ingredient_price_history (
      ingredient_id,
      old_price,
      new_price,
      old_quantity,
      old_unit,
      new_quantity,
      new_unit,
      changed_at,
      change_source
    ) VALUES (
      NEW.id,
      OLD.purchase_price,
      NEW.purchase_price,
      OLD.purchase_quantity,
      OLD.purchase_unit,
      NEW.purchase_quantity,
      NEW.purchase_unit,
      now(),
      'manual'
    );
  END IF;
  RETURN NEW;
END;
$$;
