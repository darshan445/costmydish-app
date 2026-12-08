-- Replace subscription_tier enum: free | hobbyist | business (drop unused 'pro').
-- Grandfather existing paid users to business. Add optional store product id.

CREATE TYPE public.subscription_tier_new AS ENUM ('free', 'hobbyist', 'business');

ALTER TABLE public.profiles
  ALTER COLUMN subscription_tier DROP DEFAULT;

ALTER TABLE public.profiles
  ALTER COLUMN subscription_tier TYPE public.subscription_tier_new
  USING (
    CASE
      WHEN subscription_tier::text IN ('hobbyist', 'pro') THEN 'business'::public.subscription_tier_new
      ELSE 'free'::public.subscription_tier_new
    END
  );

DROP TYPE public.subscription_tier;

ALTER TYPE public.subscription_tier_new RENAME TO subscription_tier;

ALTER TABLE public.profiles
  ALTER COLUMN subscription_tier SET DEFAULT 'free'::public.subscription_tier;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS subscription_product_id text;

COMMENT ON COLUMN public.profiles.subscription_product_id IS
  'Last known RevenueCat / store product identifier for this subscription.';
