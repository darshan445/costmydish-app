-- Website only: counts receipt scans per account, so each plan has a fair allowance.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.
-- The picture itself is never stored.
CREATE TABLE public.receipt_scans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'done', 'failed')),
  item_count integer CHECK (item_count >= 0),
  input_tokens integer CHECK (input_tokens >= 0),
  output_tokens integer CHECK (output_tokens >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
COMMENT ON TABLE public.receipt_scans IS 'Website only. One row per receipt scan, written only by the scan-receipt edge function. Failed scans do not use up the allowance.';
CREATE INDEX receipt_scans_user_created_idx ON public.receipt_scans (user_id, created_at DESC);

ALTER TABLE public.receipt_scans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.receipt_scans FROM anon, authenticated;
GRANT SELECT ON public.receipt_scans TO authenticated;
CREATE POLICY "Users read own receipt scans" ON public.receipt_scans
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- Allowance per plan: Free 3 scans in total, Hobbyist 20 and Business 100 per calendar month (UTC).
CREATE FUNCTION public.receipt_scan_allowance(p_user_id uuid) RETURNS jsonb
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_tier text;
  v_limit integer;
  v_since timestamptz;
  v_used integer;
BEGIN
  SELECT p.subscription_tier::text INTO v_tier FROM public.profiles p WHERE p.id = p_user_id;
  v_limit := CASE v_tier WHEN 'business' THEN 100 WHEN 'hobbyist' THEN 20 ELSE 3 END;
  v_since := CASE WHEN v_tier IN ('hobbyist', 'business')
    THEN date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'
    ELSE '-infinity'::timestamptz END;
  SELECT count(*) INTO v_used FROM public.receipt_scans s
    WHERE s.user_id = p_user_id AND s.created_at >= v_since
      AND (s.status = 'done' OR (s.status = 'started' AND s.created_at > now() - interval '10 minutes'));
  RETURN jsonb_build_object(
    'limit', v_limit, 'used', v_used, 'remaining', greatest(v_limit - v_used, 0),
    'period', CASE WHEN v_tier IN ('hobbyist', 'business') THEN 'month' ELSE 'total' END);
END;
$$;

-- Takes one scan from the allowance. Also stops more than 20 failed tries a day.
CREATE FUNCTION public.start_receipt_scan(p_user_id uuid) RETURNS jsonb
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_allowance jsonb;
  v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('receipt_scan:' || p_user_id::text, 0));
  v_allowance := public.receipt_scan_allowance(p_user_id);
  IF (v_allowance->>'remaining')::integer <= 0 THEN
    RETURN v_allowance || jsonb_build_object('allowed', false, 'reason', 'limit');
  END IF;
  IF (SELECT count(*) FROM public.receipt_scans s
      WHERE s.user_id = p_user_id AND s.status = 'failed' AND s.created_at > now() - interval '1 day') >= 20 THEN
    RETURN v_allowance || jsonb_build_object('allowed', false, 'reason', 'too_many_failed');
  END IF;
  INSERT INTO public.receipt_scans (user_id) VALUES (p_user_id) RETURNING id INTO v_id;
  RETURN public.receipt_scan_allowance(p_user_id) || jsonb_build_object('allowed', true, 'id', v_id);
END;
$$;

-- What the website reads to show "2 of 3 scans left". Always about the signed-in person.
CREATE FUNCTION public.my_receipt_scan_allowance() RETURNS jsonb
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT public.receipt_scan_allowance((SELECT auth.uid())) $$;

REVOKE ALL ON FUNCTION public.receipt_scan_allowance(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.start_receipt_scan(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.my_receipt_scan_allowance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.receipt_scan_allowance(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.start_receipt_scan(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.my_receipt_scan_allowance() TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.receipt_scans TO service_role;