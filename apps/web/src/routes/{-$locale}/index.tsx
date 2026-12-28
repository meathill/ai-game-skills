import {
  CATEGORY_METADATA,
  CLI_COMMAND,
  SKILL_CATEGORIES,
  type SkillCategorySlug,
} from '@aigameskills/skills-spec';
import {
  ArrowRightIcon,
  BookOpenTextIcon,
  CheckIcon,
  CopyIcon,
  CpuIcon,
  CubeIcon,
  LightningIcon,
  MusicNotesIcon,
  PaletteIcon,
  ScalesIcon,
  TerminalWindowIcon,
} from '@phosphor-icons/react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { MysteryCartridgeLever } from '../../components/storefront/MysteryCartridgeLever.tsx';
import { SkillCartridgeCard } from '../../components/storefront/SkillCartridgeCard.tsx';
import { CATEGORY_COLOR_VAR, localePath, resolveLocale, STOREFRONT_COPY } from '../../lib/i18n.ts';
import { buildHomeJsonLd, buildPageSeoHead, STATIC_PAGE_SEO } from '../../lib/seo.ts';
import { fetchSkillsCatalogFn } from '../../server/functions/storefront-fns.ts';

export const Route = createFileRoute('/{-$locale}/')({
  loader: async () => fetchSkillsCatalogFn({ data: {} }),
  head: ({ params }) => {
    const locale = resolveLocale(params.locale);
    const seo = STATIC_PAGE_SEO.home[locale];
    return buildPageSeoHead({
      locale,
      normalizedPath: '/',
      title: seo.title,
      description: seo.description,
      jsonLd: buildHomeJsonLd(locale),
    });
  },
  component: LandingPage,
});

function CategoryIcon({ slug }: { slug: SkillCategorySlug }) {
  switch (slug) {
    case 'visuals':
      return <PaletteIcon size={20} weight="bold" />;
    case 'audio':
      return <MusicNotesIcon size={20} weight="bold" />;
    case 'roguelike':
      return <CubeIcon size={20} weight="bold" />;
    case 'balance':
      return <ScalesIcon size={20} weight="bold" />;
    case 'narrative':
      return <BookOpenTextIcon size={20} weight="bold" />;
    case 'engines':
      return <CpuIcon size={20} weight="bold" />;
  }
}

function LandingPage() {
  const { locale: rawLocale } = Route.useParams();
  const locale = resolveLocale(rawLocale);
  const copy = STOREFRONT_COPY[locale];
  const { skills } = Route.useLoaderData();
  const [hasCopiedHeroCli, setHasCopiedHeroCli] = useState(false);

  const heroCli = `${CLI_COMMAND} add roguelike-dungeon-architect`;
  const featuredSkills = skills.slice(0, 6);

  function handleCopyHeroCli() {
    void navigator.clipboard.writeText(heroCli);
    setHasCopiedHeroCli(true);
    setTimeout(() => setHasCopiedHeroCli(false), 1800);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-16">
      {/* Asymmetric Arcade Hero */}
      <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7 space-y-5">
          <span className="ags-font-hud inline-block border-2 border-[var(--ags-ink)] bg-[var(--ags-coin-amber)] px-3 py-1 text-xs font-bold shadow-[3px_3px_0px_var(--ags-ink)]">
            {copy.heroEyebrow}
          </span>

          <h1 className="ags-font-pixel-display text-4xl sm:text-6xl tracking-tight">
            {copy.heroTitle}
          </h1>

          <p className="max-w-2xl text-base sm:text-lg text-[var(--ags-ink-muted)] leading-relaxed">
            {copy.heroSubtitle}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to={localePath(locale, '/skills')}
              className="ags-btn-arcade ags-btn-primary ags-font-hud px-5 py-3 text-xs sm:text-sm"
            >
              <span>{copy.heroPrimaryCta}</span>
              <ArrowRightIcon size={16} weight="bold" />
            </Link>
            <Link
              to={localePath(locale, '/pricing')}
              className="ags-btn-arcade ags-btn-secondary ags-font-hud px-5 py-3 text-xs sm:text-sm"
            >
              <LightningIcon size={16} weight="fill" />
              <span>{copy.heroSecondaryCta}</span>
            </Link>
          </div>
        </div>

        {/* Right: Embedded Dark CRT Quick-Install Terminal */}
        <div className="lg:col-span-5">
          <div className="ags-crt-bezel p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--ags-crt-muted)]/30 pb-2.5">
              <span className="ags-font-hud inline-flex items-center gap-1.5 text-xs text-[var(--ags-crt-phosphor)]">
                <TerminalWindowIcon size={16} weight="bold" />
                {copy.cliBannerLabel}
              </span>
              <span className="ags-font-hud text-[10px] text-[var(--ags-coin-amber)]">READY</span>
            </div>

            <div className="flex items-center justify-between gap-2 border-2 border-[var(--ags-crt-phosphor)]/60 bg-black/60 px-3 py-2.5">
              <code className="ags-font-mono text-xs sm:text-sm text-[var(--ags-crt-fg)] overflow-x-auto">
                $ {heroCli}
              </code>
              <button
                type="button"
                onClick={handleCopyHeroCli}
                className="ags-font-hud shrink-0 border border-[var(--ags-crt-fg)] px-2 py-1 text-[10px] text-[var(--ags-crt-fg)] hover:bg-[var(--ags-crt-phosphor)] hover:text-black cursor-pointer"
              >
                {hasCopiedHeroCli ? (
                  <CheckIcon size={13} weight="bold" />
                ) : (
                  <CopyIcon size={13} weight="bold" />
                )}
              </button>
            </div>

            <div className="ags-font-mono space-y-1.5 text-xs text-[var(--ags-crt-muted)]">
              <p>* Auto-detects Claude Code, Antigravity, Cursor &amp; Codex</p>
              <p>* Pre-wires unified AGS_API_KEY for LLM + Sprites + SFX + Video</p>
              <p>* {CLI_COMMAND} sync</p>
            </div>
          </div>
        </div>
      </section>

      {/* Mystery Cartridge Gacha Lever */}
      <MysteryCartridgeLever skills={skills} locale={locale} />

      {/* 6 Game-Dev Skill Classes */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="ags-font-pixel-display text-3xl sm:text-4xl">{copy.classesHeading}</h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SKILL_CATEGORIES.map((catSlug) => {
            const meta = CATEGORY_METADATA[catSlug];
            const count = skills.filter((s) => s.category === catSlug).length;
            return (
              <Link
                key={catSlug}
                to={localePath(locale, '/skills')}
                search={{ category: catSlug }}
                className="ags-cartridge flex items-start gap-3.5 p-4"
              >
                <span
                  className="inline-flex h-11 w-11 shrink-0 items-center justify-center border-2 border-[var(--ags-ink)] text-[var(--ags-ink)]"
                  style={{ backgroundColor: CATEGORY_COLOR_VAR[catSlug] }}
                >
                  <CategoryIcon slug={catSlug} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="ags-font-hud text-[10px] text-[var(--ags-ink-muted)]">
                      {meta.slotCode}
                    </span>
                    <span className="ags-font-hud text-[10px] font-bold">{count} ROMS</span>
                  </div>
                  <h3 className="mt-0.5 font-extrabold text-base">{meta.label[locale]}</h3>
                  <p className="mt-1 text-xs text-[var(--ags-ink-muted)] leading-relaxed">
                    {meta.tagline[locale]}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured ROM Cartridges Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="ags-font-pixel-display text-3xl sm:text-4xl">{copy.featuredHeading}</h2>
          <Link
            to={localePath(locale, '/skills')}
            className="ags-btn-arcade ags-btn-secondary ags-font-hud px-4 py-2 text-xs"
          >
            <span>{copy.viewAllSkills}</span>
            <ArrowRightIcon size={14} weight="bold" />
          </Link>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {featuredSkills.map((skill, idx) => (
            <SkillCartridgeCard key={skill.id} skill={skill} locale={locale} slotIndex={idx} />
          ))}
        </div>
      </section>

      {/* Spec-Sheet Comparison: Free BYOK vs Indie Pro Unified Mana */}
      <section className="ags-cartridge p-6 sm:p-8 space-y-6">
        <h2 className="ags-font-pixel-display text-3xl sm:text-4xl">{copy.whySubscribeHeading}</h2>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="border-2 border-[var(--ags-ink)] bg-[var(--ags-surface-muted)]/60 p-5 space-y-3">
            <h3 className="ags-font-hud text-sm font-bold">{copy.freeColumnTitle}</h3>
            <ul className="space-y-2 text-sm text-[var(--ags-ink-muted)]">
              <li>
                *{' '}
                {locale === 'zh'
                  ? '完整阅读与下载全部公开 SKILL.md 与参考代码'
                  : 'Read and download every public SKILL.md and reference script'}
              </li>
              <li>
                *{' '}
                {locale === 'zh'
                  ? '需要自行注册并维护 OpenAI / Gemini / fal.ai 等多家 API Key 与账单'
                  : 'Manually register, fund, and wire separate OpenAI, Gemini, and fal.ai keys'}
              </li>
              <li>
                *{' '}
                {locale === 'zh'
                  ? '新版本发布需手动比对覆盖本地目录'
                  : 'Manually track and copy skill updates across projects'}
              </li>
            </ul>
          </div>

          <div className="border-2 border-[var(--ags-ink)] bg-[var(--ags-coin-amber)]/25 p-5 space-y-3">
            <h3 className="ags-font-hud text-sm font-bold">{copy.proColumnTitle}</h3>
            <ul className="space-y-2 text-sm">
              <li>
                *{' '}
                {locale === 'zh'
                  ? '单一 AGS_API_KEY 打通写代码、像素切图、音效合成与视频预览，生成产物持久化存储于 R2 CDN'
                  : 'One unified AGS_API_KEY powers LLM code, pixel sprites, SFX, and video with permanent R2 CDN asset URLs'}
              </li>
              <li>
                *{' '}
                {locale === 'zh'
                  ? '每月 2,000 Mana + 支持随时叠加永不过期的 Mana 加油包'
                  : '2,000 monthly Mana included, plus never-expiring top-up packs'}
              </li>
              <li>
                *{' '}
                {locale === 'zh'
                  ? '用 sync 命令更新项目已安装的卡带'
                  : 'Use sync to update the installed skills in this project'}
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
