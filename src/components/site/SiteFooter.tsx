import Link from 'next/link';
import { t } from '@/lib/instrument/ui';

/** Footer shared by portal, survey and admin (dark brand blue). Server Component. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-col footer-about">
          <p className="footer-brand">{t.portal.title}</p>
          <p>{t.portal.footerAbout}</p>
        </div>
        <div className="footer-col">
          <h2 className="footer-title">{t.portal.footerContactTitle}</h2>
          <p>
            {t.portal.contactLabel} {t.portal.contact}
          </p>
        </div>
        <nav className="footer-col" aria-label={t.portal.footerLinks}>
          <h2 className="footer-title">{t.portal.footerLinks}</h2>
          <ul>
            <li>
              <Link href="/">{t.portal.navHome}</Link>
            </li>
            <li>
              <Link href="/budayakementrans">{t.portal.surveyTitle}</Link>
            </li>
          </ul>
        </nav>
      </div>
      <p className="footer-legal">{t.portal.copyright}</p>
    </footer>
  );
}
