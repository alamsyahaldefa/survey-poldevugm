import Link from 'next/link';
import { BrandLogo } from '@/components/BrandLogo';
import { Icon } from '@/components/ui/Icon';
import { container } from '@/components/ui/styles';
import { t } from '@/lib/instrument/ui';

interface Props {
  /** Label next to the logo (e.g. "Panel admin"). Hidden on small screens. */
  area?: string;
  /** Admin pages use a wider 1280 px frame. */
  wide?: boolean;
  /** In-page links (landing page only); hidden below 900 px where the page reads top to bottom. */
  links?: { href: string; label: string }[];
  /** Show "Kembali ke beranda" (survey pages). */
  backHome?: boolean;
  /** Right-hand controls: start button on the landing page, account on admin. */
  children?: React.ReactNode;
}

/** Sticky white navbar shared by portal, survey and admin. Server Component. */
export function SiteHeader({ area, links, backHome, wide, children }: Props) {
  return (
    <>
      <a
        href="#konten"
        className="fixed top-3 left-3 z-50 -translate-y-24 rounded-lg bg-brand-dark px-4 py-2.5 font-bold text-white focus:translate-y-0"
      >
        {t.portal.skipLink}
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div
          className={`${wide ? 'mx-auto w-full max-w-7xl px-4 sm:px-6' : container} flex min-h-16 items-center gap-3 py-2`}
        >
          <Link
            href="/"
            // Visible "area" text must be part of the name (WCAG 2.5.3 label in name).
            aria-label={
              area && !t.portal.homeLinkLabel.includes(area)
                ? `${t.portal.homeLinkLabel}, ${area}`
                : t.portal.homeLinkLabel
            }
            className="mr-auto inline-flex min-h-11 min-w-0 shrink items-center gap-3 rounded-md no-underline"
          >
            <BrandLogo priority />
            {area && (
              <span
                aria-hidden="true"
                className="hidden border-l border-line pl-3 font-bold whitespace-nowrap text-brand-dark sm:inline"
              >
                {area}
              </span>
            )}
          </Link>
          {links && (
            <nav aria-label={t.portal.navLabel} className="hidden min-[900px]:block">
              <ul className="m-0 flex list-none gap-1 p-0">
                {links.map((l) => (
                  <li key={l.href}>
                    <a
                      href={l.href}
                      className="inline-flex min-h-11 items-center rounded-full px-3.5 font-bold text-ink no-underline hover:bg-brand-tint hover:text-brand-dark"
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
          {backHome && (
            <Link
              href="/"
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 font-bold text-brand-dark no-underline hover:bg-brand-tint"
            >
              <Icon name="arrow-left" className="size-5" />
              <span className="max-sm:sr-only">{t.portal.backHome}</span>
            </Link>
          )}
          {children}
        </div>
      </header>
    </>
  );
}
