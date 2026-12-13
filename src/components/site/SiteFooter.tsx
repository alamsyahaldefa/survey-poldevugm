import Link from 'next/link';
import { BrandLogo } from '@/components/BrandLogo';
import { container } from '@/components/ui/styles';
import { t } from '@/lib/instrument/ui';

const footLink =
  'inline-flex min-h-11 items-center text-white underline decoration-white/40 underline-offset-4 hover:decoration-white focus-visible:outline-ivory';

/**
 * Two-row footer shared by portal, survey and admin. Row 1: identity and contact. Row 2:
 * copyright and section links in one line (links wrap as a group, never one by one).
 */
export function SiteFooter() {
  return (
    <footer className="mt-16 bg-brand text-white">
      <div
        className={`${container} flex flex-col gap-5 py-8 sm:flex-row sm:items-center sm:justify-between`}
      >
        <div className="flex items-center gap-4">
          <BrandLogo decorative />
          <span className="sr-only">{t.portal.footerAbout}</span>
        </div>
        <p className="m-0 leading-snug">
          <span className="block text-sm text-ivory">{t.portal.contactLabel}</span>
          <span className="block font-bold">{t.portal.contact}</span>
        </p>
      </div>
      <div className="border-t border-white/20">
        <div
          className={`${container} flex flex-col-reverse gap-x-8 gap-y-1 py-2 text-sm md:flex-row md:items-center md:justify-between`}
        >
          <p className="m-0 py-3 text-ivory">{t.portal.copyright}</p>
          <nav aria-label={t.portal.footerLinks}>
            <ul className="m-0 flex list-none flex-wrap gap-x-6 p-0">
              {t.portal.nav.map((l) => (
                <li key={l.href} className="whitespace-nowrap">
                  <Link href={`/${l.href}`} className={footLink}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
