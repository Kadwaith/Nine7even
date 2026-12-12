import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';

interface ProtectedCustomerRouteProps {
  children: ReactNode;
  requireCreator?: boolean;
}

export function ProtectedCustomerRoute({
  children,
  requireCreator = false,
}: ProtectedCustomerRouteProps) {
  const { user, communityProfile, role, isLoading } = useCustomerAuth();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-360 px-6 py-24 text-xs tracking-[0.2em] uppercase text-brand-muted lg:px-16">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-lg px-6 py-16 lg:py-24">
        <div className="space-y-4 border border-brand-black bg-brand-white p-8">
          <p className="font-display text-[11px] font-bold tracking-[0.16em] uppercase text-brand-muted">
            Sign In Required
          </p>
          <h1 className="font-display text-2xl font-black uppercase tracking-tight text-brand-black">
            {requireCreator ? 'NINE7EVEN® Creator Portal' : 'Member Area'}
          </h1>
          <p className="text-sm leading-relaxed text-brand-muted">
            Please sign in with Google or your NINE7EVEN member account to continue.
          </p>
          <GoogleSignInButton returnTo={window.location.pathname} />
          <Link
            to="/account"
            className="font-display inline-flex h-11 w-full items-center justify-center rounded-xs bg-brand-black px-5 text-xs font-bold uppercase tracking-[0.06em] text-brand-white transition-colors hover:bg-brand-charcoal"
          >
            Sign In With Email
          </Link>
        </div>
      </section>
    );
  }

  if (communityProfile?.isSuspended) {
    return (
      <section className="mx-auto max-w-lg px-6 py-16 lg:py-24">
        <div className="space-y-3 border border-brand-black bg-brand-offwhite p-8">
          <h1 className="font-display text-2xl font-black uppercase text-brand-black">
            Account Suspended
          </h1>
          <p className="text-sm text-brand-muted">
            Your community profile is currently suspended by moderation. Contact support for help.
          </p>
          <Link to="/contact" className="text-xs font-bold uppercase underline">
            Contact Studio Support
          </Link>
        </div>
      </section>
    );
  }

  if (requireCreator && role !== 'creator' && role !== 'admin') {
    return <>{children}</>;
  }

  return <>{children}</>;
}
