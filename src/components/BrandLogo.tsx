import { t } from '@/lib/instrument/ui';

// Pre-sized copy of public/brand/logo-poldev.png (1775×462) at 80 px high (2× for 40 px).
// A plain <img> keeps next/image's client runtime (~8 KB gzip) out of every page bundle.
const SRC = '/brand/logo-poldev-80.png';
const WIDTH = 154; // 40 px high, original aspect ratio
const HEIGHT = 40;

/**
 * Institute for Policy Development logo (includes the UGM emblem), ~40 px high, never stretched.
 * `decorative`: empty alt where the institute's name is already written next to it (footer).
 */
export function BrandLogo({
  priority = false,
  decorative = false,
}: {
  priority?: boolean;
  decorative?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- see comment above
    <img
      src={SRC}
      alt={decorative ? '' : t.portal.logoAlt}
      width={WIDTH}
      height={HEIGHT}
      className="brand-logo"
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      loading={priority ? 'eager' : 'lazy'}
    />
  );
}
