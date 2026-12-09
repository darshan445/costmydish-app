-- CostMyDish: sign-up source on profiles (for reports by channel)
-- Paste into Supabase → SQL editor for the "CostMyDish" project and run once.
--
-- The website already writes these into auth user metadata on web sign-up (email and Google):
--   signup_source, signup_landing_page, signup_referrer, signup_utm (object), signup_method,
--   signup_platform, signup_first_seen_at
-- This copies them onto public.profiles so they can be queried and joined like any other column.
-- It does not change handle_new_user(); it adds its own trigger, so the app's sign-up is untouched.

alter table public.profiles
  add column if not exists signup_platform text,
  add column if not exists signup_method text,
  add column if not exists signup_source text,
  add column if not exists signup_landing_page text,
  add column if not exists signup_referrer text,
  add column if not exists signup_utm jsonb,
  add column if not exists signup_first_seen_at timestamptz;

create or replace function public.sync_signup_source()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  -- First value wins: later metadata edits never overwrite where someone came from
  update public.profiles p
  set
    signup_platform      = coalesce(p.signup_platform, meta->>'signup_platform'),
    signup_method        = coalesce(p.signup_method, meta->>'signup_method'),
    signup_source        = coalesce(p.signup_source, meta->>'signup_source'),
    signup_landing_page  = coalesce(p.signup_landing_page, meta->>'signup_landing_page'),
    signup_referrer      = coalesce(p.signup_referrer, meta->>'signup_referrer'),
    signup_utm           = coalesce(p.signup_utm, meta->'signup_utm'),
    signup_first_seen_at = coalesce(p.signup_first_seen_at, nullif(meta->>'signup_first_seen_at', '')::timestamptz)
  where p.id = new.id
    and meta ? 'signup_source';
  return new;
end;
$$;

-- Runs after handle_new_user (which creates the profile) on insert, and again when the website
-- adds the metadata after a Google sign-up (updateUser).
drop trigger if exists on_auth_user_signup_source on auth.users;
create trigger on_auth_user_signup_source
  after insert or update of raw_user_meta_data on auth.users
  for each row execute function public.sync_signup_source();

-- Backfill users who signed up before this ran
update public.profiles p
set
  signup_platform      = coalesce(p.signup_platform, u.raw_user_meta_data->>'signup_platform'),
  signup_method        = coalesce(p.signup_method, u.raw_user_meta_data->>'signup_method'),
  signup_source        = coalesce(p.signup_source, u.raw_user_meta_data->>'signup_source'),
  signup_landing_page  = coalesce(p.signup_landing_page, u.raw_user_meta_data->>'signup_landing_page'),
  signup_referrer      = coalesce(p.signup_referrer, u.raw_user_meta_data->>'signup_referrer'),
  signup_utm           = coalesce(p.signup_utm, u.raw_user_meta_data->'signup_utm'),
  signup_first_seen_at = coalesce(p.signup_first_seen_at, nullif(u.raw_user_meta_data->>'signup_first_seen_at', '')::timestamptz)
from auth.users u
where u.id = p.id
  and (u.raw_user_meta_data ? 'signup_source' or u.raw_user_meta_data ? 'signup_platform');

-- Example report: web sign-ups by source in the last 30 days
-- select signup_source, signup_landing_page, count(*)
-- from public.profiles
-- where signup_platform = 'web' and created_at > now() - interval '30 days'
-- group by 1, 2 order by 3 desc;
