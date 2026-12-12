import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AdminLoginPage } from '@/admin/AdminLoginPage';
import { getSupabaseClient } from '@/lib/supabase';
import { type AdminAuthState, getAdminAuthState } from '@/services/authService';
import { isSupabaseConfigured } from '@/services/env';

interface AdminAuthGuardProps {
  children: (ctx: {
    userEmail: string;
    isAdmin: boolean;
    isFinanceAdmin: boolean;
    isSuperAdmin: boolean;
  }) => ReactNode;
}

export function AdminAuthGuard({ children }: AdminAuthGuardProps) {
  const [authState, setAuthState] = useState<AdminAuthState | null>(null);

  const loadAuth = useCallback(async () => {
    const next = await getAdminAuthState();
    setAuthState(next);
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      const next = await getAdminAuthState();
      if (active) setAuthState(next);
    };
    void init();

    const supabase = getSupabaseClient();
    const subscription = supabase?.auth.onAuthStateChange(() => {
      void loadAuth();
    });

    return () => {
      active = false;
      subscription?.data.subscription.unsubscribe();
    };
  }, [loadAuth]);

  if (!authState) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-brand-surface text-xs tracking-[0.2em] uppercase text-brand-muted">
        Verifying Admin Access...
      </div>
    );
  }

  const hasAnyAdminRole = authState.isAdmin || authState.isFinanceAdmin || authState.isSuperAdmin;

  if (!authState.isConfigured || !authState.user || !hasAnyAdminRole) {
    return (
      <AdminLoginPage
        isSupabaseConfigured={isSupabaseConfigured}
        unauthorizedEmail={
          authState.user && !hasAnyAdminRole ? (authState.user.email ?? 'user') : null
        }
        unauthorizedUserId={authState.user && !hasAnyAdminRole ? authState.user.id : null}
        authError={authState.authError}
        onAuthSuccess={loadAuth}
      />
    );
  }

  return (
    <>
      {children({
        userEmail: authState.user.email ?? 'Admin',
        isAdmin: authState.isAdmin,
        isFinanceAdmin: authState.isFinanceAdmin,
        isSuperAdmin: authState.isSuperAdmin,
      })}
    </>
  );
}
