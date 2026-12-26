/** Browser errors go to Sentry when a DSN is set; the library loads only then. */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  void import('@sentry/browser').then((Sentry) =>
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV,
      tracesSampleRate: 0,
      // On by default in this SDK; answers, addresses and tokens have no place in a report.
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
      },
    })
  );
}
