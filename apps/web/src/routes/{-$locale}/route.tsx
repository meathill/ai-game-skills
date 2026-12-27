import { CLI_COMMAND } from '@aigameskills/skills-spec';
import { GameControllerIcon, ShieldCheckIcon, TerminalWindowIcon } from '@phosphor-icons/react';
import { createFileRoute, Link, notFound, Outlet } from '@tanstack/react-router';
import { StorefrontHeader } from '../../components/storefront/StorefrontHeader.tsx';
import { localePath, resolveLocale } from '../../lib/i18n.ts';
import { getViewerContextFn } from '../../server/functions/storefront-fns.ts';

export const Route = createFileRoute('/{-$locale}')({
  beforeLoad: ({ params }) => {
    if (params.locale && params.locale !== 'en' && params.locale !== 'zh') {
      throw notFound();
    }
  },
  loader: async () => {
    return getViewerContextFn();
  },
  component: StorefrontLayout,
});

function StorefrontLayout() {
  const { locale: rawLocale } = Route.useParams();
  const locale = resolveLocale(rawLocale);
  const { user, wallet } = Route.useLoaderData();

  return (
    <div className="ags-storefront flex flex-col justify-between">
      <div>
        <StorefrontHeader
          locale={locale}
          userEmail={user?.email ?? null}
          availableMana={wallet?.availableCredits ?? null}
        />
        <main>
          <Outlet />
        </main>
      </div>

      <footer className="mt-20 border-t-2 border-[var(--ags-ink)] bg-[var(--ags-surface)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5">
            <div className="ags-font-hud flex items-center gap-2 text-xs font-bold">
              <GameControllerIcon size={16} weight="fill" />
              <span>AIGAMESKILLS.COM · BUILT FOR INDIE GAME MAKERS</span>
            </div>
            <p className="text-xs text-[var(--ags-ink-muted)]">
              {locale === 'zh'
                ? '开源游戏研发 AI 技能卡带库 · 统一多模态 AI 代理（代码 / 像素图 / 音效 / 视频）'
                : 'Open-source game dev AI cartridges paired with a unified multi-modal AI proxy.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="ags-font-mono inline-flex items-center gap-1.5 border border-[var(--ags-ink)] bg-[var(--ags-surface-muted)] px-2.5 py-1">
              <TerminalWindowIcon size={14} weight="bold" />
              {CLI_COMMAND} list
            </span>
            <Link to={localePath(locale, '/skills')} className="ags-font-hud hover:underline">
              {locale === 'zh' ? '全部卡带' : 'Directory'}
            </Link>
            <Link to={localePath(locale, '/pricing')} className="ags-font-hud hover:underline">
              {locale === 'zh' ? '订阅与补给' : 'Pricing'}
            </Link>
            <Link
              to="/admin"
              className="ags-font-hud inline-flex items-center gap-1 text-[var(--ags-ink-muted)] hover:underline"
            >
              <ShieldCheckIcon size={14} weight="bold" />
              Admin
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
