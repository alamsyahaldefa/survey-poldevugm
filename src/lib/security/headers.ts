// HTTP security headers for every route (todo Minggu 4, arch §10). Pure: used by
// next.config.ts and unit-tested. HSTS is set by the edge proxy (deploy/edge/Caddyfile),
// where TLS ends; it is repeated here so a deployment without that proxy still sends it.
//
// CSP notes:
// - script-src 'unsafe-inline': the App Router streams its payload in inline <script>s
//   (self.__next_f.push). A per-request nonce would turn the prerendered shell
//   (cacheComponents / Partial Prerender) into fully dynamic pages. Every script is
//   first-party; no user input is ever rendered as HTML.
// - style-src 'unsafe-inline': React `style` attributes (progress bar width, Recharts).
// - Dev only: 'unsafe-eval' (React debugging, Turbopack HMR) and ws: for hot reload.

export function contentSecurityPolicy(dev: boolean): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...(dev ? ['ws:'] : [])],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
    'manifest-src': ["'self'"],
    'worker-src': ["'self'", 'blob:'],
  };
  const parts = Object.entries(directives).map(([k, v]) => `${k} ${v.join(' ')}`);
  if (!dev) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

export function securityHeaders(dev: boolean): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(dev) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-Frame-Options', value: 'DENY' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    ...(dev
      ? []
      : // Same value as the Caddyfile (the edge overwrites it anyway).
        [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }]),
  ];
}
