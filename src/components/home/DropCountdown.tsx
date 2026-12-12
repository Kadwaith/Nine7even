import { useEffect, useState } from 'react';

interface DropCountdownProps {
  label: string;
  targetIso: string | null;
}

function getRemainingParts(targetMs: number, nowMs: number) {
  const diff = Math.max(0, targetMs - nowMs);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { diff, days, hours, minutes, seconds };
}

export function DropCountdown({ label, targetIso }: DropCountdownProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const targetMs = targetIso ? new Date(targetIso).getTime() : NaN;

  useEffect(() => {
    if (!Number.isFinite(targetMs) || targetMs <= Date.now()) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [targetMs]);

  if (!Number.isFinite(targetMs) || targetMs <= nowMs) {
    return null;
  }

  const { days, hours, minutes, seconds } = getRemainingParts(targetMs, nowMs);
  const pad = (v: number) => String(v).padStart(2, '0');

  return (
    <section
      aria-label="Drop countdown"
      className="border-b border-brand-border bg-brand-offwhite px-6 py-3.5"
    >
      <div className="mx-auto flex max-w-360 flex-wrap items-center justify-between gap-4 lg:px-10">
        <span className="font-display text-[11px] font-bold tracking-[0.16em] uppercase text-brand-muted">
          {label.trim() || 'NEXT RELEASE ARCHIVE'}
        </span>
        <div
          aria-live="off"
          className="font-display tabular-nums flex items-center gap-3 text-xs font-bold tracking-[0.12em] text-brand-black sm:text-sm"
        >
          <span>{pad(days)}D</span>
          <span className="text-brand-grey" aria-hidden="true">
            /
          </span>
          <span>{pad(hours)}H</span>
          <span className="text-brand-grey" aria-hidden="true">
            /
          </span>
          <span>{pad(minutes)}M</span>
          <span className="text-brand-grey" aria-hidden="true">
            /
          </span>
          <span>{pad(seconds)}S</span>
        </div>
      </div>
    </section>
  );
}
