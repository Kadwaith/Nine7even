import { MessageCircle, Phone } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { subscribeNewsletter } from '@/services/engagementService';
import { env } from '@/services/env';

const SHOP_LINKS = [
  { label: 'New Arrivals', to: '/collections/new-arrivals' },
  { label: 'Shop All', to: '/shop' },
  { label: 'Design Showcases', to: '/collective' },
  { label: 'Community', to: '/community' },
  { label: 'Brand Story', to: '/about' },
  { label: 'Size Guide', to: '/size-guide' },
];

const HELP_LINKS = [
  { label: 'FAQ', to: '/faq' },
  { label: 'Track Order', to: '/track-order' },
  { label: 'Shipping & Delivery', to: '/shipping-delivery' },
  { label: 'Returns & Exchanges', to: '/returns-exchanges' },
  { label: 'Contact Studio', to: '/contact' },
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Terms of Use', to: '/terms-of-use' },
];

export function Footer() {
  const [email, setEmail] = useState('');
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSubscribe = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubscribing(true);
    setStatusMessage(null);
    try {
      const res = await subscribeNewsletter(email);
      setStatusMessage(res.message);
      if (res.status !== 'already-subscribed') {
        setEmail('');
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to subscribe.');
    } finally {
      setIsSubscribing(false);
    }
  };

  return (
    <footer className="border-t border-brand-black bg-brand-black text-brand-offwhite">
      <div className="mx-auto flex max-w-360 flex-col gap-12 px-6 pt-14 pb-8 lg:gap-16 lg:px-16 lg:pt-20">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_0.8fr_1.2fr] lg:gap-12">
          <div className="flex flex-col gap-5">
            <div className="space-y-2">
              <p className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-brand-accent">
                ATELIER // INDIA
              </p>
              <Link
                to="/"
                className="font-display block text-2xl font-black tracking-tight uppercase text-brand-white"
              >
                NINE7EVEN®
              </Link>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-brand-offwhite/70">
              Architectural streetwear defined by sculpted silhouettes, heavyweight combed cotton,
              and high-contrast restraint. Designed and produced in small studio runs.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-brand-offwhite/85">
              {env.whatsappNumber ? (
                <a
                  href={`https://wa.me/${env.whatsappNumber}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4 hover:text-brand-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WhatsApp Studio</span>
                </a>
              ) : (
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-1.5 text-brand-offwhite/70 underline underline-offset-4 hover:text-brand-white"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WhatsApp Studio</span>
                </Link>
              )}

              {env.phoneNumber ? (
                <a
                  href={`tel:${env.phoneNumber.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4 hover:text-brand-white"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{env.phoneNumber}</span>
                </a>
              ) : (
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-1.5 text-brand-offwhite/70 underline underline-offset-4 hover:text-brand-white"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Call Studio</span>
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 md:contents">
            <div className="flex flex-col gap-4 border-l border-white/10 pl-0 md:pl-6">
              <h2 className="font-mono-tech text-[11px] font-bold tracking-[0.16em] uppercase text-brand-offwhite/60">
                01 / ARCHIVE
              </h2>
              <ul className="flex flex-col gap-3 text-sm text-brand-offwhite/80">
                {SHOP_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link to={link.to} className="transition-colors hover:text-brand-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-4 border-l border-white/10 pl-0 md:pl-6">
              <h2 className="font-mono-tech text-[11px] font-bold tracking-[0.16em] uppercase text-brand-offwhite/60">
                02 / CLIENT CARE
              </h2>
              <ul className="flex flex-col gap-3 text-sm text-brand-offwhite/80">
                {HELP_LINKS.map((link) => (
                  <li key={link.label}>
                    <Link to={link.to} className="transition-colors hover:text-brand-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-4 border-l border-white/10 pl-0 lg:pl-6">
            <h2 className="font-mono-tech text-[11px] font-bold tracking-[0.16em] uppercase text-brand-offwhite/60">
              03 / DISPATCH LIST
            </h2>
            <p className="text-sm leading-relaxed text-brand-offwhite/70">
              Receive early drop access, seasonal archive notes, and limited capsule releases.
            </p>
            <form onSubmit={handleSubscribe} noValidate className="flex flex-col gap-2">
              <div className="flex w-full overflow-hidden border border-white/25 bg-white/5">
                <label htmlFor="newsletter-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="newsletter-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address…"
                  className="min-w-0 flex-1 bg-transparent px-4 py-3 text-[13px] text-brand-white placeholder:text-brand-offwhite/45 focus-visible:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSubscribing}
                  className="font-display shrink-0 cursor-pointer bg-brand-offwhite px-5 py-3 text-[11px] font-extrabold tracking-[0.12em] uppercase text-brand-black transition-colors hover:bg-brand-white disabled:opacity-50"
                >
                  {isSubscribing ? '…' : 'Join'}
                </button>
              </div>
              {statusMessage && (
                <p role="status" className="text-xs text-brand-offwhite/80">
                  {statusMessage}
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Monumental Architectural Wordmark Signature */}
        <div className="overflow-hidden border-t border-white/15 pt-8">
          <p
            aria-hidden="true"
            className="font-display select-none text-center text-[clamp(3.2rem,13vw,10.5rem)] leading-[0.82] font-black tracking-tighter uppercase text-white/10"
          >
            NINE7EVEN®
          </p>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-[12px] text-brand-offwhite/55 sm:flex-row sm:items-center">
          <p>© 2026 NINE7EVEN Studio. Quietly Different.</p>
          <div className="flex flex-wrap items-center gap-6">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-brand-white"
            >
              Instagram
            </a>
            <a
              href="https://x.com"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-brand-white"
            >
              Twitter
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
