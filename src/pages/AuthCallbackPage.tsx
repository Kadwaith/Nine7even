import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import { getSupabaseClient } from '@/lib/supabase';
import { OAUTH_RETURN_KEY, formatAuthErrorMessage } from '@/utils/authErrors';

export function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshCommunityProfile } = useCustomerAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const finishAuth = async () => {
      const errorDesc = searchParams.get('error_description') || searchParams.get('error');
      if (errorDesc) {
        if (active) setError(formatAuthErrorMessage(errorDesc));
        return;
      }

      const supabase = getSupabaseClient();
      if (!supabase) {
        if (active) setError('Supabase is not configured.');
        return;
      }

      try {
        const code = searchParams.get('code');
        if (code) {
          const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeErr) throw exchangeErr;
        } else {
          await supabase.auth.getSession();
        }

        await refreshCommunityProfile();
        let nextPath = '/account';
        try {
          const saved = window.sessionStorage.getItem(OAUTH_RETURN_KEY);
          if (saved && saved.startsWith('/')) nextPath = saved;
          window.sessionStorage.removeItem(OAUTH_RETURN_KEY);
        } catch {
          // Ignore storage access errors
        }

        if (active) {
          navigate(nextPath, { replace: true });
        }
      } catch (err) {
        if (active) {
          setError(formatAuthErrorMessage(err));
        }
      }
    };

    void finishAuth();
    return () => {
      active = false;
    };
  }, [searchParams, navigate, refreshCommunityProfile]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-4 px-6 py-24">
      <SeoHead
        title="Signing You In"
        description="Completing NINE7EVEN® authentication callback."
        canonicalPath="/auth/callback"
        noIndex
      />

      {error ? (
        <div role="alert" className="w-full space-y-4 border border-brand-black bg-brand-white p-6">
          <h1 className="font-display text-xl font-black uppercase text-brand-black">
            Sign-In Interrupted
          </h1>
          <p className="text-xs leading-relaxed text-brand-muted">{error}</p>
          <div className="flex flex-wrap gap-3">
            <Link to="/account">
              <Button size="sm">Return to Sign In</Button>
            </Link>
            <Link to="/">
              <Button variant="outline" size="sm">
                Back to Storefront
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="font-display text-xs font-bold tracking-[0.2em] uppercase text-brand-muted">
            Authenticating
          </p>
          <h1 className="font-display text-2xl font-black uppercase text-brand-black">
            Completing Google Sign-In...
          </h1>
          <p className="text-xs text-brand-muted">
            Setting up your NINE7EVEN® session and profile.
          </p>
        </div>
      )}
    </div>
  );
}
