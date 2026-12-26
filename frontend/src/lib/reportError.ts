/** React catches errors while drawing a page, so Sentry only hears of them from here. */
export function reportError(error: unknown): void {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
  void import('@sentry/browser').then((Sentry) => Sentry.captureException(error));
}
