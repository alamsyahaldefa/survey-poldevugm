import Link from 'next/link';
import { BrandLogo } from '@/components/BrandLogo';
import { container } from '@/components/ui/styles';
import { t } from '@/lib/instrument/ui';

const footLink =
  'inline-flex min-h-11 items-center text-white underline underline-offset-4 hover:text-ivory focus-visible:outline-ivory';

/** Footer shared by portal, survey and admin. Server Component. */
export function SiteFooter() {
  return (
    <footer className="mt-16 bg-brand-dark text-white">
      <div className={`${container} grid gap-8 py-10 sm:grid-cols-[1.5fr_1fr_1fr]`}>
        <div>
          <div className="inline-block rounded-md ring-1 ring-white/25">
            <BrandLogo decorative />
          </div>
          <p className="mt-4 mb-0 text-lg font-bold">{t.portal.title}</p>
          <p className="mt-1 mb-0 max-w-[40ch] text-ivory">{t.portal.footerAbout}</p>
        </div>
        <div>
          <h2 className="m-0 text-base font-bold">{t.portal.footerContactTitle}</h2>
          <p className="mt-2 mb-0 text-ivory">
            {t.portal.contactLabel} {t.portal.contact}
          </p>
        </div>
        <nav aria-label={t.portal.footerLinks}>
          <h2 className="m-0 text-base font-bold">{t.portal.footerLinks}</h2>
          <ul className="mt-1 mb-0 list-none p-0">
            {t.portal.nav.map((l) => (
              <li key={l.href}>
                <Link href={`/${l.href}`} className={footLink}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/20">
        <p className={`${container} m-0 py-5 text-sm text-ivory`}>{t.portal.copyright}</p>
      </div>
    </footer>
  );
}
