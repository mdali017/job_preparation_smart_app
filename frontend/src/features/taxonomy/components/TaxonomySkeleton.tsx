export function TaxonomySkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" aria-busy="true" aria-label="লোড হচ্ছে">
      <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-5 lg:col-span-4">
        <div className="h-6 w-36 animate-pulse rounded bg-[var(--bg-muted)]" />
        <div className="mt-4 space-y-2.5">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-14 w-full animate-pulse rounded-lg bg-[var(--bg-muted)]"
            />
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-6 lg:col-span-8">
        <div className="h-7 w-48 animate-pulse rounded bg-[var(--bg-muted)]" />
        <div className="mt-5 space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-16 w-full animate-pulse rounded-lg bg-[var(--bg-muted)]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
