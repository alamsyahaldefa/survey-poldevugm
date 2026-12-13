import Link from 'next/link';
import { BrandLogo } from '@/components/BrandLogo';
import { container } from '@/components/ui/styles';
import { t } from '@/lib/instrument/ui';

const footLink =
  'inline-flex min-h-11 items-center text-white underline decoration-white/40 underline-offset-4 hover:decoration-white focus-visible:outline-ivory';

/**
 * Compact footer shared by portal, survey and admin: one row on desktop (identity, links,
 * contact), wrapping on small screens. Server Component.
 */
export function SiteFooter() {
  return (
    <footer className="mt-16 bg-brand-dark text-white">
      <div
        className={`${container} flex flex-col gap-x-10 gap-y-5 py-7 lg:flex-row lg:items-center lg:justify-between`}
      >
        <div className="flex items-center gap-4">
          <BrandLogo decorative />
          <p className="m-0 leading-snug">
            <span className="block font-bold">{t.portal.title}</span>
            <span className="block text-sm text-ivory">{t.portal.footerAbout}</span>
          </p>
        </div>
        <nav aria-label={t.portal.footerLinks}>
          <ul className="m-0 flex list-none flex-wrap gap-x-6 p-0">
            {t.portal.nav.map((l) => (
              <li key={l.href}>
                <Link href={`/${l.href}`} className={footLink}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="m-0 text-ivory">
          {t.portal.contactLabel} <span className="text-white">{t.portal.contact}</span>
        </p>
      </div>
      <div className="border-t border-white/15">
        <p className={`${container} m-0 py-3.5 text-sm text-ivory`}>{t.portal.copyright}</p>
      </div>
    </footer>
  );
}
