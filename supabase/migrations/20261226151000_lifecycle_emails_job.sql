-- Runs the emails every 15 minutes. The function does nothing while email_settings.sending is false.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

SELECT vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'lifecycle_emails_job', 'The email job shows this to the edge function lifecycle-emails')
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name = 'lifecycle_emails_job');

SELECT cron.schedule('lifecycle-emails', '*/15 * * * *', $$
  SELECT net.http_post(
    url := 'https://flxwvhjyfgsukfjizvyx.supabase.co/functions/v1/lifecycle-emails',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-job-secret', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'lifecycle_emails_job')),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
$$);
