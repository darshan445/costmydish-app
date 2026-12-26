-- Starter on the website: 10 recipes with or without prices, unlimited ingredients, 5 quotes, 10 receipt scans a month.
-- The phone app only knows free, hobbyist and business, so Starter is stored as hobbyist with a Dodo product (pdt_...).
-- Hobbyist bought in the phone app keeps its own limits. Free counts its recipes with and without prices together (3).

CREATE FUNCTION public.web_plan(p_user_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT CASE WHEN p.subscription_tier = 'hobbyist' AND p.subscription_product_id LIKE 'pdt\_%' THEN 'starter' ELSE p.subscription_tier::text END
  FROM public.profiles p WHERE p.id = p_user_id
$$;
REVOKE ALL ON FUNCTION public.web_plan(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.web_light_recipes_limit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_plan text := public.web_plan(NEW.user_id);
  v_limit integer := CASE v_plan WHEN 'hobbyist' THEN 15 WHEN 'starter' THEN 10 ELSE 3 END;
  v_used integer;
BEGIN
  IF v_plan = 'business' THEN RETURN NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('web_light_recipes:' || NEW.user_id::text, 0));
  SELECT count(*) INTO v_used FROM public.web_light_recipes w WHERE w.user_id = NEW.user_id AND w.dish_id IS NULL;
  IF v_plan IS DISTINCT FROM 'hobbyist' THEN
    v_used := v_used + (SELECT count(*) FROM public.recipes r WHERE r.user_id = NEW.user_id AND NOT r.is_archived);
  END IF;
  IF v_used >= v_limit THEN
    RAISE EXCEPTION 'plan_limit_light_recipes' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.web_quotes_before_insert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_plan text := public.web_plan(NEW.user_id);
  v_limit integer := CASE v_plan WHEN 'business' THEN NULL WHEN 'hobbyist' THEN 10 WHEN 'starter' THEN 5 ELSE 2 END;
BEGIN
  IF NEW.user_id IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('web_quotes:' || NEW.user_id::text, 0));
  IF v_limit IS NOT NULL AND (SELECT count(*) FROM public.web_quotes q WHERE q.user_id = NEW.user_id) >= v_limit THEN
    RAISE EXCEPTION 'plan_limit_quotes' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.web_quote_settings AS s (user_id, last_number) VALUES (NEW.user_id, 1)
    ON CONFLICT (user_id) DO UPDATE SET last_number = s.last_number + 1
    RETURNING s.last_number INTO NEW.number;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.receipt_scan_allowance(p_user_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_plan text := coalesce(public.web_plan(p_user_id), 'free');
  v_limit integer := CASE v_plan WHEN 'business' THEN 100 WHEN 'hobbyist' THEN 20 WHEN 'starter' THEN 10 ELSE 3 END;
  v_since timestamptz := CASE WHEN v_plan = 'free' THEN '-infinity'::timestamptz
    ELSE date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' END;
  v_used integer;
BEGIN
  SELECT count(*) INTO v_used FROM public.receipt_scans s
    WHERE s.user_id = p_user_id AND s.created_at >= v_since
      AND (s.status = 'done' OR (s.status = 'started' AND s.created_at > now() - interval '10 minutes'));
  RETURN jsonb_build_object(
    'limit', v_limit, 'used', v_used, 'remaining', greatest(v_limit - v_used, 0),
    'period', CASE WHEN v_plan = 'free' THEN 'total' ELSE 'month' END);
END;
$$;

-- Nothing uses this one any more
DROP FUNCTION public.web_plan_limit(uuid, integer, integer);
