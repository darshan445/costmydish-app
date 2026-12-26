-- Emails only go to people who use the website. Someone who only uses the phone app gets none, until they sign in on the website once.

-- People who signed in on the website. Signing out deletes the session, so the job writes it down here.
CREATE TABLE public.email_web_users (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  noted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.email_web_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.email_web_users FROM anon, authenticated;

-- Browsers call themselves Mozilla, the phone apps okhttp (Android) and CostMyDish (iPhone).
-- A new password is also set in a browser, by people from the app too, so a session from that link alone (otp) doesn't count.
CREATE FUNCTION public.email_note_web_users() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  INSERT INTO public.email_web_users (user_id)
  SELECT DISTINCT s.user_id FROM auth.sessions s JOIN public.profiles p ON p.id = s.user_id
  WHERE s.user_agent LIKE 'Mozilla%'
    AND EXISTS (SELECT 1 FROM auth.mfa_amr_claims c WHERE c.session_id = s.id AND c.authentication_method IN ('password', 'oauth'))
  ON CONFLICT (user_id) DO NOTHING
$$;
REVOKE ALL ON FUNCTION public.email_note_web_users() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.email_note_web_users() TO service_role;
SELECT public.email_note_web_users();

-- Who should get which email at p_now. Only people who use the website. At most one per person: the first by priority.
CREATE OR REPLACE FUNCTION public.email_due(p_now timestamptz DEFAULT now())
RETURNS TABLE (user_id uuid, kind text, variant text, dedupe_key text, marketing boolean, priority integer, due_at timestamptz, data jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  WITH s AS (SELECT * FROM public.email_settings WHERE started_at IS NOT NULL),
  people AS (
    SELECT p.id, p.full_name, p.created_at, u.email,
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
      AND (p.signup_platform = 'web' OR EXISTS (SELECT 1 FROM public.email_web_users w WHERE w.user_id = p.id))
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
    d.data || jsonb_build_object('name', p.full_name)
  FROM due d JOIN people p ON p.id = d.id
  WHERE NOT EXISTS (SELECT 1 FROM public.email_log l WHERE l.user_id = d.id AND l.dedupe_key = d.dedupe_key)
    AND (NOT d.marketing OR (
      NOT p.unsubscribed
      -- One email every two days, whatever it was about
      AND NOT EXISTS (SELECT 1 FROM public.email_log l WHERE l.user_id = d.id AND l.status IN ('queued', 'sent') AND coalesce(l.sent_at, l.created_at) > p_now - interval '2 days')
    ))
  ORDER BY d.id, d.priority
$$;
