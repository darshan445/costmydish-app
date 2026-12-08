-- Plan and subscription fields on profiles can only be set by the server
-- (Dodo / RevenueCat webhooks with the service-role key, or SECURITY DEFINER functions).
-- The "users_own_profile" policy lets a signed-in user write their own row, which also
-- let them set subscription_tier themselves. Users can still edit every other column.

CREATE OR REPLACE FUNCTION public.protect_profile_billing_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  -- Requests through the Data API run as anon / authenticated; webhooks run as service_role,
  -- and SECURITY DEFINER functions (handle_new_user, delete_user_account) run as postgres.
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.subscription_tier IS DISTINCT FROM 'free'::public.subscription_tier
       OR NEW.subscription_expires_at IS NOT NULL
       OR NEW.subscription_product_id IS NOT NULL
       OR NEW.revenuecat_user_id IS NOT NULL THEN
      RAISE EXCEPTION 'Plan fields can only be set by the server' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.subscription_tier IS DISTINCT FROM OLD.subscription_tier
     OR NEW.subscription_expires_at IS DISTINCT FROM OLD.subscription_expires_at
     OR NEW.subscription_product_id IS DISTINCT FROM OLD.subscription_product_id
     OR NEW.revenuecat_user_id IS DISTINCT FROM OLD.revenuecat_user_id THEN
    RAISE EXCEPTION 'Plan fields can only be set by the server' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_billing_columns ON public.profiles;
CREATE TRIGGER protect_profile_billing_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_billing_columns();
