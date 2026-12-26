import type { NextConfig } from 'next';

const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:4000';

const isDevelopment = process.env.NODE_ENV === 'development';

function originOf(url: string | undefined): string {
  return url && URL.canParse(url) ? new URL(url).origin : '';
}

const supabase = originOf(process.env.NEXT_PUBLIC_SUPABASE_URL);
const sentry = originOf(process.env.NEXT_PUBLIC_SENTRY_DSN);

/**
 * Scripts and connections are limited to this site and the services it uses, so injected
 * code could neither load more code nor send data elsewhere. Inline scripts stay allowed:
 * Next.js needs them, and nonces would turn every static page into a dynamic one.
 */
const CONTENT_SECURITY_POLICY = [
  `default-src 'self'`,
  // The PDF reader decodes scanned pages with WebAssembly; development needs eval.
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDevelopment ? " 'unsafe-eval'" : ''}`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' data: blob: ${supabase}`,
  `font-src 'self' data:`,
  `worker-src 'self' blob:`,
  `connect-src 'self' ${supabase} ${sentry}${isDevelopment ? ' ws:' : ''}`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  // No other site may show this one in a frame.
  `frame-ancestors 'none'`,
]
  .map((rule) => rule.trim())
  .join('; ');

const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CONTENT_SECURITY_POLICY },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
];

const nextConfig: NextConfig = {
  // The end-to-end tests build into their own folder.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${backendUrl}/api/v1/:path*` }];
  },
  // Storing a full question paper can take longer than the default 30 seconds.
  experimental: { proxyTimeout: 120_000 },
  images: {
    formats: ['image/avif', 'image/webp'],
  },
};

export default nextConfig;
