import Link from 'next/link';
import { BrandLogo } from '@/components/BrandLogo';
import { t } from '@/lib/instrument/ui';

interface Props {
  /** Small label next to the logo (e.g. "Panel admin"); default: portal name. */
  area?: string;
  /** Show the portal links (Beranda, Survei). Admin passes its own nav as children. */
  links?: boolean;
  children?: React.ReactNode;
}

/** Sticky white navbar shared by portal, survey and admin. Server Component. */
export function SiteHeader({ area = t.portal.title, links = true, children }: Props) {
  return (
    <>
      <a className="skip-link" href="#konten">
        {t.portal.skipLink}
      </a>
      <header className="navbar">
        <div className="navbar-inner">
          <Link href="/" className="navbar-brand" aria-label={t.portal.homeLinkLabel}>
            <BrandLogo priority />
            <span className="navbar-area" aria-hidden="true">
              {area}
            </span>
          </Link>
          {links && (
            <nav aria-label={t.portal.navLabel} className="navbar-links">
              <ul>
                <li>
                  <Link href="/">{t.portal.navHome}</Link>
                </li>
                <li>
                  <Link href="/#survei">{t.portal.navSurveys}</Link>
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
