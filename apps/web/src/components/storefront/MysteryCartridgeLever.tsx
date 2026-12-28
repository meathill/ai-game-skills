import type { SupportedLocale } from '@aigameskills/skills-spec';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { CATEGORY_COLOR_VAR, localePath, STOREFRONT_COPY } from '../../lib/i18n.ts';
import type { CatalogSkillItem } from '../../server/functions/storefront-fns.ts';
import { SpriteIcon } from './SpriteIcon.tsx';

interface MysteryCartridgeLeverProps {
  skills: CatalogSkillItem[];
  locale: SupportedLocale;
}

export function MysteryCartridgeLever({ skills, locale }: MysteryCartridgeLeverProps) {
  const [rolledSkill, setRolledSkill] = useState<CatalogSkillItem | null>(null);
  const [isRolling, setIsRolling] = useState(false);
  const navigate = useNavigate();
  const copy = STOREFRONT_COPY[locale];

  function handlePullLever() {
    if (skills.length === 0 || isRolling) {
      return;
    }
    setIsRolling(true);
    let ticks = 0;
    const interval = setInterval(() => {
      const randomIdx = Math.floor(Math.random() * skills.length);
      setRolledSkill(skills[randomIdx] ?? null);
      ticks += 1;
      if (ticks >= 7) {
        clearInterval(interval);
        setIsRolling(false);
      }
    }, 65);
  }

  function handleOpenPickedSkill() {
    if (!rolledSkill) {
      return;
    }
    void navigate({ to: localePath(locale, `/skills/${rolledSkill.slug}`) });
  }

  return (
    <section className="ags-crt-bezel p-5 sm:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1">
          <div className="ags-font-hud inline-flex items-center gap-1.5 text-xs text-[var(--ags-coin-amber)]">
            <SpriteIcon name="sparkle" size={15} />
            <span>ARCADE GACHA · 0 MANA</span>
          </div>
          <h2 className="ags-font-pixel-display text-2xl sm:text-3xl text-[var(--ags-crt-fg)]">
            {copy.mysteryTitle}
          </h2>
          <p className="text-sm text-[var(--ags-crt-muted)]">{copy.mysterySubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handlePullLever}
            disabled={isRolling}
            className="ags-btn-arcade ags-btn-primary ags-font-hud px-4 py-2.5 text-xs"
          >
            <SpriteIcon name="shuffle" size={16} />
            {copy.mysteryButton}
          </button>

          {rolledSkill && (
            <button
              type="button"
              onClick={handleOpenPickedSkill}
              className="ags-font-hud inline-flex items-center gap-2 border-2 border-[var(--ags-crt-fg)] bg-[var(--ags-crt-panel)] px-3.5 py-2 text-xs text-[var(--ags-crt-fg)] hover:bg-[var(--ags-crt-phosphor)] hover:text-[var(--ags-ink)] cursor-pointer transition-colors"
            >
              <span
                className="inline-block h-2.5 w-2.5 border border-black"
                style={{ backgroundColor: CATEGORY_COLOR_VAR[rolledSkill.category] }}
              />
              <span>{rolledSkill.title}</span>
              <SpriteIcon name="arrow-right" size={14} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
