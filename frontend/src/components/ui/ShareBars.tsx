import { toBanglaNumber } from '@/lib/banglaNumber';

interface ShareBarsProps {
  label: string;
  rows: Array<{ id: string; name: string; correct: number; total: number }>;
}

/** How much of each row was right, as one-colour bars with the numbers written out. */
export function ShareBars({ label, rows }: ShareBarsProps) {
  return (
    <ul aria-label={label} className="space-y-3">
      {rows.map((row) => {
        const percent = row.total === 0 ? 0 : Math.round((100 * row.correct) / row.total);
        return (
          <li key={row.id}>
            <div className="flex items-baseline justify-between gap-3 text-base text-[var(--text-primary)]">
              <span>{row.name}</span>
              <span className="shrink-0 text-sm tabular-nums text-[var(--text-secondary)]">
                {toBanglaNumber(row.correct)}/{toBanglaNumber(row.total)} সঠিক,{' '}
                <span className="font-semibold text-[var(--text-primary)]">
                  {toBanglaNumber(percent)}%
                </span>
              </span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-r bg-[var(--bg-muted)]">
              <div
                className="h-full rounded-r bg-[var(--color-primary)]"
                style={{ width: `${percent}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
