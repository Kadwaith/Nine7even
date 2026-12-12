export const OAUTH_RETURN_KEY = 'nine7even_oauth_return_to';

/**
 * Formats Supabase OAuth or Auth errors into friendly, actionable messages.
 */
export function formatAuthErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Authentication failed.');
  const lower = raw.toLowerCase();

  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'Google Sign-In is not enabled yet in Supabase Auth -> Providers -> Google. Please enable Google OAuth with your Client ID & Secret or use Email sign-in.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please double-check and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address from your inbox link before signing in.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in or using Continue with Google.';
  }
  return raw;
}
