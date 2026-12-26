import Link from 'next/link';
import { BookOpenCheck } from 'lucide-react';

interface AppHeaderProps {
  rightSlot?: React.ReactNode;
}

export function AppHeader({ rightSlot }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
      <div className="mx-auto flex min-h-[60px] w-full max-w-screen-xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 text-[var(--text-primary)]"
        >
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-primary)] text-white">
            <BookOpenCheck className="h-5 w-5" />
          </span>
          <span className="whitespace-nowrap text-base font-bold sm:text-lg">চাকরি প্রস্তুতি</span>
        </Link>
        {rightSlot ? <div className="flex items-center gap-2">{rightSlot}</div> : null}
      </div>
    </header>
  );
}
