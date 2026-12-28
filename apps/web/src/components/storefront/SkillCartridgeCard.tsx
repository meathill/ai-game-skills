import { CATEGORY_METADATA, CLI_COMMAND, type SupportedLocale } from '@aigameskills/skills-spec';
import { Link } from '@tanstack/react-router';
import { type CSSProperties, useState } from 'react';
import { CATEGORY_COLOR_VAR, localePath, STOREFRONT_COPY } from '../../lib/i18n.ts';
import type { CatalogSkillItem } from '../../server/functions/storefront-fns.ts';
import { SpriteIcon } from './SpriteIcon.tsx';

interface SkillCartridgeCardProps {
  skill: CatalogSkillItem;
  locale: SupportedLocale;
  slotIndex: number;
}

function SegmentedStatBar({ label, value }: { label: string; value: number }) {
  const barStyle = { '--stat-pct': `${value * 10}%` } as CSSProperties;
  return (
    <div className="ags-card-stat-row">
      <span className="ags-card-stat-label">{label}</span>
      <div className="flex items-center gap-1.5">
        <meter
          className="ags-stat-track"
          min={0}
          max={10}
          value={value}
          aria-label={label}
          style={barStyle}
        >
          {value}/10
        </meter>
        <span className="ags-card-stat-val">{value}/10</span>
      </div>
    </div>
  );
}

export function SkillCartridgeCard({ skill, locale, slotIndex }: SkillCartridgeCardProps) {
  const [hasCopied, setHasCopied] = useState(false);
  const copy = STOREFRONT_COPY[locale];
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
      <div>
        <div className="ags-card-strip" style={{ backgroundColor: accentColor }}>
          <span className="ags-card-slot">
            SLOT #{slotNumber} · {categoryMeta.label[locale]}
          </span>
          <span className="ags-card-ver">v{skill.version}</span>
        </div>

        <div className="ags-card-body">
          <Link
            to={localePath(locale, `/skills/${skill.slug}`)}
            className="group flex items-start justify-between gap-2"
          >
            <h3 className="ags-card-title">
              {skill.isDeprecated && (locale === 'zh' ? '[不再推荐] ' : '[Deprecated] ')}
              {skill.title}
            </h3>
            <SpriteIcon
              name="arrow-up-right"
              size={20}
              className="mt-0.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </Link>

          <p className="ags-card-summary">{skill.summary}</p>

          <div className="ags-card-tags">
            {skill.engines.map((engine) => (
              <span key={engine} className="ags-card-tag">
                {engine}
              </span>
            ))}
            <span className="ags-card-mana">
              <SpriteIcon name="lightning" size={11} />
              {skill.playgroundCostMana} MANA
            </span>
          </div>
        </div>
      </div>

      <div className="ags-card-footer">
        <div className="ags-card-stats">
          <SegmentedStatBar label={copy.statEfficiency} value={skill.stats.tokenEfficiency} />
          <SegmentedStatBar label={copy.statAutonomy} value={skill.stats.autonomy} />
          <SegmentedStatBar label={copy.statComplexity} value={skill.stats.complexity} />
        </div>

        <div className="ags-card-actions">
          <span className="ags-card-installs">
            <SpriteIcon name="download-simple" size={13} />
            {skill.installCount.toLocaleString()}
          </span>

          <button type="button" onClick={handleCopyCliCommand} className="ags-card-copy">
            <SpriteIcon name={hasCopied ? 'check' : 'copy'} size={13} />
            {hasCopied ? copy.copiedCli : copy.copyCli}
          </button>
        </div>
      </div>
    </article>
  );
}
