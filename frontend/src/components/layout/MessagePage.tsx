import { AppHeader } from './AppHeader';

interface MessagePageProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  action: React.ReactNode;
}

/** A page that has nothing to show but a short explanation and a way on. */
export function MessagePage({ icon, title, children, action }: MessagePageProps) {
  return (
    <div className="min-h-dvh bg-[var(--bg-page)]">
      <AppHeader />
      <main className="mx-auto flex w-full max-w-screen-xl items-center justify-center px-4 py-14 sm:px-6">
        <div className="w-full max-w-md rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-center shadow-xs sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-error-bg)] text-[var(--color-error)]">
            {icon}
          </div>
          <h1 className="mt-4 text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">{title}</h1>
          <p className="mt-2 text-base text-[var(--text-secondary)]">{children}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div>
        </div>
      </main>
    </div>
  );
}
