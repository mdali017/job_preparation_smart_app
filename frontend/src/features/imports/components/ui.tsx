import { AlertCircle, Loader2 } from 'lucide-react';

/** Small building blocks shared by the import screens. */
export const CARD =
  'rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-5';
export const FIELD =
  'min-h-[44px] w-full rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 text-base text-[var(--text-primary)]';
export const TEXT_AREA = `${FIELD} py-2 leading-[1.7]`;
export const LABEL = 'mb-1 block text-sm font-medium text-[var(--text-secondary)]';

const BUTTON_STYLE = {
  primary: 'bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]',
  secondary:
    'border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-muted)]',
  danger:
    'border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--color-error)] hover:bg-[var(--color-error-bg)]',
} as const;

export function buttonClass(look: keyof typeof BUTTON_STYLE = 'secondary'): string {
  return `inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${BUTTON_STYLE[look]}`;
}

interface ButtonProps extends React.ComponentProps<'button'> {
  look?: keyof typeof BUTTON_STYLE;
  busy?: boolean;
}

export function Button({ look, busy = false, disabled, children, ...rest }: ButtonProps) {
  return (
    <button type="button" {...rest} disabled={disabled || busy} className={buttonClass(look)}>
      {busy ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="flex gap-2 rounded-lg bg-[var(--color-error-bg)] px-3 py-2.5 text-sm text-[var(--color-error)]"
    >
      <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
