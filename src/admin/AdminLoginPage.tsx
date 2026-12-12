import { AlertCircle, Lock, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { signInAdmin, signOutAdmin } from '@/services/authService';

interface AdminLoginPageProps {
  isSupabaseConfigured: boolean;
  unauthorizedEmail?: string | null;
  unauthorizedUserId?: string | null;
  authError?: string | null;
  onAuthSuccess: () => Promise<void>;
}

export function AdminLoginPage({
  isSupabaseConfigured,
  unauthorizedEmail,
  unauthorizedUserId,
  authError,
  onAuthSuccess,
}: AdminLoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Enter both your admin email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await signInAdmin(email, password);
      if (!res.ok) {
        setError(res.error ?? 'Sign in failed.');
        return;
      }
      await onAuthSuccess();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    await onAuthSuccess();
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-surface px-4 py-12">
      <SeoHead title="Admin Sign In" description="NINE7EVEN® protected admin login." noIndex />
      <div className="w-full max-w-md space-y-6 border border-brand-border bg-brand-white p-8">
        <div className="space-y-2 border-b border-brand-border pb-5">
          <div className="flex items-center justify-between">
            <span className="font-display text-sm font-black tracking-[0.18em] uppercase text-brand-black">
              NINE7EVEN® ADMIN
            </span>
            <Lock className="h-4 w-4 text-brand-muted" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-black uppercase text-brand-black">
            Admin Sign In
          </h1>
          <p className="text-xs text-brand-muted">
            Protected access via Supabase Auth &amp; Row Level Security.
          </p>
        </div>

        {!isSupabaseConfigured ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xs border border-brand-black bg-brand-offwhite p-4 text-xs leading-relaxed text-brand-black"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-2">
                <p className="font-display font-extrabold uppercase">Supabase Not Configured</p>
                <p className="text-brand-charcoal">
                  Admin access cannot be bypassed without Supabase Auth. To enable the Admin CMS:
                </p>
                <ol className="list-decimal space-y-1 pl-4 text-brand-charcoal">
                  <li>Create a free Supabase project.</li>
                  <li>
                    Run <code>supabase/schema.sql</code> in the Supabase SQL Editor.
                  </li>
                  <li>
                    Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
                    <code>.env.local</code>.
                  </li>
                  <li>
                    Create an Auth user and insert their UUID into <code>public.admin_users</code>.
                  </li>
                </ol>
              </div>
            </div>

            <Link to="/" className="block">
              <Button variant="outline" size="md" className="w-full">
                Return to Storefront
              </Button>
            </Link>
          </div>
        ) : unauthorizedEmail ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xs border border-brand-black bg-brand-offwhite p-4 text-xs text-brand-black"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1.5">
                <p className="font-display font-extrabold uppercase">
                  {authError ? 'Authorization Query Failed' : 'Access Denied'}
                </p>
                {authError ? (
                  <>
                    <p className="text-brand-charcoal">
                      Signed in as <strong>{unauthorizedEmail}</strong>, but checking{' '}
                      <code>public.admin_users</code> failed:
                    </p>
                    <p className="rounded-xs border border-brand-border bg-brand-white p-2 font-mono text-[11px] wrap-break-word text-brand-black">
                      {authError}
                    </p>
                  </>
                ) : (
                  <p className="text-brand-charcoal">
                    Signed in as <strong>{unauthorizedEmail}</strong>, which is not listed in{' '}
                    <code>public.admin_users</code>.
                  </p>
                )}
                {unauthorizedUserId && (
                  <p className="text-[11px] text-brand-muted">
                    User UUID: <code className="text-brand-black">{unauthorizedUserId}</code>
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              {authError && (
                <Button
                  variant="secondary"
                  size="md"
                  className="w-full"
                  onClick={() => void onAuthSuccess()}
                >
                  Retry Check
                </Button>
              )}
              <Button variant="primary" size="md" className="w-full" onClick={handleSignOut}>
                Sign Out
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
              >
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@yourdomain.com"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-4 py-3 text-sm text-brand-black focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-4 py-3 text-sm text-brand-black focus:border-brand-black focus:outline-none"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-brand-black">
                {error}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              disabled={isSubmitting}
              className="w-full"
            >
              {isSubmitting ? 'Verifying...' : 'Sign In to Admin'}
            </Button>

            <div className="pt-2 text-center">
              <Link to="/" className="text-xs text-brand-muted underline hover:text-brand-black">
                Back to Storefront
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
