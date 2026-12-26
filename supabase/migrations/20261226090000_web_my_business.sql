-- Website only: one place for her business (name, address, logo, tax, deposit), used by quotes, invoices and labels.
-- Additive: no existing table, function or policy changes, so the mobile app is unaffected.
CREATE TABLE public.web_business (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  profile jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(profile) = 'object' AND pg_column_size(profile) < 16384),
  logo text CHECK (char_length(logo) <= 200000 AND logo ~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/=]+$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.web_business IS 'Website only. profile = name, address, contact, home state, tax, deposit, terms. A row here goes before web_quote_settings.business and web_label_settings.';
ALTER TABLE public.web_business ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.web_business FROM anon, authenticated;
GRANT SELECT, DELETE ON public.web_business TO authenticated;
GRANT INSERT (user_id, profile, logo), UPDATE (user_id, profile, logo) ON public.web_business TO authenticated;
CREATE POLICY "Users manage own business" ON public.web_business
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.web_business
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- The state she picked for the home-kitchen sentence. NULL: worked out from the words, as before.
ALTER TABLE public.web_label_settings ADD COLUMN state text CHECK (state ~ '^[A-Z]{2,3}$');
COMMENT ON COLUMN public.web_label_settings.state IS 'Home-kitchen rules of this state, see lib/cottage-food.js on the website.';
