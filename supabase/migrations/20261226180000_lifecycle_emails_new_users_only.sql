-- All emails, also 5 to 7 (just paid, quiet subscriber, plan ended), only go to people who signed up after sending was turned on.
-- Before, those three also reached people who already had an account.
DO $m$
DECLARE
  v_old text := 'JOIN public.profiles p ON p.created_at >= s.started_at OR EXISTS (SELECT 1 FROM public.email_plans x WHERE x.user_id = p.id)';
  v_def text := pg_get_functiondef('public.email_due(timestamptz)'::regprocedure);
BEGIN
  IF position(v_old IN v_def) = 0 THEN RAISE EXCEPTION 'email_due does not look as expected'; END IF;
  EXECUTE replace(v_def, v_old, 'JOIN public.profiles p ON p.created_at >= s.started_at');
END $m$;
