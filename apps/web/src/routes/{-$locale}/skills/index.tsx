import {
  CATEGORY_METADATA,
  GAME_ENGINES,
  type GameEngineTag,
  SKILL_CATEGORIES,
  type SkillCategorySlug,
} from '@aigameskills/skills-spec';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { SkillCartridgeCard } from '../../../components/storefront/SkillCartridgeCard.tsx';
import { SpriteIcon } from '../../../components/storefront/SpriteIcon.tsx';
import {
  CATEGORY_COLOR_VAR,
  localePath,
  resolveLocale,
  STOREFRONT_COPY,
} from '../../../lib/i18n.ts';
import { buildPageSeoHead, buildSkillsCatalogJsonLd, STATIC_PAGE_SEO } from '../../../lib/seo.ts';
import { fetchSkillsCatalogFn } from '../../../server/functions/storefront-fns.ts';

interface DirectorySearch {
  category?: SkillCategorySlug;
  engine?: GameEngineTag;
  q?: string;
}

export const Route = createFileRoute('/{-$locale}/skills/')({
  validateSearch: (search: Record<string, unknown>): DirectorySearch => {
    const rawQuery =
      typeof search.q === 'string' && search.q.trim()
        ? search.q.trim()
        : typeof search.search === 'string' && search.search.trim()
          ? search.search.trim()
          : undefined;
    return {
      category: SKILL_CATEGORIES.includes(search.category as SkillCategorySlug)
        ? (search.category as SkillCategorySlug)
        : undefined,
      engine: GAME_ENGINES.includes(search.engine as GameEngineTag)
        ? (search.engine as GameEngineTag)
        : undefined,
      q: rawQuery,
    };
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ deps, params }) =>
    fetchSkillsCatalogFn({
      data: {
        locale: resolveLocale(params.locale),
        category: deps.category,
        engine: deps.engine,
        search: deps.q,
      },
    }),
  head: ({ loaderData, params }) => {
    const locale = resolveLocale(params.locale);
    const seo = STATIC_PAGE_SEO.skills[locale];
    return buildPageSeoHead({
      locale,
      normalizedPath: '/skills',
      title: seo.title,
      description: seo.description,
      jsonLd: buildSkillsCatalogJsonLd(locale, loaderData?.skills ?? []),
    });
  },
  component: SkillsDirectoryPage,
});

function SkillsDirectoryPage() {
  const { locale: rawLocale } = Route.useParams();
  const locale = resolveLocale(rawLocale);
  const copy = STOREFRONT_COPY[locale];
  const search = Route.useSearch();
  const { skills } = Route.useLoaderData();
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState(search.q ?? '');

  function updateFilters(next: Partial<DirectorySearch>) {
    void navigate({
      to: localePath(locale, '/skills'),
      search: {
        ...search,
        ...next,
      },
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    updateFilters({ q: keyword.trim() || undefined });
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <span className="ags-font-hud text-xs text-[var(--ags-ink-muted)]">
            CARTRIDGE ARCHIVE · {skills.length} RESULTS
          </span>
          <h1 className="ags-font-pixel-display text-4xl sm:text-5xl mt-1">
            {locale === 'zh' ? '游戏开发 AI 技能卡带库' : 'GAME DEV AI SKILL CARTRIDGES'}
          </h1>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex w-full max-w-md gap-2">
          <div className="relative flex-1">
            <SpriteIcon
              name="magnifying-glass"
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ags-ink-muted)]"
            />
            <input
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full border-2 border-[var(--ags-ink)] bg-[var(--ags-surface)] py-2 pl-9 pr-3 text-sm focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="ags-btn-arcade ags-btn-primary ags-font-hud px-4 py-2 text-xs"
          >
            GO
          </button>
        </form>
      </div>

      {/* Category & Engine Filter Bar */}
      <div className="ags-cartridge p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateFilters({ category: undefined })}
            className={`ags-font-hud border-2 border-[var(--ags-ink)] px-3 py-1 text-xs font-bold cursor-pointer ${
              !search.category
                ? 'bg-[var(--ags-ink)] text-[var(--ags-surface)]'
                : 'bg-[var(--ags-surface)]'
            }`}
          >
            {copy.filterAllClasses}
          </button>

          {SKILL_CATEGORIES.map((cat) => {
            const isActive = search.category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => updateFilters({ category: isActive ? undefined : cat })}
                className="ags-font-hud border-2 border-[var(--ags-ink)] px-3 py-1 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: isActive ? CATEGORY_COLOR_VAR[cat] : 'var(--ags-surface)',
                }}
              >
                {CATEGORY_METADATA[cat].label[locale]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--ags-ink)]/15 pt-3">
          <button
            type="button"
            onClick={() => updateFilters({ engine: undefined })}
            className={`ags-font-hud border border-[var(--ags-ink)] px-2.5 py-0.5 text-[11px] cursor-pointer ${
              !search.engine
                ? 'bg-[var(--ags-coin-amber)] font-bold'
                : 'bg-[var(--ags-surface-muted)]'
            }`}
          >
            {copy.filterAllEngines}
          </button>
          {GAME_ENGINES.map((eng) => {
            const isSelected = search.engine === eng;
            return (
              <button
                key={eng}
                type="button"
                onClick={() => updateFilters({ engine: isSelected ? undefined : eng })}
                className={`ags-font-hud border border-[var(--ags-ink)] px-2.5 py-0.5 text-[11px] uppercase cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--ags-coin-amber)] font-bold'
                    : 'bg-[var(--ags-surface-muted)]'
                }`}
              >
                {eng}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Grid */}
      {skills.length === 0 ? (
        <div className="ags-cartridge p-12 text-center space-y-3">
          <p className="ags-font-pixel-display text-3xl">NO CARTRIDGES MATCHED</p>
          <button
            type="button"
            onClick={() => {
              setKeyword('');
              updateFilters({ category: undefined, engine: undefined, q: undefined });
            }}
            className="ags-btn-arcade ags-btn-primary ags-font-hud px-4 py-2 text-xs"
          >
            RESET FILTERS
          </button>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {skills.map((skill, idx) => (
            <SkillCartridgeCard key={skill.id} skill={skill} locale={locale} slotIndex={idx} />
          ))}
        </div>
      )}
    </div>
  );
}
