-- The website calls this when someone opens their dashboard. The job only sees sessions that still exist when it runs, so it misses a short visit,
-- and it can't tell a password reset from a reset after which someone went on to use the website.
CREATE FUNCTION public.note_website_use() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  INSERT INTO public.email_web_users (user_id) SELECT p.id FROM public.profiles p WHERE p.id = auth.uid() ON CONFLICT (user_id) DO NOTHING
$$;
REVOKE ALL ON FUNCTION public.note_website_use() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.note_website_use() TO authenticated;
