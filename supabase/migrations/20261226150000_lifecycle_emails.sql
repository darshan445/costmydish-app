-- Emails to users (welcome, first recipe, label, free limit, new subscriber, quiet subscriber, plan ended).
-- A job every 15 minutes calls the edge function lifecycle-emails, which asks email_claim who gets what, sends it through Resend and calls email_mark.
-- Nothing is sent while email_settings.sending is false. Turn it on or off with: update email_settings set sending = true;
-- Reads users, recipes and plans, never changes them. Only the service role can use these tables and functions.

CREATE TABLE public.email_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  sending boolean NOT NULL DEFAULT false,
  -- Set the first time sending is turned on. Emails 1 to 4 are only for people who signed up after it.
  started_at timestamptz,
  -- The last time it was turned on. Bounces from before don't pause it again.
  resumed_at timestamptz,
  daily_limit integer NOT NULL DEFAULT 50 CHECK (daily_limit BETWEEN 0 AND 5000),
  -- Printed under marketing emails when it is filled in
  postal_address text,
  -- Gets the test emails and the note when sending pauses itself
  owner_email text NOT NULL,
  -- For a test with real rows: while this holds addresses, nobody else gets an email
  only_emails text[],
  -- Accounts made for testing
  skip_pattern text,
  paused_reason text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.email_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL,
  variant text NOT NULL DEFAULT '',
  -- Each email once per person: the kind, or the kind and the day it is about
  dedupe_key text NOT NULL,
  marketing boolean NOT NULL,
  data jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed', 'skipped')),
  attempts integer NOT NULL DEFAULT 1,
  resend_id text,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  tried_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  bounced_at timestamptz,
  complained_at timestamptz,
  UNIQUE (user_id, dedupe_key)
);
CREATE INDEX email_log_created_at ON public.email_log (created_at);
CREATE INDEX email_log_resend_id ON public.email_log (resend_id);

-- The token is the key in the unsubscribe link, so the link works without signing in
CREATE TABLE public.email_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  unsubscribed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Addresses that bounced or reported spam. A hash, so it can outlive a deleted account without keeping the address.
CREATE TABLE public.email_blocks (
  email_hash text PRIMARY KEY,
  reason text NOT NULL CHECK (reason IN ('bounced', 'complained', 'bad_address')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- profiles says what plan someone has now, not since when. The job notes when a plan starts and ends.
CREATE TABLE public.email_plans (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  paid boolean NOT NULL,
  paid_since timestamptz,
  ended_at timestamptz
);

ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_settings, public.email_log, public.email_preferences, public.email_blocks, public.email_plans FROM anon, authenticated;

CREATE FUNCTION public.email_settings_switch() RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.sending AND NOT OLD.sending THEN
    NEW.started_at := coalesce(NEW.started_at, now());
    NEW.resumed_at := now();
    NEW.paused_reason := NULL;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER switch BEFORE UPDATE ON public.email_settings FOR EACH ROW EXECUTE FUNCTION public.email_settings_switch();

CREATE FUNCTION public.email_hash(p_email text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT encode(extensions.digest(lower(trim(p_email)), 'sha256'), 'hex')
$$;

-- A renewal can arrive a little after the date the plan runs to, so a paid plan counts for two more days
CREATE FUNCTION public.email_is_paid(p_tier text, p_expires_at timestamptz, p_now timestamptz) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT coalesce(p_tier, 'free') <> 'free' AND (p_expires_at IS NULL OR p_expires_at > p_now - interval '2 days')
$$;

-- UK, EU and Canada: no sales emails without asking first. Known from the currency or the end of the address.
CREATE FUNCTION public.email_no_offers(p_email text, p_currency text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT coalesce(p_currency, '') IN ('GBP', 'EUR', 'CAD', 'SEK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'BGN', 'NOK', 'ISK', 'CHF')
    OR lower(trim(p_email)) ~ '\.(uk|ca|eu|ie|de|fr|es|it|nl|be|at|pt|se|dk|fi|pl|cz|sk|hu|ro|bg|gr|hr|si|lt|lv|ee|lu|mt|cy|no|is|li|ch)$'
$$;

CREATE FUNCTION public.email_note_plans(p_now timestamptz DEFAULT now()) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  -- Paid again within three days of the end is a late renewal, not a new subscriber
  UPDATE public.email_plans e SET
    paid = true,
    paid_since = CASE WHEN e.ended_at > p_now - interval '3 days' THEN e.paid_since ELSE p_now END,
    ended_at = NULL
  FROM public.profiles p
  WHERE p.id = e.user_id AND NOT e.paid AND public.email_is_paid(p.subscription_tier::text, p.subscription_expires_at, p_now);
  UPDATE public.email_plans e SET paid = false, ended_at = p_now
  FROM public.profiles p
  WHERE p.id = e.user_id AND e.paid AND NOT public.email_is_paid(p.subscription_tier::text, p.subscription_expires_at, p_now);
  INSERT INTO public.email_plans (user_id, paid, paid_since)
  SELECT p.id, true, p_now FROM public.profiles p
  WHERE public.email_is_paid(p.subscription_tier::text, p.subscription_expires_at, p_now)
  ON CONFLICT (user_id) DO NOTHING;
END $$;

-- Who should get which email at p_now. At most one per person: the first by priority.
CREATE FUNCTION public.email_due(p_now timestamptz DEFAULT now())
RETURNS TABLE (user_id uuid, kind text, variant text, dedupe_key text, marketing boolean, priority integer, due_at timestamptz, data jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH s AS (SELECT * FROM public.email_settings WHERE started_at IS NOT NULL),
  people AS (
    SELECT p.id, p.full_name, p.created_at, p.signup_platform = 'web' AS on_web, u.email,
      p.subscription_tier::text AS tier, coalesce(p.subscription_product_id LIKE 'pdt\_%', false) AS web_billing,
      public.email_is_paid(p.subscription_tier::text, p.subscription_expires_at, p_now) AS paid,
      public.email_no_offers(u.email, us.currency) AS no_offers,
      pr.unsubscribed_at IS NOT NULL AS unsubscribed,
      e.paid_since, e.ended_at, e.user_id IS NOT NULL AS was_paid, s.started_at
    FROM s
    JOIN public.profiles p ON p.created_at >= s.started_at OR EXISTS (SELECT 1 FROM public.email_plans x WHERE x.user_id = p.id)
    JOIN auth.users u ON u.id = p.id
    LEFT JOIN public.user_settings us ON us.user_id = p.id
    LEFT JOIN public.email_preferences pr ON pr.user_id = p.id
    LEFT JOIN public.email_plans e ON e.user_id = p.id
    WHERE u.email IS NOT NULL AND u.deleted_at IS NULL
      AND (u.banned_until IS NULL OR u.banned_until < p_now)
      AND (s.only_emails IS NULL OR lower(u.email) = ANY (s.only_emails))
      AND (s.skip_pattern IS NULL OR s.only_emails IS NOT NULL OR lower(u.email) !~ s.skip_pattern)
      AND NOT EXISTS (SELECT 1 FROM public.email_blocks b WHERE b.email_hash = public.email_hash(u.email))
  ),
  -- Emails 1 to 4: people who signed up after sending was turned on
  fresh AS (
    SELECT p.*, d.names, d.first_at, d.third_at, d.dish_id, d.dish_name, d.total,
      EXISTS (SELECT 1 FROM public.recipe_labels l WHERE l.user_id = p.id AND l.label IS NOT NULL)
        OR EXISTS (SELECT 1 FROM public.web_light_recipes w WHERE w.user_id = p.id AND w.label IS NOT NULL) AS has_label
    FROM people p
    LEFT JOIN LATERAL (
      SELECT count(*) AS total, min(x.created_at) AS first_at,
        (array_agg(x.created_at ORDER BY x.created_at))[3] AS third_at,
        (array_agg(x.name ORDER BY x.created_at))[1:3] AS names,
        (array_agg(x.id ORDER BY x.created_at) FILTER (WHERE x.priced))[1] AS dish_id,
        (array_agg(x.name ORDER BY x.created_at) FILTER (WHERE x.priced))[1] AS dish_name
      FROM (
        SELECT r.id, r.name, r.created_at, true AS priced FROM public.recipes r WHERE r.user_id = p.id AND NOT coalesce(r.is_archived, false) AND NOT coalesce(r.is_sample, false)
        UNION ALL
        SELECT w.id, w.name, w.created_at, false FROM public.web_light_recipes w WHERE w.user_id = p.id AND w.dish_id IS NULL
      ) x
    ) d ON true
    WHERE p.created_at >= p.started_at AND p.created_at > p_now - interval '120 days'
  ),
  subscribers AS (
    SELECT p.*, greatest(
      p.paid_since,
      (SELECT max(greatest(r.created_at, r.updated_at)) FROM public.recipes r WHERE r.user_id = p.id),
      (SELECT max(greatest(i.created_at, i.updated_at)) FROM public.ingredients i WHERE i.user_id = p.id),
      (SELECT max(w.updated_at) FROM public.web_light_recipes w WHERE w.user_id = p.id),
      (SELECT max(q.updated_at) FROM public.web_quotes q WHERE q.user_id = p.id),
      (SELECT max(l.updated_at) FROM public.recipe_labels l WHERE l.user_id = p.id),
      (SELECT max(n.updated_at) FROM public.recipe_nutrition n WHERE n.user_id = p.id),
      (SELECT max(k.updated_at) FROM public.ingredient_stock k WHERE k.user_id = p.id),
      (SELECT max(c.created_at) FROM public.receipt_scans c WHERE c.user_id = p.id)
    ) AS last_change
    FROM people p WHERE p.paid
  ),
  due AS (
    SELECT id, 'paid' AS kind, '' AS variant, 'paid' AS dedupe_key, false AS marketing, 0 AS priority, paid_since AS due_at,
      jsonb_build_object('tier', tier, 'web_billing', web_billing) AS data
    FROM people WHERE paid AND paid_since >= started_at AND p_now >= paid_since AND p_now < paid_since + interval '3 days'
    UNION ALL
    SELECT id, 'limit', '1', 'limit:1', true, 1, third_at + interval '1 day', jsonb_build_object('dishes', names)
    FROM fresh WHERE NOT paid AND NOT was_paid AND NOT no_offers AND total >= 3 AND p_now >= third_at + interval '1 day' AND p_now < third_at + interval '7 days'
    UNION ALL
    SELECT f.id, 'limit', '2', 'limit:2', true, 2, l.sent_at + interval '5 days', '{}'
    FROM fresh f JOIN public.email_log l ON l.user_id = f.id AND l.dedupe_key = 'limit:1' AND l.status = 'sent'
    WHERE NOT f.paid AND NOT f.was_paid AND NOT f.no_offers AND f.total >= 3 AND p_now >= l.sent_at + interval '5 days' AND p_now < l.sent_at + interval '10 days'
    UNION ALL
    SELECT id, 'welcome', CASE WHEN total > 0 THEN 'recipe' ELSE 'empty' END, 'welcome', true, 3, created_at + interval '1 hour',
      jsonb_build_object('dish_id', dish_id, 'dish', coalesce(dish_name, names[1]))
    FROM fresh WHERE p_now >= created_at + interval '1 hour' AND p_now < created_at + interval '1 day'
    UNION ALL
    SELECT id, 'first_recipe', '1', 'first_recipe:1', true, 4, created_at + interval '2 days', '{}'
    FROM fresh WHERE total = 0 AND NOT paid AND p_now >= created_at + interval '2 days' AND p_now < created_at + interval '4 days'
    UNION ALL
    SELECT id, 'first_recipe', '2', 'first_recipe:2', true, 5, created_at + interval '5 days', '{}'
    FROM fresh WHERE total = 0 AND NOT paid AND p_now >= created_at + interval '5 days' AND p_now < created_at + interval '8 days'
    UNION ALL
    SELECT id, 'label', '', 'label', true, 6, first_at + interval '2 days', jsonb_build_object('dish_id', dish_id, 'dish', dish_name)
    FROM fresh WHERE dish_id IS NOT NULL AND NOT has_label AND p_now >= first_at + interval '2 days' AND p_now < first_at + interval '8 days'
    UNION ALL
    SELECT id, 'winback', '', 'winback:' || ended_at::date, true, 7, ended_at + interval '30 days', jsonb_build_object('ended_at', ended_at)
    FROM people WHERE NOT paid AND NOT no_offers AND ended_at + interval '30 days' >= started_at
      AND p_now >= ended_at + interval '30 days' AND p_now < ended_at + interval '37 days'
    UNION ALL
    -- Once per quiet spell, and not again within 90 days
    SELECT id, 'prices', '', 'prices:' || last_change::date, true, 8, last_change + interval '21 days', '{}'
    FROM subscribers b WHERE last_change + interval '21 days' >= started_at AND p_now >= last_change + interval '21 days' AND p_now < last_change + interval '28 days'
      AND NOT EXISTS (SELECT 1 FROM public.email_log l WHERE l.user_id = b.id AND l.kind = 'prices' AND l.created_at > p_now - interval '90 days')
  )
  SELECT DISTINCT ON (d.id) d.id, d.kind, d.variant, d.dedupe_key, d.marketing, d.priority, d.due_at,
    d.data || jsonb_build_object('name', p.full_name, 'web', coalesce(p.on_web, false))
  FROM due d JOIN people p ON p.id = d.id
  WHERE NOT EXISTS (SELECT 1 FROM public.email_log l WHERE l.user_id = d.id AND l.dedupe_key = d.dedupe_key)
    AND (NOT d.marketing OR (
      NOT p.unsubscribed
      -- One email every two days, whatever it was about
      AND NOT EXISTS (SELECT 1 FROM public.email_log l WHERE l.user_id = d.id AND l.status IN ('queued', 'sent') AND coalesce(l.sent_at, l.created_at) > p_now - interval '2 days')
    ))
  ORDER BY d.id, d.priority
$$;

-- Too many bad addresses or spam reports: stop before Gmail trusts us less. Small numbers don't count, one report in a quiet week isn't a trend.
CREATE FUNCTION public.email_check_health(p_now timestamptz DEFAULT now()) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  v_sent integer; v_bounced integer; v_complained integer; v_reason text;
BEGIN
  SELECT count(*), count(bounced_at), count(complained_at) INTO v_sent, v_bounced, v_complained
  FROM public.email_log WHERE status = 'sent' AND sent_at > p_now - interval '14 days'
    AND sent_at >= coalesce((SELECT resumed_at FROM public.email_settings), '-infinity');
  IF v_bounced >= 3 AND v_bounced > v_sent * 0.02 THEN v_reason := format('%s of %s emails bounced in 14 days', v_bounced, v_sent);
  ELSIF v_complained >= 2 AND v_complained > v_sent * 0.001 THEN v_reason := format('%s of %s emails were reported as spam in 14 days', v_complained, v_sent);
  END IF;
  IF v_reason IS NOT NULL THEN UPDATE public.email_settings SET sending = false, paused_reason = v_reason WHERE sending; END IF;
  RETURN v_reason;
END $$;

-- Picks the emails to send now and writes them down first, so two runs can't send the same one.
CREATE FUNCTION public.email_claim(p_max integer DEFAULT 40, p_now timestamptz DEFAULT now())
RETURNS TABLE (id uuid, kind text, variant text, marketing boolean, data jsonb, email text, token uuid, postal_address text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
#variable_conflict use_column
DECLARE
  v_settings public.email_settings;
  v_left integer;
  v_again uuid[];
  v_new uuid[];
BEGIN
  SELECT * INTO v_settings FROM public.email_settings FOR UPDATE;
  IF v_settings.sending IS NOT TRUE THEN RETURN; END IF;
  SELECT v_settings.daily_limit - count(*) INTO v_left FROM public.email_log WHERE status IN ('queued', 'sent') AND tried_at > p_now - interval '1 day';

  -- A try that failed on the way (Resend was busy, the job stopped): again for up to 20 hours, unless the person left meanwhile
  UPDATE public.email_log SET status = 'failed', error = coalesce(error, 'gave up')
  WHERE status = 'queued' AND (attempts >= 4 OR created_at < p_now - interval '20 hours') AND tried_at < p_now - interval '20 minutes';
  UPDATE public.email_log l SET status = 'skipped', error = 'unsubscribed or blocked'
  FROM auth.users u WHERE u.id = l.user_id AND l.status = 'queued' AND l.tried_at < p_now - interval '20 minutes' AND (
    (l.marketing AND EXISTS (SELECT 1 FROM public.email_preferences p WHERE p.user_id = l.user_id AND p.unsubscribed_at IS NOT NULL))
    OR EXISTS (SELECT 1 FROM public.email_blocks b WHERE b.email_hash = public.email_hash(u.email)));

  WITH again AS (
    UPDATE public.email_log SET attempts = attempts + 1, tried_at = p_now
    WHERE status = 'queued' AND tried_at < p_now - interval '20 minutes' RETURNING id
  ) SELECT array_agg(id) INTO v_again FROM again;

  WITH picked AS (
    SELECT * FROM public.email_due(p_now) ORDER BY priority, due_at LIMIT greatest(0, least(v_left, p_max))
  ), kept AS (
    INSERT INTO public.email_log (user_id, kind, variant, dedupe_key, marketing, data, created_at, tried_at)
    SELECT user_id, kind, variant, dedupe_key, marketing, data, p_now, p_now FROM picked
    ON CONFLICT (user_id, dedupe_key) DO NOTHING RETURNING id
  ) SELECT array_agg(id) INTO v_new FROM kept;
  v_new := coalesce(v_again, '{}') || coalesce(v_new, '{}');

  INSERT INTO public.email_preferences (user_id)
  SELECT DISTINCT l.user_id FROM public.email_log l WHERE l.id = ANY (v_new) ON CONFLICT (user_id) DO NOTHING;

  RETURN QUERY SELECT l.id, l.kind, l.variant, l.marketing, l.data, u.email::text, p.token, v_settings.postal_address
  FROM public.email_log l JOIN auth.users u ON u.id = l.user_id JOIN public.email_preferences p ON p.user_id = l.user_id
  WHERE l.id = ANY (v_new)
  ORDER BY l.marketing, l.created_at;
END $$;

-- p_status: sent, failed, skipped, or queued to try again. A bad address is blocked.
CREATE FUNCTION public.email_mark(p_id uuid, p_status text, p_resend_id text DEFAULT NULL, p_error text DEFAULT NULL, p_bad_address boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  UPDATE public.email_log SET status = p_status, resend_id = coalesce(p_resend_id, resend_id), error = left(p_error, 300),
    sent_at = CASE WHEN p_status = 'sent' THEN now() ELSE sent_at END
  WHERE id = p_id;
  IF p_bad_address THEN
    INSERT INTO public.email_blocks (email_hash, reason)
    SELECT public.email_hash(u.email), 'bad_address' FROM public.email_log l JOIN auth.users u ON u.id = l.user_id WHERE l.id = p_id
    ON CONFLICT (email_hash) DO NOTHING;
  END IF;
END $$;

-- What Resend reports about an email: it bounced for good, or the person marked it as spam. Also for account emails, which aren't in the log.
CREATE FUNCTION public.email_event(p_type text, p_resend_id text, p_emails text[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF p_type NOT IN ('bounced', 'complained') THEN RETURN; END IF;
  UPDATE public.email_log SET
    bounced_at = CASE WHEN p_type = 'bounced' THEN coalesce(bounced_at, now()) ELSE bounced_at END,
    complained_at = CASE WHEN p_type = 'complained' THEN coalesce(complained_at, now()) ELSE complained_at END
  WHERE resend_id = p_resend_id;
  INSERT INTO public.email_blocks (email_hash, reason)
  SELECT DISTINCT public.email_hash(e), p_type FROM unnest(p_emails) e
  ON CONFLICT (email_hash) DO UPDATE SET reason = CASE WHEN EXCLUDED.reason = 'complained' THEN 'complained' ELSE public.email_blocks.reason END;
END $$;

-- From the link in an email, without signing in. The token can't be guessed. p_undo: "I didn't mean to".
CREATE FUNCTION public.email_unsubscribe(p_token uuid, p_undo boolean DEFAULT false) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  UPDATE public.email_preferences SET unsubscribed_at = CASE WHEN p_undo THEN NULL ELSE coalesce(unsubscribed_at, now()) END WHERE token = p_token;
  RETURN FOUND;
END $$;

-- For the unsubscribe link in the test emails
CREATE FUNCTION public.email_owner_token() RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE v_user uuid; v_token uuid;
BEGIN
  SELECT u.id INTO v_user FROM auth.users u JOIN public.email_settings s ON lower(u.email) = lower(s.owner_email) LIMIT 1;
  IF v_user IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public.email_preferences (user_id) VALUES (v_user) ON CONFLICT (user_id) DO NOTHING;
  SELECT token INTO v_token FROM public.email_preferences WHERE user_id = v_user;
  RETURN v_token;
END $$;

-- The job proves itself to the edge function with a secret only the database knows
CREATE FUNCTION public.email_job_secret_ok(p_secret text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT coalesce(length(p_secret) > 20 AND p_secret = (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'lifecycle_emails_job'), false)
$$;

REVOKE ALL ON FUNCTION public.email_settings_switch(), public.email_hash(text), public.email_is_paid(text, timestamptz, timestamptz), public.email_no_offers(text, text),
  public.email_note_plans(timestamptz), public.email_due(timestamptz), public.email_check_health(timestamptz), public.email_claim(integer, timestamptz),
  public.email_mark(uuid, text, text, text, boolean), public.email_event(text, text, text[]), public.email_unsubscribe(uuid, boolean), public.email_owner_token(), public.email_job_secret_ok(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.email_hash(text), public.email_is_paid(text, timestamptz, timestamptz), public.email_no_offers(text, text),
  public.email_note_plans(timestamptz), public.email_due(timestamptz), public.email_check_health(timestamptz), public.email_claim(integer, timestamptz),
  public.email_mark(uuid, text, text, text, boolean), public.email_event(text, text, text[]), public.email_unsubscribe(uuid, boolean), public.email_owner_token(), public.email_job_secret_ok(text)
  TO service_role;

INSERT INTO public.email_settings (owner_email, skip_pattern)
VALUES ('tdarshan336@gmail.com', '^(darsh(ji|bro|an|t|test)|testd|testuser|test[0-9]*@|paymenttest|cheftest|vtest|fntest)|@(example\.com|yopmail\.com|mailinator\.com|resend\.dev)$');

-- Everyone who pays today was a subscriber before this started
INSERT INTO public.email_plans (user_id, paid)
SELECT p.id, true FROM public.profiles p WHERE public.email_is_paid(p.subscription_tier::text, p.subscription_expires_at, now());
