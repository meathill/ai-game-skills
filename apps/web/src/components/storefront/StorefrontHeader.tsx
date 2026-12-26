import type { SupportedLocale } from '@aigameskills/skills-spec';
import {
  CoinsIcon,
  GameControllerIcon,
  GlobeIcon,
  KeyIcon,
  SparkleIcon,
} from '@phosphor-icons/react';
import { Link, useLocation } from '@tanstack/react-router';
import { localePath, STOREFRONT_COPY } from '../../lib/i18n.ts';

interface StorefrontHeaderProps {
  locale: SupportedLocale;
  userEmail?: string | null;
  availableMana?: number | null;
}

export function StorefrontHeader({ locale, userEmail, availableMana }: StorefrontHeaderProps) {
  const copy = STOREFRONT_COPY[locale];
  const location = useLocation();

  const strippedPath =
    location.pathname === '/zh'
      ? '/'
      : location.pathname.startsWith('/zh/')
        ? location.pathname.slice(3)
        : location.pathname;

  const targetSwitchLocale: SupportedLocale = locale === 'en' ? 'zh' : 'en';
  const switchedHref = localePath(targetSwitchLocale, strippedPath);

  return (
    <header className="sticky top-0 z-30 border-b-2 border-[var(--ags-ink)] bg-[var(--ags-surface)]/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to={localePath(locale, '/')} className="flex items-center gap-2.5 group">
          <span className="inline-flex h-9 w-9 items-center justify-center border-2 border-[var(--ags-ink)] bg-[var(--ags-coin-amber)] shadow-[2px_2px_0px_var(--ags-ink)]">
            <GameControllerIcon size={22} weight="fill" />
          </span>
          <div>
            <span className="ags-font-pixel-display block text-2xl tracking-wide">
              AIGAMESKILLS.COM
            </span>
            <span className="ags-font-hud block text-[9px] text-[var(--ags-ink-muted)]">
              ROM REGISTRY &amp; UNIFIED AI PROXY
            </span>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-2 sm:gap-4">
          <Link
            to={localePath(locale, '/skills')}
            className="ags-font-hud px-2 py-1 text-xs font-bold hover:bg-[var(--ags-coin-amber)]/40"
          >
            {copy.navDirectory}
          </Link>
          <a
            className="ags-font-hud text-xs font-bold p-1 hover:underline"
            href={localePath(locale, '/community')}
          >
            {locale === 'zh' ? '创作社区' : 'Community'}
          </a>
          <Link
            to={localePath(locale, '/pricing')}
            className="ags-font-hud inline-flex items-center gap-1 px-2 py-1 text-xs font-bold hover:bg-[var(--ags-coin-amber)]/40"
          >
            <SparkleIcon size={13} weight="fill" />
            {copy.navPricing}
          </Link>

          <Link
            to={switchedHref}
            search={location.search}
            className="ags-font-hud inline-flex items-center gap-1 border-2 border-[var(--ags-ink)] bg-[var(--ags-surface-muted)] px-2.5 py-1 text-[11px] font-bold hover:bg-[var(--ags-coin-amber)]"
          >
            <GlobeIcon size={14} weight="bold" />
            {locale === 'en' ? '中文' : 'EN'}
          </Link>

          {userEmail ? (
            <Link
              to={localePath(locale, '/dashboard')}
              className="ags-btn-arcade ags-btn-primary ags-font-hud px-3 py-1.5 text-xs"
            >
              <CoinsIcon size={15} weight="fill" />
              <span>{availableMana ?? 0} MANA</span>
            </Link>
          ) : (
            <Link
              to={localePath(locale, '/dashboard')}
              className="ags-btn-arcade ags-btn-primary ags-font-hud px-3 py-1.5 text-xs"
            >
              <KeyIcon size={15} weight="bold" />
              <span>{copy.navSignIn}</span>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
