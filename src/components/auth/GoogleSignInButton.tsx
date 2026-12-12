import { useState } from 'react';
import { useCustomerAuth } from '@/hooks/useCustomerAuth';
import { formatAuthErrorMessage } from '@/utils/authErrors';
import { cn } from '@/utils/cn';

interface GoogleSignInButtonProps {
  returnTo?: string;
  label?: string;
  onError?: (message: string) => void;
  className?: string;
}

export function GoogleSignInButton({
  returnTo,
  label = 'Continue with Google',
  onError,
  className,
}: GoogleSignInButtonProps) {
  const { signInWithGoogle } = useCustomerAuth();
  const [busy, setBusy] = useState(false);

  const handleClick = async () => {
    setBusy(true);
    try {
      await signInWithGoogle(returnTo);
    } catch (err) {
      onError?.(formatAuthErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void handleClick()}
      className={cn(
        'font-display inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xs border border-brand-black bg-brand-white px-4 text-xs font-bold tracking-[0.06em] uppercase text-brand-black transition-colors hover:bg-brand-offwhite disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
        <path
          fill="#4285F4"
          d="M23.5 12.27c0-.85-.08-1.68-.22-2.47H12v4.67h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3a7.17 7.17 0 0 1-10.67-3.77H1.39v3.1A12 12 0 0 0 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.39 14.32a7.2 7.2 0 0 1 0-4.64V6.58H1.39a12 12 0 0 0 0 10.84l4-3.1z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.39 6.58l4 3.1A7.17 7.17 0 0 1 12 4.75z"
        />
      </svg>
      <span>{busy ? 'Connecting to Google...' : label}</span>
    </button>
  );
}
