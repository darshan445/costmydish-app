-- Website only: Hobbyist keeps 10 quotes and invoices (was: no limit). Free stays at 2, Business has no limit.
-- Saved quotes are never removed: only a new one is refused.
CREATE OR REPLACE FUNCTION public.web_quotes_before_insert() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE v_limit integer;
BEGIN
  IF NEW.user_id IS DISTINCT FROM (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('web_quotes:' || NEW.user_id::text, 0));
  v_limit := public.web_plan_limit(NEW.user_id, 2, 10);
  IF v_limit IS NOT NULL AND (SELECT count(*) FROM public.web_quotes q WHERE q.user_id = NEW.user_id) >= v_limit THEN
    RAISE EXCEPTION 'plan_limit_quotes' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.web_quote_settings AS s (user_id, last_number) VALUES (NEW.user_id, 1)
    ON CONFLICT (user_id) DO UPDATE SET last_number = s.last_number + 1
    RETURNING s.last_number INTO NEW.number;
  RETURN NEW;
END;
$$;
