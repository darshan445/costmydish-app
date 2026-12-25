-- Website only: lets a visitor without an account have a written recipe read by the AI on the public calculators, a few times.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.
-- The recipe text is never stored. A visitor is a keyed hash of the IP address, made by the read-recipe edge function; rows go after 30 days.
CREATE TABLE public.guest_recipe_reads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor text NOT NULL CHECK (char_length(visitor) = 64),
  status text NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'done', 'failed')),
  source text CHECK (source IN ('name', 'text', 'photo', 'link')),
  item_count integer CHECK (item_count >= 0),
  input_tokens integer CHECK (input_tokens >= 0),
  output_tokens integer CHECK (output_tokens >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
COMMENT ON TABLE public.guest_recipe_reads IS 'Website only. One row per recipe read without an account, written only by the read-recipe edge function. Kept 30 days to limit reads.';
CREATE INDEX guest_recipe_reads_visitor_created_idx ON public.guest_recipe_reads (visitor, created_at DESC);
CREATE INDEX guest_recipe_reads_created_idx ON public.guest_recipe_reads (created_at);

-- Nobody reads or writes this from a browser
ALTER TABLE public.guest_recipe_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.guest_recipe_reads FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.guest_recipe_reads TO service_role;

-- 3 reads per visitor in 30 days, 200 tries a day for the whole website, and no more than 10 tries a day per visitor.
CREATE FUNCTION public.start_guest_recipe_read(p_visitor text) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_limit constant integer := 3;
  v_used integer;
  v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('guest_recipe_read', 0));
  DELETE FROM public.guest_recipe_reads WHERE created_at < now() - interval '30 days';
  SELECT count(*) INTO v_used FROM public.guest_recipe_reads r
    WHERE r.visitor = p_visitor
      AND (r.status = 'done' OR (r.status = 'started' AND r.created_at > now() - interval '10 minutes'));
  IF v_used >= v_limit THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'limit');
  END IF;
  IF (SELECT count(*) FROM public.guest_recipe_reads r WHERE r.visitor = p_visitor AND r.created_at > now() - interval '1 day') >= 10 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'limit');
  END IF;
  IF (SELECT count(*) FROM public.guest_recipe_reads r WHERE r.created_at > now() - interval '1 day') >= 200 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'busy');
  END IF;
  INSERT INTO public.guest_recipe_reads (visitor) VALUES (p_visitor) RETURNING id INTO v_id;
  RETURN jsonb_build_object('allowed', true, 'id', v_id, 'remaining', v_limit - v_used - 1);
END;
$$;
REVOKE ALL ON FUNCTION public.start_guest_recipe_read(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_guest_recipe_read(text) TO service_role;
