import { MessageCircle, Phone } from 'lucide-react';
import { useState } from 'react';
import { Breadcrumb } from '@/components/common/Breadcrumb';
import { Button } from '@/components/common/Button';
import { SeoHead } from '@/components/common/SeoHead';
import { trackContactClick } from '@/services/analytics';
import { submitContactInquiry } from '@/services/engagementService';
import { env } from '@/services/env';

function formatPhoneDisplay(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2)}`;
  }
  return raw;
}

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const whatsappDigits = env.whatsappNumber || '916362433534';
  const rawPhone = env.phoneNumber || '+916362433534';
  const displayNumber = formatPhoneDisplay(rawPhone);

  const whatsappUrl = `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
    'Hello NINE7EVEN® Studio, I would like assistance with an order or product.'
  )}`;
  const phoneUrl = `tel:${rawPhone.replace(/\s+/g, '')}`;

  const handleInquirySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMessage(null);
    try {
      const res = await submitContactInquiry({ name, email, message });
      setStatusMessage({ ok: true, text: res.message });
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      setStatusMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to send your inquiry right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <SeoHead
        title="Contact Us"
        description="Reach NINE7EVEN® Studio support directly via WhatsApp (+91 6362433534), Studio Phone, or inquiry form."
        canonicalPath="/contact"
      />

      <div className="mx-auto max-w-6xl px-6 py-10 lg:px-16 lg:py-16">
        <div className="mb-10 border-b border-brand-border pb-6">
          <Breadcrumb items={[{ label: 'HOME', to: '/' }, { label: 'CONTACT' }]} />
          <p className="font-mono-tech mt-4 text-[10px] font-bold tracking-[0.2em] uppercase text-brand-accent">
            CLIENT CONCIERGE // DIRECT SUPPORT
          </p>
          <h1 className="font-display mt-2 text-3xl font-black uppercase tracking-tight text-brand-black lg:text-4xl">
            Contact NINE7EVEN®
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-brand-muted">
            Questions about sizing, drops, gift orders, or deliveries? Reach our studio team
            directly via WhatsApp, phone, or the inquiry form below.
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[0.95fr_1.25fr]">
          <div className="space-y-4">
            <div className="flex flex-col justify-between gap-4 border border-brand-black bg-brand-white p-6">
              <div className="space-y-2">
                <p className="font-mono-tech text-[10px] font-bold tracking-[0.18em] uppercase text-brand-muted">
                  01 // INSTANT MESSAGING
                </p>
                <div className="font-display flex items-center gap-2 text-sm font-extrabold uppercase text-brand-black">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>WhatsApp Support</span>
                </div>
                <p className="text-sm text-brand-charcoal">
                  Direct studio conversation on{' '}
                  <span className="font-mono-tech font-bold">{displayNumber}</span>.
                </p>
              </div>
              <div>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackContactClick('whatsapp')}
                  className="inline-flex"
                >
                  <Button variant="primary" size="md">
                    Message on WhatsApp
                  </Button>
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 border border-brand-border bg-brand-surface p-6">
              <div className="space-y-2">
                <p className="font-mono-tech text-[10px] font-bold tracking-[0.18em] uppercase text-brand-muted">
                  02 // STUDIO PHONE
                </p>
                <div className="font-display flex items-center gap-2 text-sm font-extrabold uppercase text-brand-black">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span>Call Studio Support</span>
                </div>
                <p className="text-sm text-brand-charcoal">
                  Speak with client care at{' '}
                  <span className="font-mono-tech font-bold">{displayNumber}</span>.
                </p>
              </div>
              <div>
                <a
                  href={phoneUrl}
                  onClick={() => trackContactClick('phone')}
                  className="inline-flex"
                >
                  <Button variant="secondary" size="md">
                    Call {displayNumber}
                  </Button>
                </a>
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleInquirySubmit(e)}
            noValidate
            className="space-y-5 border border-brand-border bg-brand-white p-6 sm:p-8"
          >
            <div className="border-b border-brand-border pb-3">
              <p className="font-mono-tech text-[10px] font-bold tracking-[0.18em] uppercase text-brand-muted">
                03 // DIRECT MESSAGE
              </p>
              <h2 className="font-display mt-1 text-base font-extrabold uppercase tracking-wider text-brand-black">
                Send an Inquiry
              </h2>
            </div>

            <div>
              <label
                htmlFor="contact-name"
                className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
              >
                Your Name *
              </label>
              <input
                id="contact-name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-4 py-2.5 text-sm text-brand-black focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="contact-email"
                className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
              >
                Email Address *
              </label>
              <input
                id="contact-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xs border border-brand-border bg-brand-white px-4 py-2.5 text-sm text-brand-black focus:border-brand-black focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="contact-message"
                className="font-display mb-1.5 block text-xs font-bold uppercase text-brand-black"
              >
                Message *
              </label>
              <textarea
                id="contact-message"
                name="message"
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share your question, order number, or sizing query..."
                className="w-full rounded-xs border border-brand-border bg-brand-white px-4 py-2.5 text-sm text-brand-black focus:border-brand-black focus:outline-none"
              />
            </div>

            {statusMessage && (
              <div
                role={statusMessage.ok ? 'status' : 'alert'}
                className={
                  statusMessage.ok
                    ? 'border border-brand-black bg-brand-offwhite p-3 text-xs font-medium text-brand-black'
                    : 'border border-red-300 bg-red-50 p-3 text-xs font-medium text-red-900'
                }
              >
                {statusMessage.text}
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={submitting}
              className="w-full sm:w-auto"
            >
              {submitting ? 'Sending Inquiry...' : 'Send Message'}
            </Button>
          </form>
        </div>
      </div>
    </>
  );
}
