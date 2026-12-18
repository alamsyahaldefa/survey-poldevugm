import type { NextConfig } from 'next';
import { securityHeaders } from './src/lib/security/headers';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders(process.env.NODE_ENV === 'development') },
    ];
  },
  async redirects() {
    // Old pilot link moved under the survey path (permanent: Next answers 308).
    return [
      { source: '/pilot', destination: '/budayakementrans/pilot', permanent: true },
      { source: '/pilotv5', destination: '/budayakementrans/pilotv5', permanent: true },
    ];
  },
};

export default nextConfig;
