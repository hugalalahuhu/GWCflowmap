import { createClient } from '@supabase/supabase-js';
import { config, configProblems } from './config';

export const supabase = configProblems().length ? null : createClient(config.supabaseUrl, config.supabaseKey);

export function friendlyError(error) {
  const message = error?.message ?? String(error);
  if (!navigator.onLine) return 'You appear to be offline. Check your connection and try again.';
  if (/fetch|network|load failed/i.test(message)) return 'Could not reach the review server. Check your connection and try again.';
  if (error?.code === '23505') return 'You have already reviewed this shop. Close this form and reopen it to edit your review.';
  if (error?.code === '23514') return 'Answer at least one availability or rating question.';
  if (error?.code === '42P01' || error?.code === 'PGRST205') return 'The database is not set up yet. Run supabase/schema.sql in your Supabase project.';
  if (/invalid login credentials/i.test(message)) return 'That email and password do not match.';
  if (/email not confirmed/i.test(message)) return 'Confirm your email first, using the link we sent you.';
  if (/jwt|api key/i.test(message)) return 'The server rejected the request. Log in again, or check the Supabase keys.';
  return message;
}
