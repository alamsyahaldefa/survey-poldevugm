import Image from 'next/image';
import logo from '../../public/brand/logo-poldev.png';
import { t } from '@/lib/instrument/ui';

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
    <Image
      src={logo}
      alt={decorative ? '' : t.portal.logoAlt}
      height={40}
      className="brand-logo"
      priority={priority}
      sizes="160px"
    />
  );
}
