import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Headphones, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useCatalog } from '@/hooks/useCatalog';
import { useReducedMotionPref } from '@/hooks/useReducedMotionPref';
import {
  askAiStylist,
  type AiRecommendedProduct,
  type AiStylistMessage,
} from '@/services/aiAssistantService';
import { trackCustomEvent } from '@/services/analytics';
import { formatCurrencyInr } from '@/utils/format';

const QUICK_PROMPTS = [
  'Oversized hoodies under ₹5,000',
  'How do NINE7EVEN® fits run?',
  'Shipping & return policy',
  'Track my order status',
];

export function AiStylistDrawer() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [providerMode, setProviderMode] = useState<string>('grounded');
  const [messages, setMessages] = useState<AiStylistMessage[]>([
    {
      role: 'assistant',
      content:
        'Welcome to NINE7EVEN® Concierge. Ask about silhouettes, fabric GSM, size guidance, shipping, or verified orders.',
    },
  ]);
  const [recommendations, setRecommendations] = useState<AiRecommendedProduct[]>([]);

  const { products } = useCatalog();
  const location = useLocation();
  const reducedMotion = useReducedMotionPref();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open]);

  useEffect(() => {
    if (!open || !scrollContainerRef.current) return;
    scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
  }, [messages, recommendations, busy, open]);

  const submitPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || busy) return;

    const nextMessages: AiStylistMessage[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setBusy(true);
    trackCustomEvent('ai_stylist_query', { query_length: trimmed.length, path: location.pathname });

    try {
      const res = await askAiStylist(nextMessages, location.pathname);
      setProviderMode(res.providerMode);
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply }]);

      if (res.matchedProducts.length > 0) {
        setRecommendations(res.matchedProducts);
      } else if (/(hoodie|tee|shirt|cargo|pant|jacket|compare|recommend|suggest)/i.test(trimmed)) {
        const tokens = trimmed
          .toLowerCase()
          .split(/\s+/)
          .filter((t) => t.length > 2);
        const localMatches = products
          .filter(
            (p) =>
              p.isAvailable &&
              tokens.some((t) =>
                `${p.name} ${p.category} ${p.description} ${p.fabricAndCare ?? ''}`
                  .toLowerCase()
                  .includes(t)
              )
          )
          .slice(0, 3)
          .map((p) => ({
            id: p.id,
            slug: p.slug,
            name: p.name,
            priceInr: p.priceInr,
            category: p.category,
            fit: p.fitAndSize ?? 'Oversized Architecture',
            material: p.fabricAndCare ?? 'Heavyweight Combed Cotton',
            sizesAvailable: Array.from(
              new Set(p.variants.filter((v) => v.stockQuantity > 0).map((v) => v.size))
            ),
            colors: Array.from(new Set(p.variants.map((v) => v.colorName))),
            image: p.images[0] || '/images/cat-oversized.png',
          }));
        setRecommendations(localMatches);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex flex-col items-end">
      <AnimatePresence>
        {open && (
          <motion.section
            role="dialog"
            aria-label="NINE7EVEN AI Stylist"
            initial={reducedMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: reducedMotion ? 0 : 0.2, ease: [0.19, 1, 0.22, 1] }}
            className="mb-2.5 flex h-[min(64vh,460px)] w-[min(calc(100vw-24px),360px)] flex-col overflow-hidden border border-brand-black bg-brand-white shadow-2xl"
          >
            <header className="flex shrink-0 items-center justify-between border-b border-brand-black bg-brand-black px-3.5 py-2.5 text-brand-offwhite">
              <div className="min-w-0">
                <p className="font-display flex items-center gap-1.5 text-[11px] font-black tracking-[0.14em] uppercase">
                  <Sparkles className="h-3.5 w-3.5 text-brand-accent" aria-hidden="true" />
                  <span>AI Stylist</span>
                  <span className="font-mono-tech text-[9px] font-normal text-white/60">
                    // {providerMode}
                  </span>
                </p>
                <p className="truncate text-[10px] text-white/70">
                  Sizing, fabric specs &amp; order assistance
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI Stylist"
                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center border border-white/25 text-brand-white transition-colors hover:border-white hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </header>

            <div
              ref={scrollContainerRef}
              className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3.5 py-3"
            >
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void submitPrompt(q)}
                    disabled={busy}
                    className="cursor-pointer border border-brand-border bg-brand-offwhite px-2 py-1 text-[10px] font-medium text-brand-black transition-colors hover:border-brand-black"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                {messages.map((m, idx) => (
                  <div
                    key={`${m.role}-${idx}`}
                    className={
                      m.role === 'user'
                        ? 'ml-6 border border-brand-black bg-brand-black p-2.5 text-xs leading-relaxed text-brand-white'
                        : 'mr-4 border border-brand-border bg-brand-offwhite p-2.5 text-xs leading-relaxed text-brand-black'
                    }
                  >
                    <p className="font-mono-tech mb-0.5 text-[9px] font-bold tracking-wider uppercase opacity-65">
                      {m.role === 'user' ? 'You' : 'Atelier Concierge'}
                    </p>
                    <p className="whitespace-pre-line">{m.content}</p>
                  </div>
                ))}
                {busy && (
                  <p className="text-[11px] italic text-brand-muted">
                    Consulting catalog &amp; specs...
                  </p>
                )}
              </div>

              {recommendations.length > 0 && (
                <div className="space-y-1.5 border-t border-brand-border pt-2.5">
                  <p className="font-mono-tech text-[9px] font-bold tracking-[0.16em] uppercase text-brand-muted">
                    Recommended Pieces
                  </p>
                  <div className="space-y-1.5">
                    {recommendations.map((rec) => (
                      <Link
                        key={rec.id}
                        to={`/products/${rec.slug}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-2.5 border border-brand-border bg-brand-white p-1.5 transition-colors hover:border-brand-black"
                      >
                        <img
                          src={rec.image}
                          alt={rec.name}
                          className="h-11 w-9 shrink-0 bg-brand-surface object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="font-display truncate text-[11px] font-bold uppercase text-brand-black">
                            {rec.name}
                          </p>
                          <p className="truncate text-[10px] text-brand-muted">
                            {formatCurrencyInr(rec.priceInr)} ·{' '}
                            {rec.sizesAvailable.join(', ') || 'Limited'}
                          </p>
                        </div>
                        <ArrowUpRight
                          className="h-3.5 w-3.5 shrink-0 text-brand-muted"
                          aria-hidden="true"
                        />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <footer className="shrink-0 space-y-2 border-t border-brand-border bg-brand-surface p-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void submitPrompt(input);
                }}
                className="flex items-center gap-1.5"
              >
                <label htmlFor="ai-stylist-input" className="sr-only">
                  Ask AI Stylist
                </label>
                <input
                  id="ai-stylist-input"
                  name="aiStylistPrompt"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask fit, fabric, or order status..."
                  className="min-w-0 flex-1 rounded-xs border border-brand-border bg-brand-white px-2.5 py-1.5 text-xs focus:border-brand-black focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  aria-label="Send question"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xs bg-brand-black text-brand-white disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </form>

              <div className="flex items-center justify-between text-[10px] text-brand-muted">
                <span>Need direct studio care?</span>
                <Link
                  to="/contact"
                  onClick={() => setOpen(false)}
                  className="font-display inline-flex items-center gap-1 font-bold uppercase text-brand-black underline underline-offset-4"
                >
                  <Headphones className="h-3 w-3" aria-hidden="true" />
                  <span>Contact Studio</span>
                </Link>
              </div>
            </footer>
          </motion.section>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next) trackCustomEvent('ai_stylist_open', { path: location.pathname });
            return next;
          });
        }}
        aria-expanded={open}
        aria-label={open ? 'Minimize NINE7EVEN AI Stylist' : 'Open NINE7EVEN AI Stylist'}
        title="NINE7EVEN® AI Stylist"
        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-brand-black bg-brand-black px-3 text-brand-white shadow-lg transition-transform duration-200 hover:scale-[1.03] hover:bg-brand-charcoal sm:h-9 sm:px-3.5"
      >
        {open ? (
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Sparkles className="h-3.5 w-3.5 text-brand-accent" aria-hidden="true" />
        )}
        <span className="font-display text-[10px] font-extrabold tracking-[0.12em] uppercase">
          {open ? 'Close' : 'AI Stylist'}
        </span>
      </button>
    </div>
  );
}
