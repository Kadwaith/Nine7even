import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabase';
import { isSupabaseConfigured } from '@/services/env';

export interface AdminAuthState {
  isConfigured: boolean;
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
  isFinanceAdmin: boolean;
  isSuperAdmin: boolean;
  authError: string | null;
}

export interface AdminCheckResult {
  isAdmin: boolean;
  isFinanceAdmin: boolean;
  isSuperAdmin: boolean;
  error: string | null;
}

function formatSupabaseError(err: {
  message: string;
  code?: string;
  hint?: string | null;
}): string {
  const parts = [err.message];
  if (err.code) parts.push(`code: ${err.code}`);
  if (err.hint) parts.push(`hint: ${err.hint}`);
  return parts.join(' — ');
}

function isMissingRelationError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === '42P01' ||
    err.code === 'PGRST205' ||
    Boolean(err.message?.toLowerCase().includes('does not exist'))
  );
}

export async function checkIsAdmin(userId: string): Promise<AdminCheckResult> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      isAdmin: false,
      isFinanceAdmin: false,
      isSuperAdmin: false,
      error: 'Supabase client is not configured.',
    };
  }

  const [adminRes, financeRes, superRes] = await Promise.all([
    supabase.from('admin_users').select('user_id').eq('user_id', userId).maybeSingle(),
    supabase.from('finance_admins').select('user_id').eq('user_id', userId).maybeSingle(),
    supabase.from('super_admins').select('user_id').eq('user_id', userId).maybeSingle(),
  ]);

  const criticalError =
    (adminRes.error && !isMissingRelationError(adminRes.error) ? adminRes.error : null) ??
    (financeRes.error && !isMissingRelationError(financeRes.error) ? financeRes.error : null) ??
    (superRes.error && !isMissingRelationError(superRes.error) ? superRes.error : null);

  const isSuperAdmin = Boolean(!superRes.error && superRes.data?.user_id);
  const isAdmin = isSuperAdmin || Boolean(!adminRes.error && adminRes.data?.user_id);
  const isFinanceAdmin = isSuperAdmin || Boolean(!financeRes.error && financeRes.data?.user_id);

  if (criticalError && !isAdmin && !isFinanceAdmin) {
    return {
      isAdmin: false,
      isFinanceAdmin: false,
      isSuperAdmin: false,
      error: formatSupabaseError(criticalError),
    };
  }

  return {
    isAdmin,
    isFinanceAdmin,
    isSuperAdmin,
    error: null,
  };
}

export async function getAdminAuthState(): Promise<AdminAuthState> {
  if (!isSupabaseConfigured) {
    return {
      isConfigured: false,
      session: null,
      user: null,
      isAdmin: false,
      isFinanceAdmin: false,
      isSuperAdmin: false,
      authError: null,
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      isConfigured: false,
      session: null,
      user: null,
      isAdmin: false,
      isFinanceAdmin: false,
      isSuperAdmin: false,
      authError: 'Supabase client failed to initialize.',
    };
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    return {
      isConfigured: true,
      session: null,
      user: null,
      isAdmin: false,
      isFinanceAdmin: false,
      isSuperAdmin: false,
      authError: formatSupabaseError(sessionError),
    };
  }

  if (!session?.user) {
    return {
      isConfigured: true,
      session: null,
      user: null,
      isAdmin: false,
      isFinanceAdmin: false,
      isSuperAdmin: false,
      authError: null,
    };
  }

  const adminCheck = await checkIsAdmin(session.user.id);
  return {
    isConfigured: true,
    session,
    user: session.user,
    isAdmin: adminCheck.isAdmin,
    isFinanceAdmin: adminCheck.isFinanceAdmin,
    isSuperAdmin: adminCheck.isSuperAdmin,
    authError: adminCheck.error,
  };
}

export async function signInAdmin(
  email: string,
  password: string
): Promise<{ ok: boolean; error?: string; isAdmin?: boolean }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ok: false,
      error: 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    return { ok: false, error: formatSupabaseError(error) };
  }

  if (!data.user) {
    return { ok: false, error: 'Authentication succeeded but no user profile was returned.' };
  }

  const adminCheck = await checkIsAdmin(data.user.id);
  return {
    ok: true,
    isAdmin: adminCheck.isAdmin || adminCheck.isFinanceAdmin,
    error: adminCheck.error ?? undefined,
  };
}

export async function signOutAdmin(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase.auth.signOut();
}
