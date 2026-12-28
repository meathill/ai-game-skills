import { CATEGORY_METADATA, CLI_COMMAND } from '@aigameskills/skills-spec';
import {
  ArrowLeftIcon,
  ArrowSquareOutIcon,
  CheckIcon,
  CopyIcon,
  DownloadSimpleIcon,
  FileCodeIcon,
  GitCommitIcon,
  GitPullRequestIcon,
  ScalesIcon,
  TerminalWindowIcon,
  UserIcon,
} from '@phosphor-icons/react';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { useState } from 'react';
import { SkillCommunity } from '../../../components/community/hub.tsx';
import { ArcadePlaygroundBezel } from '../../../components/storefront/ArcadePlaygroundBezel.tsx';
import {
  CATEGORY_COLOR_VAR,
  localePath,
  resolveLocale,
  STOREFRONT_COPY,
} from '../../../lib/i18n.ts';
import {
  buildNoIndexHead,
  buildPageSeoHead,
  buildSkillDetailJsonLd,
  buildSkillSeoCopy,
} from '../../../lib/seo.ts';
import { fetchSkillDetailFn } from '../../../server/functions/storefront-fns.ts';

export const Route = createFileRoute('/{-$locale}/skills/$slug')({
  loader: async ({ params }) => {
    const res = await fetchSkillDetailFn({ data: { slug: params.slug } });
    if (!res.skill) {
      throw notFound();
    }
    return res;
  },
  head: ({ loaderData, params }) => {
    const locale = resolveLocale(params.locale);
    const skill = loaderData?.skill;
    if (!skill) {
      return buildNoIndexHead(
        locale === 'zh' ? '技能未找到 · AI Game Skills' : 'Skill Not Found · AI Game Skills',
      );
    }
    const { title, description } = buildSkillSeoCopy(skill, locale);
    return buildPageSeoHead({
      locale,
      normalizedPath: `/skills/${skill.slug}`,
      title,
      description,
      ogType: 'article',
      jsonLd: buildSkillDetailJsonLd(skill, locale),
    });
  },
  component: SkillDetailPage,
});

function SkillDetailPage() {
  const { locale: rawLocale } = Route.useParams();
  const locale = resolveLocale(rawLocale);
  const copy = STOREFRONT_COPY[locale];
  const { skill, isAuthenticated, availableMana } = Route.useLoaderData();
  const [hasCopiedInstall, setHasCopiedInstall] = useState(false);
  const [hasCopiedMarkdown, setHasCopiedMarkdown] = useState(false);

  if (!skill) {
    return null;
  }

  const localized = skill.translations[locale];
  const categoryMeta = CATEGORY_METADATA[skill.category];
  const installCmd = `${CLI_COMMAND} add ${skill.slug}`;
  const hasAttribution = Boolean(
    skill.authorName ||
      skill.sourceUrl ||
      skill.license ||
      skill.upstreamCommit ||
      skill.upstreamPrUrl,
  );
  const sourceLabel = skill.sourceUrl
    ? skill.sourceUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')
    : '';
  const shortCommit = skill.upstreamCommit ? skill.upstreamCommit.slice(0, 7) : '';
  const commitUrl =
    skill.upstreamCommit && skill.sourceUrl?.startsWith('https://github.com/')
      ? `${skill.sourceUrl.replace(/\/$/, '')}/commit/${skill.upstreamCommit}`
      : null;

  function handleCopyInstall() {
    void navigator.clipboard.writeText(installCmd);
    setHasCopiedInstall(true);
    setTimeout(() => setHasCopiedInstall(false), 1800);
  }

  function handleCopyRawMarkdown() {
    void navigator.clipboard.writeText(localized.skillMarkdown);
    setHasCopiedMarkdown(true);
    setTimeout(() => setHasCopiedMarkdown(false), 1800);
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <Link
        to={localePath(locale, '/skills')}
        className="ags-font-hud inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
      >
        <ArrowLeftIcon size={14} weight="bold" />
        {locale === 'zh' ? '返回卡带目录' : 'BACK TO CARTRIDGES'}
      </Link>

      {/* Cartridge Header Banner */}
      <header className="ags-cartridge overflow-hidden">
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ags-ink)] px-5 py-2.5"
          style={{ backgroundColor: CATEGORY_COLOR_VAR[skill.category] }}
        >
          <span className="ags-font-hud bg-[var(--ags-surface)] border border-[var(--ags-ink)] px-2 py-0.5 text-xs font-bold">
            {categoryMeta.slotCode} · {categoryMeta.label[locale]}
          </span>
          <span className="ags-font-hud bg-[var(--ags-ink)] text-[var(--ags-surface)] px-2 py-0.5 text-xs">
            VERSION {skill.version} · {skill.installCount.toLocaleString()} INSTALLS
          </span>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          <div className="space-y-2">
            {skill.isDeprecated && (
              <p className="bg-amber-100 border p-2">
                {locale === 'zh'
                  ? '不再推荐使用，原有功能仍可用。'
                  : 'Deprecated. Existing features remain available.'}
              </p>
            )}
            <h1 className="ags-font-pixel-display text-3xl sm:text-5xl">{localized.title}</h1>
            <p className="max-w-3xl text-base sm:text-lg text-[var(--ags-ink-muted)]">
              {localized.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {skill.engines.map((eng) => (
              <span
                key={eng}
                className="ags-font-hud border-2 border-[var(--ags-ink)] bg-[var(--ags-surface-muted)] px-2.5 py-1 text-xs uppercase font-bold"
              >
                ENGINE: {eng}
              </span>
            ))}
            {skill.modalities.map((mod) => (
              <span
                key={mod}
                className="ags-font-hud border-2 border-[var(--ags-ink)] bg-[var(--ags-mana-cyan)]/25 px-2.5 py-1 text-xs uppercase font-bold"
              >
                AI: {mod}
              </span>
            ))}
          </div>

          {hasAttribution && (
            <div className="flex flex-wrap items-center gap-3 border-2 border-[var(--ags-ink)] bg-[var(--ags-surface-muted)] px-4 py-2.5 text-xs">
              {skill.authorName && (
                <span className="ags-font-hud inline-flex items-center gap-1.5 font-bold">
                  <UserIcon size={14} weight="bold" />
                  <span>
                    {locale === 'zh' ? '作者' : 'AUTHOR'}: {skill.authorName}
                  </span>
                </span>
              )}
              {skill.license && (
                <span className="ags-font-hud inline-flex items-center gap-1.5 border border-[var(--ags-ink)] bg-[var(--ags-surface)] px-2 py-0.5 font-bold">
                  <ScalesIcon size={14} weight="bold" />
                  <span>
                    {locale === 'zh' ? '协议' : 'LICENSE'}: {skill.license}
                  </span>
                </span>
              )}
              {skill.sourceUrl && (
                <a
                  href={skill.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ags-font-mono inline-flex items-center gap-1 font-semibold underline hover:text-[var(--ags-coin-amber)]"
                >
                  <ArrowSquareOutIcon size={14} weight="bold" />
                  <span>{locale === 'zh' ? `开源仓库 · ${sourceLabel}` : sourceLabel}</span>
                </a>
              )}
              {shortCommit &&
                (commitUrl ? (
                  <a
                    href={commitUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ags-font-mono inline-flex items-center gap-1 border border-[var(--ags-ink)] bg-[var(--ags-surface)] px-2 py-0.5 font-semibold hover:bg-[var(--ags-coin-amber)]/30"
                  >
                    <GitCommitIcon size={14} weight="bold" />
                    <span>
                      {locale === 'zh' ? `同步提交 ${shortCommit}` : `SYNC ${shortCommit}`}
                    </span>
                  </a>
                ) : (
                  <span className="ags-font-mono inline-flex items-center gap-1 border border-[var(--ags-ink)] bg-[var(--ags-surface)] px-2 py-0.5 font-semibold">
                    <GitCommitIcon size={14} weight="bold" />
                    <span>
                      {locale === 'zh' ? `同步提交 ${shortCommit}` : `SYNC ${shortCommit}`}
                    </span>
                  </span>
                ))}
              {skill.upstreamPrUrl && (
                <a
                  href={skill.upstreamPrUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ags-font-hud inline-flex items-center gap-1 border border-[var(--ags-ink)] bg-[var(--ags-mana-cyan)]/25 px-2 py-0.5 font-bold hover:bg-[var(--ags-coin-amber)]/40"
                >
                  <GitPullRequestIcon size={14} weight="bold" />
                  <span>{locale === 'zh' ? '上游修复 PR' : 'UPSTREAM PR'}</span>
                </a>
              )}
            </div>
          )}

          <p className="text-sm">
            {locale === 'zh'
              ? `请在游戏项目中让 Codex 执行下面的命令（需要 Node.js 24+）。安装后新开对话，输入 $${skill.slug} 和你的需求。`
              : `Ask Codex to run this in your game project (Node.js 24+). Start a new chat with $${skill.slug} and your request.`}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center justify-between gap-2 border-2 border-[var(--ags-ink)] bg-[var(--ags-crt-bg)] px-4 py-2.5 text-[var(--ags-crt-fg)]">
              <span className="ags-font-mono flex items-center gap-2 text-xs sm:text-sm overflow-x-auto">
                <TerminalWindowIcon
                  size={16}
                  weight="bold"
                  className="shrink-0 text-[var(--ags-crt-phosphor)]"
                />
                <code className="break-all">{installCmd}</code>
              </span>
              <button
                type="button"
                onClick={handleCopyInstall}
                className="ags-font-hud shrink-0 border border-[var(--ags-crt-fg)] px-2.5 py-1 text-[11px] hover:bg-[var(--ags-coin-amber)] hover:text-black cursor-pointer"
              >
                {hasCopiedInstall ? copy.copiedCli : copy.copyCli}
              </button>
            </div>

            <a
              href={`/api/v1/skills/${skill.slug}/bundle?locale=${locale}&mode=byok`}
              download={`${skill.slug}-byok-bundle.json`}
              className="ags-btn-arcade ags-btn-secondary ags-font-hud px-4 py-2.5 text-xs"
            >
              <DownloadSimpleIcon size={15} weight="bold" />
              <span>{copy.downloadByok}</span>
            </a>
          </div>
        </div>
      </header>

      {/* Main Split: Instruction Booklet (Left) + Live CRT Playground (Right) */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-7 space-y-6">
          <section className="ags-cartridge p-6 sm:p-8 space-y-4">
            <div className="flex items-center justify-between border-b-2 border-[var(--ags-ink)] pb-3">
              <h2 className="ags-font-hud text-sm font-bold">SKILL.MD · INSTRUCTION MANUAL</h2>
              <button
                type="button"
                onClick={handleCopyRawMarkdown}
                className="ags-font-hud inline-flex items-center gap-1 border border-[var(--ags-ink)] bg-[var(--ags-surface-muted)] px-2.5 py-1 text-[11px] hover:bg-[var(--ags-coin-amber)] cursor-pointer"
              >
                {hasCopiedMarkdown ? (
                  <CheckIcon size={13} weight="bold" />
                ) : (
                  <CopyIcon size={13} weight="bold" />
                )}
                {hasCopiedMarkdown ? 'COPIED' : 'COPY SKILL.MD'}
              </button>
            </div>

            <pre className="ags-font-mono whitespace-pre-wrap text-sm leading-relaxed text-[var(--ags-ink)] max-w-[72ch]">
              {localized.skillMarkdown}
            </pre>
          </section>

          {skill.files.length > 0 && (
            <section className="ags-cartridge p-6 space-y-4">
              <h3 className="ags-font-hud flex items-center gap-2 text-sm font-bold">
                <FileCodeIcon size={18} weight="bold" />
                BUNDLED SCRIPTS &amp; REFERENCES ({skill.files.length})
              </h3>
              {skill.files.map((file) => (
                <details
                  key={file.path}
                  open={skill.files.length <= 3}
                  className="border-2 border-[var(--ags-ink)]"
                >
                  <summary className="ags-font-mono flex cursor-pointer items-center justify-between gap-2 bg-[var(--ags-surface-muted)] px-3 py-2 text-xs font-bold hover:bg-[var(--ags-coin-amber)]/30">
                    <span>{file.path}</span>
                    <span className="ags-font-hud uppercase text-[10px] opacity-80">
                      {file.kind} · {(file.content.length / 1024).toFixed(1)} KB
                    </span>
                  </summary>
                  <pre className="ags-font-mono max-h-[420px] overflow-auto border-t border-[var(--ags-ink)] bg-[var(--ags-crt-bg)] p-3.5 text-xs text-[var(--ags-crt-fg)]">
                    {file.content}
                  </pre>
                </details>
              ))}
            </section>
          )}
        </div>

        <div className="lg:col-span-5 lg:sticky lg:top-20">
          <ArcadePlaygroundBezel
            skill={skill}
            locale={locale}
            availableMana={availableMana}
            isAuthenticated={isAuthenticated}
          />
        </div>
      </div>

      <SkillCommunity slug={skill.slug} zh={locale === 'zh'} />
    </div>
  );
}
