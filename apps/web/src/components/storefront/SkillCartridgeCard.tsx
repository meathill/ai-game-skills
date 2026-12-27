import {
  CATEGORY_METADATA,
  CLI_COMMAND,
  type SkillDefinition,
  type SupportedLocale,
} from '@aigameskills/skills-spec';
import {
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  DownloadSimpleIcon,
  LightningIcon,
} from '@phosphor-icons/react';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { CATEGORY_COLOR_VAR, localePath, STOREFRONT_COPY } from '../../lib/i18n.ts';

interface SkillCartridgeCardProps {
  skill: SkillDefinition;
  locale: SupportedLocale;
  slotIndex: number;
}

const STAT_PIP_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

function SegmentedStatBar({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="ags-font-hud text-[10px] text-[var(--ags-ink-muted)] uppercase">
        {label}
      </span>
      <div className="flex items-center gap-1.5">
        <meter min={0} max={10} value={value} className="sr-only">
          {value}/10
        </meter>
        <div className="grid grid-cols-10 gap-0.5" aria-hidden="true">
          {STAT_PIP_LEVELS.map((pip) => (
            <span
              key={pip}
              className="h-2.5 w-1.5 border border-[var(--ags-ink)]"
              style={{
                backgroundColor: pip <= value ? 'var(--ags-ink)' : 'var(--ags-surface-muted)',
              }}
            />
          ))}
        </div>
        <span className="ags-font-hud w-7 text-right text-[10px] font-bold">{value}/10</span>
      </div>
    </div>
  );
}

export function SkillCartridgeCard({ skill, locale, slotIndex }: SkillCartridgeCardProps) {
  const [hasCopied, setHasCopied] = useState(false);
  const copy = STOREFRONT_COPY[locale];
  const localized = skill.translations[locale];
  const categoryMeta = CATEGORY_METADATA[skill.category];
  const accentColor = CATEGORY_COLOR_VAR[skill.category];
  const cliCommand = `${CLI_COMMAND} add ${skill.slug}`;
  const slotNumber = String(slotIndex + 1).padStart(2, '0');

  function handleCopyCliCommand() {
    void navigator.clipboard.writeText(cliCommand);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 1800);
  }

  return (
    <article className="ags-cartridge flex flex-col justify-between">
      {/* Top ROM Cartridge Grip & Class Color Strip */}
      <div>
        <div
          className="flex items-center justify-between border-b-2 border-[var(--ags-ink)] px-3 py-1.5"
          style={{ backgroundColor: accentColor }}
        >
          <span className="ags-font-hud bg-[var(--ags-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ags-ink)] border border-[var(--ags-ink)]">
            SLOT #{slotNumber} · {categoryMeta.label[locale]}
          </span>
          <span className="ags-font-hud bg-[var(--ags-ink)] px-1.5 py-0.5 text-[10px] text-[var(--ags-surface)]">
            v{skill.version}
          </span>
        </div>

        <div className="p-4 pb-3">
          <Link
            to={localePath(locale, `/skills/${skill.slug}`)}
            className="group flex items-start justify-between gap-2"
          >
            <h3 className="text-lg font-extrabold leading-snug tracking-tight group-hover:underline">
              {skill.isDeprecated && (locale === 'zh' ? '[不再推荐] ' : '[Deprecated] ')}
              {localized.title}
            </h3>
            <ArrowUpRightIcon
              size={20}
              weight="bold"
              className="mt-0.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>

          <p className="mt-2 line-clamp-2 text-sm text-[var(--ags-ink-muted)] leading-relaxed">
            {localized.summary}
          </p>

          {/* Engine & Modality Pills */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {skill.engines.map((engine) => (
              <span
                key={engine}
                className="ags-font-hud border border-[var(--ags-ink)] bg-[var(--ags-surface-muted)] px-1.5 py-0.5 text-[10px] uppercase"
              >
                {engine}
              </span>
            ))}
            <span className="ags-font-hud inline-flex items-center gap-1 border border-[var(--ags-ink)] bg-[var(--ags-mana-cyan)]/25 px-1.5 py-0.5 text-[10px]">
              <LightningIcon size={11} weight="fill" />
              {skill.playgroundCostMana} MANA
            </span>
          </div>
        </div>
      </div>

      {/* Stat Pips & Bottom Action Bar */}
      <div className="border-t-2 border-[var(--ags-ink)] bg-[var(--ags-surface-muted)]/60 px-4 py-3 space-y-2.5">
        <div className="space-y-1">
          <SegmentedStatBar label={copy.statEfficiency} value={skill.stats.tokenEfficiency} />
          <SegmentedStatBar label={copy.statAutonomy} value={skill.stats.autonomy} />
          <SegmentedStatBar label={copy.statComplexity} value={skill.stats.complexity} />
        </div>

        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--ags-ink)]/20">
          <span className="ags-font-hud inline-flex items-center gap-1 text-[11px] text-[var(--ags-ink-muted)]">
            <DownloadSimpleIcon size={13} weight="bold" />
            {skill.installCount.toLocaleString()}
          </span>

          <button
            type="button"
            onClick={handleCopyCliCommand}
            className="ags-font-hud inline-flex items-center gap-1 border-2 border-[var(--ags-ink)] bg-[var(--ags-surface)] px-2.5 py-1 text-[11px] font-bold hover:bg-[var(--ags-coin-amber)] cursor-pointer transition-colors"
          >
            {hasCopied ? (
              <CheckIcon size={13} weight="bold" />
            ) : (
              <CopyIcon size={13} weight="bold" />
            )}
            {hasCopied ? copy.copiedCli : copy.copyCli}
          </button>
        </div>
      </div>
    </article>
  );
}
