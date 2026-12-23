-- Website only: counts recipe reads per account, so each plan has a fair allowance.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.
-- The recipe text, link and pictures are never stored.
CREATE TABLE public.recipe_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'done', 'failed')),
  source text CHECK (source IN ('name', 'text', 'photo', 'link')),
  item_count integer CHECK (item_count >= 0),
  input_tokens integer CHECK (input_tokens >= 0),
  output_tokens integer CHECK (output_tokens >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
COMMENT ON TABLE public.recipe_reads IS 'Website only. One row per recipe read, written only by the read-recipe edge function. Failed reads do not use up the allowance.';
CREATE INDEX recipe_reads_user_created_idx ON public.recipe_reads (user_id, created_at DESC);

ALTER TABLE public.recipe_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.recipe_reads FROM anon, authenticated;
GRANT SELECT ON public.recipe_reads TO authenticated;
CREATE POLICY "Users read own recipe reads" ON public.recipe_reads
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Allowance per plan: Free 5 reads in total, Hobbyist 50 and Business 200 per calendar month (UTC).
CREATE FUNCTION public.recipe_read_allowance(p_user_id uuid) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_tier text;
  v_limit integer;
  v_since timestamptz;
  v_used integer;
BEGIN
  SELECT p.subscription_tier::text INTO v_tier FROM public.profiles p WHERE p.id = p_user_id;
  v_limit := CASE v_tier WHEN 'business' THEN 200 WHEN 'hobbyist' THEN 50 ELSE 5 END;
  v_since := CASE WHEN v_tier IN ('hobbyist', 'business')
    THEN date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
    ELSE '-infinity'::timestamptz END;
  SELECT count(*) INTO v_used FROM public.recipe_reads s
    WHERE s.user_id = p_user_id AND s.created_at >= v_since
      AND (s.status = 'done' OR (s.status = 'started' AND s.created_at > now() - interval '10 minutes'));
  RETURN jsonb_build_object(
    'limit', v_limit, 'used', v_used, 'remaining', greatest(v_limit - v_used, 0),
    'period', CASE WHEN v_tier IN ('hobbyist', 'business') THEN 'month' ELSE 'total' END);
END;
$$;

-- Takes one read from the allowance. Also stops more than 20 failed tries a day.
CREATE FUNCTION public.start_recipe_read(p_user_id uuid) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_allowance jsonb;
  v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('recipe_read:' || p_user_id::text, 0));
  v_allowance := public.recipe_read_allowance(p_user_id);
  IF (v_allowance->>'remaining')::integer <= 0 THEN
    RETURN v_allowance || jsonb_build_object('allowed', false, 'reason', 'limit');
  END IF;
  IF (SELECT count(*) FROM public.recipe_reads s
      WHERE s.user_id = p_user_id AND s.status = 'failed' AND s.created_at > now() - interval '1 day') >= 20 THEN
    RETURN v_allowance || jsonb_build_object('allowed', false, 'reason', 'too_many_failed');
  END IF;
  INSERT INTO public.recipe_reads (user_id) VALUES (p_user_id) RETURNING id INTO v_id;
  RETURN public.recipe_read_allowance(p_user_id) || jsonb_build_object('allowed', true, 'id', v_id);
END;
$$;

-- What the website reads to show "4 of 5 AI fills left". Always about the signed-in person.
CREATE FUNCTION public.my_recipe_read_allowance() RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT public.recipe_read_allowance((SELECT auth.uid())) $$;

REVOKE ALL ON FUNCTION public.recipe_read_allowance(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.start_recipe_read(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.my_recipe_read_allowance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recipe_read_allowance(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.start_recipe_read(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.my_recipe_read_allowance() TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recipe_reads TO service_role;
