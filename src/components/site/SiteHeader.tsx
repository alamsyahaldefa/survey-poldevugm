import Link from 'next/link';
import { BrandLogo } from '@/components/BrandLogo';
import { container } from '@/components/ui/styles';
import { t } from '@/lib/instrument/ui';

interface Props {
  /** Label next to the logo (e.g. "Panel admin"); default: portal name. */
  area?: string;
  /** Portal links (Beranda, Survei). Admin passes its own controls as children. */
  links?: boolean;
  children?: React.ReactNode;
}

const navLink =
  'inline-flex min-h-11 items-center rounded-full px-3 font-bold text-ink no-underline hover:bg-brand-tint hover:text-brand-dark sm:px-4';

/** Sticky white navbar shared by portal, survey and admin. Server Component. */
export function SiteHeader({ area = t.portal.title, links = true, children }: Props) {
  return (
    <>
      <a
        href="#konten"
        className="fixed top-3 left-3 z-50 -translate-y-24 rounded-lg bg-brand-dark px-4 py-2.5 font-bold text-white focus:translate-y-0"
      >
        {t.portal.skipLink}
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="h-1 bg-brand" />
        <div className={`${container} flex items-center gap-2 py-2.5 sm:gap-4`}>
          <Link
            href="/"
            aria-label={t.portal.homeLinkLabel}
            className="mr-auto inline-flex min-h-11 min-w-0 items-center gap-3 rounded-md no-underline"
          >
            <BrandLogo priority />
            <span
              aria-hidden="true"
              className="hidden border-l border-line pl-3 font-bold text-brand-dark sm:inline"
            >
              {area}
            </span>
          </Link>
          {links && (
            <nav aria-label={t.portal.navLabel}>
              <ul className="m-0 flex list-none gap-1 p-0">
                <li>
                  <Link href="/" className={navLink}>
                    {t.portal.navHome}
                  </Link>
                </li>
                <li>
                  <Link href="/#survei" className={navLink}>
                    {t.portal.navSurveys}
                  </Link>
                </li>
              </ul>
            </nav>
          )}
          {children}
        </div>
      </header>
    </>
  );
}
