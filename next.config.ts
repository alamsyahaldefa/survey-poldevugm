import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    // Old pilot link moved under the survey path (permanent: Next answers 308).
    return [{ source: '/pilot', destination: '/budayakementrans/pilot', permanent: true }];
  },
};

export default nextConfig;
