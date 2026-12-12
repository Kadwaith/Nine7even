import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from '@/services/env';

let client: SupabaseClient | null = null;

/**
 * Returns the configured Supabase browser client, or `null` when
 * `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are not yet set.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    return null;
  }

  if (!client) {
    client = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }

  return client;
}
