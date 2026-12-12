import { MessageSquareQuote, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { Button } from '@/components/common/Button';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import {
  fetchMyTestimonials,
  fetchPublicTestimonials,
  submitBrandTestimonial,
} from '@/services/testimonialService';
import type { BrandTestimonial } from '@/types';
import { cn } from '@/utils/cn';

export function TestimonialsSection() {
  const { user, profile, signIn, signUp, signOut } = useCustomerAuth();
  const [testimonials, setTestimonials] = useState<BrandTestimonial[]>([]);
  const [myPending, setMyPending] = useState<BrandTestimonial[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [panelOpen, setPanelOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [authorName, setAuthorName] = useState(profile?.fullName ?? '');
  const [location, setLocation] = useState(profile?.city ?? '');
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchPublicTestimonials()
      .then((rows) => {
        if (active) setTestimonials(rows);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!user) return;
    void fetchMyTestimonials().then((pending) => {
      if (active) setMyPending(pending);
    });
    return () => {
      active = false;
    };
  }, [user]);

  const userEmail = user?.email ?? null;
  const visiblePending = user ? myPending : [];

  const handleCustomerAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    setAuthNotice(null);

    try {
      if (authMode === 'signin') {
        await signIn(authEmail, authPassword);
        setAuthPassword('');
      } else {
        const res = await signUp(authEmail, authPassword);
        setAuthPassword('');
        if (res.needsConfirmation) {
          setAuthNotice(
            'Account created! Please check your inbox to verify your email, then sign in above.'
          );
          setAuthMode('signin');
        }
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOutCustomer = async () => {
    await signOut();
    setMyPending([]);
  };

  const handleSubmitTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitNotice(null);
    try {
      const created = await submitBrandTestimonial({
        authorName,
        location,
        rating,
        quote,
      });
      setMyPending((prev) => [created, ...prev]);
      setAuthorName('');
      setLocation('');
      setRating(5);
      setQuote('');
      setSubmitNotice(
        'Thank you! Your testimonial has been submitted and will appear after Admin approval.'
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit testimonial.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-labelledby="community-voice-heading"
      className="mx-auto w-full max-w-360 px-6 lg:px-16"
    >
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3 lg:mb-10">
        <div className="space-y-1">
          <h2
            id="community-voice-heading"
            className="font-display text-lg font-extrabold uppercase tracking-tight text-brand-black lg:text-[28px] lg:font-black"
          >
            COMMUNITY VOICE
          </h2>
          <p className="text-xs text-brand-muted">
            Words from registered NINE7EVEN® community members.
          </p>
        </div>

        <Button variant="outline" size="sm" onClick={() => setPanelOpen((prev) => !prev)}>
          <MessageSquareQuote className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{panelOpen ? 'Close Form' : 'Share Your Feedback'}</span>
        </Button>
      </div>

      {panelOpen && (
        <div className="mb-8 border border-brand-black bg-brand-surface p-6">
          {!userEmail ? (
            <form onSubmit={handleCustomerAuth} className="max-w-lg space-y-4">
              <div className="space-y-1">
                <h3 className="font-display text-sm font-extrabold uppercase text-brand-black">
                  {authMode === 'signin'
                    ? 'Sign In to Share Your Feedback'
                    : 'Create a NINE7EVEN Account'}
                </h3>
                <p className="text-xs text-brand-muted">
                  A registered account is required to leave a brand testimonial. No purchase needed.
                </p>
              </div>

              {authError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {authError}
                </p>
              )}
              {authNotice && (
                <p role="status" className="border border-brand-black bg-brand-white p-3 text-xs">
                  {authNotice}
                </p>
              )}

              <GoogleSignInButton returnTo="/" onError={(msg) => setAuthError(msg)} />

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="testimonial-auth-email"
                    className="font-display mb-1 block text-xs font-bold uppercase"
                  >
                    Email
                  </label>
                  <input
                    id="testimonial-auth-email"
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="testimonial-auth-password"
                    className="font-display mb-1 block text-xs font-bold uppercase"
                  >
                    Password
                  </label>
                  <input
                    id="testimonial-auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" variant="primary" size="sm" disabled={authBusy}>
                  {authBusy
                    ? 'Please wait...'
                    : authMode === 'signin'
                      ? 'Sign In'
                      : 'Create Account'}
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode((prev) => (prev === 'signin' ? 'signup' : 'signin'));
                    setAuthError(null);
                  }}
                  className="cursor-pointer text-xs font-medium underline underline-offset-4 text-brand-muted hover:text-brand-black"
                >
                  {authMode === 'signin'
                    ? 'Need an account? Register here'
                    : 'Already registered? Sign in'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmitTestimonial} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-border pb-3">
                <div>
                  <h3 className="font-display text-sm font-extrabold uppercase text-brand-black">
                    Submit a Brand Testimonial
                  </h3>
                  <p className="text-xs text-brand-muted">
                    Signed in as <span className="font-medium text-brand-black">{userEmail}</span> ·
                    Submissions publish after Admin approval.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOutCustomer()}
                  className="cursor-pointer text-xs uppercase underline underline-offset-4 text-brand-muted hover:text-brand-black"
                >
                  Sign Out
                </button>
              </div>

              {submitError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {submitError}
                </p>
              )}
              {submitNotice && (
                <p role="status" className="border border-brand-black bg-brand-white p-3 text-xs">
                  {submitNotice}
                </p>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="testimonial-author"
                    className="font-display mb-1 block text-xs font-bold uppercase"
                  >
                    Display Name *
                  </label>
                  <input
                    id="testimonial-author"
                    type="text"
                    required
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="e.g. Aarav K."
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="testimonial-location"
                    className="font-display mb-1 block text-xs font-bold uppercase"
                  >
                    City (Optional)
                  </label>
                  <input
                    id="testimonial-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Mumbai"
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>

                <div>
                  <span className="font-display mb-1 block text-xs font-bold uppercase">
                    Rating *
                  </span>
                  <div
                    className="flex items-center gap-1 pt-1"
                    role="radiogroup"
                    aria-label="Rating"
                  >
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRating(value)}
                        aria-label={`${value} star${value > 1 ? 's' : ''}`}
                        aria-pressed={value === rating}
                        className="cursor-pointer p-1 text-brand-black transition-transform hover:scale-110"
                      >
                        <Star
                          className={cn(
                            'h-5 w-5',
                            value <= rating ? 'fill-brand-black' : 'text-brand-grey'
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-3">
                  <label
                    htmlFor="testimonial-quote"
                    className="font-display mb-1 block text-xs font-bold uppercase"
                  >
                    Your Experience with NINE7EVEN® *
                  </label>
                  <textarea
                    id="testimonial-quote"
                    rows={3}
                    required
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    placeholder="Share your thoughts on our aesthetic, studio drops, or community..."
                    className="w-full rounded-xs border border-brand-border bg-brand-white px-3 py-2 text-sm focus:border-brand-black focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? 'Submitting...' : 'Submit Testimonial'}
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {visiblePending.length > 0 && (
        <div className="mb-6 space-y-2 border border-brand-border bg-brand-offwhite p-4">
          <p className="font-display text-xs font-bold uppercase text-brand-black">
            Your Pending Submissions ({visiblePending.length})
          </p>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {visiblePending.map((item) => (
              <div key={item.id} className="border border-brand-border bg-brand-white p-3 text-xs">
                <div className="mb-1 flex items-center justify-between">
                  <span className="font-bold">{item.authorName}</span>
                  <span className="rounded-xs bg-brand-offwhite px-2 py-0.5 text-[10px] font-bold uppercase text-brand-charcoal">
                    Pending Approval
                  </span>
                </div>
                <p className="text-brand-muted">&ldquo;{item.quote}&rdquo;</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-6">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-xs border border-brand-border bg-brand-surface"
            />
          ))}
        </div>
      ) : testimonials.length === 0 ? (
        <div className="border border-brand-border bg-brand-surface p-6 text-sm text-brand-muted">
          No published customer testimonials yet. Registered members can click{' '}
          <strong>Share Your Feedback</strong> above to submit the first story.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
          {testimonials.map((entry) => (
            <article
              key={entry.id}
              className="flex h-full flex-col justify-between gap-4 border border-brand-border bg-brand-white p-5 lg:p-7"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-brand-black">
                  <div>
                    <h3 className="font-display text-[13px] font-bold tracking-wide lg:text-sm">
                      {entry.authorName}
                    </h3>
                    {entry.location && (
                      <p className="text-[11px] tracking-[0.12em] uppercase text-brand-muted">
                        {entry.location}
                      </p>
                    )}
                  </div>
                  <div
                    className="flex items-center gap-0.5"
                    aria-label={`${entry.rating} out of 5 stars`}
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          'h-3.5 w-3.5',
                          i < entry.rating
                            ? 'fill-brand-black text-brand-black'
                            : 'text-brand-border'
                        )}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                </div>
                <p className="font-editorial text-lg leading-snug italic text-brand-charcoal">
                  &ldquo;{entry.quote}&rdquo;
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
