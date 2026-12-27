import type { SkillDefinition, SupportedLocale } from '@aigameskills/skills-spec';
import {
  CoinsIcon,
  LightningIcon,
  PlayIcon,
  TerminalWindowIcon,
  WarningCircleIcon,
} from '@phosphor-icons/react';
import { Link, useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { localePath, STOREFRONT_COPY } from '../../lib/i18n.ts';
import { readDraft } from '../../lib/playground-return.ts';

interface ArcadePlaygroundBezelProps {
  skill: SkillDefinition;
  locale: SupportedLocale;
  availableMana: number | null;
  isAuthenticated: boolean;
}

export function ArcadePlaygroundBezel({
  skill,
  locale,
  availableMana,
  isAuthenticated,
}: ArcadePlaygroundBezelProps) {
  const localized = skill.translations[locale];
  const copy = STOREFRONT_COPY[locale];
  const router = useRouter();
  const [userInput, setUserInput] = useState(localized.playgroundDefaultInput);
  const [apiKeyOverride, setApiKeyOverride] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [textOutput, setTextOutput] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastChargedMana, setLastChargedMana] = useState<number | null>(null);

  const draftKey = 'playground:' + skill.slug;
  useEffect(() => {
    setUserInput(readDraft(sessionStorage, skill.slug, localized.playgroundDefaultInput));
  }, [skill.slug, localized.playgroundDefaultInput]);

  async function handleRunPlayground() {
    setIsRunning(true);
    setErrorMsg(null);
    setTextOutput(null);
    setImageUrl(null);

    const renderedPrompt = localized.playgroundPromptTemplate.replace('{{input}}', userInput);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (apiKeyOverride.trim()) {
      headers.Authorization = `Bearer ${apiKeyOverride.trim()}`;
    }

    try {
      if (skill.playgroundModelClass === 'image') {
        const res = await fetch('/api/v1/images/generations', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            skillSlug: skill.slug,
            prompt: renderedPrompt,
            size: '1024x256',
          }),
        });
        const json = (await res.json()) as {
          data?: Array<{ url: string }>;
          error?: { message: string };
          ags_meta?: { mana_charged: number };
        };
        if (!res.ok) {
          setErrorMsg(json.error?.message ?? `HTTP ${res.status}`);
        } else {
          setImageUrl(json.data?.[0]?.url ?? null);
          setLastChargedMana(json.ags_meta?.mana_charged ?? skill.playgroundCostMana);
          sessionStorage.removeItem(draftKey);
          await router.invalidate();
        }
      } else {
        const res = await fetch('/api/v1/chat/completions', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: 'gemini-2.5-flash',
            skillSlug: skill.slug,
            messages: [
              { role: 'system', content: localized.skillMarkdown },
              { role: 'user', content: renderedPrompt },
            ],
          }),
        });
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          error?: { message: string };
          ags_meta?: { mana_charged: number };
        };
        if (!res.ok) {
          setErrorMsg(json.error?.message ?? `HTTP ${res.status}`);
        } else {
          setTextOutput(json.choices?.[0]?.message?.content ?? '');
          setLastChargedMana(json.ags_meta?.mana_charged ?? skill.playgroundCostMana);
          sessionStorage.removeItem(draftKey);
          await router.invalidate();
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error');
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <div className="ags-crt-bezel flex flex-col">
      {/* CRT Top HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ags-crt-panel)] bg-[var(--ags-crt-panel)] px-4 py-2.5">
        <div className="ags-font-hud flex items-center gap-2 text-xs text-[var(--ags-crt-phosphor)]">
          <TerminalWindowIcon size={16} weight="bold" />
          <span>{copy.playgroundTitle}</span>
        </div>

        <div className="ags-font-hud flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1 text-[var(--ags-mana-cyan)]">
            <LightningIcon size={14} weight="fill" />
            COST: {skill.playgroundCostMana} MANA
          </span>
          {availableMana !== null && (
            <span className="inline-flex items-center gap-1 text-[var(--ags-coin-amber)]">
              <CoinsIcon size={14} weight="fill" />
              WALLET: {availableMana}
            </span>
          )}
        </div>
      </div>

      {/* Input Controls */}
      <div className="p-4 sm:p-5 space-y-4">
        <div>
          <label
            htmlFor="playground-input"
            className="ags-font-hud block text-xs text-[var(--ags-crt-muted)] mb-1.5"
          >
            * {localized.playgroundInputLabel}
          </label>
          <textarea
            id="playground-input"
            rows={3}
            value={userInput}
            onChange={(e) => {
              setUserInput(e.target.value);
              if (sessionStorage.getItem(draftKey) !== null)
                sessionStorage.setItem(draftKey, e.target.value);
            }}
            className="ags-font-mono w-full border-2 border-[var(--ags-crt-muted)]/40 bg-black/50 p-3 text-sm text-[var(--ags-crt-fg)] focus:border-[var(--ags-crt-phosphor)] focus:outline-none"
          />
        </div>

        {!isAuthenticated && (
          <div>
            <label
              htmlFor="playground-apikey"
              className="ags-font-hud block text-[11px] text-[var(--ags-crt-muted)] mb-1"
            >
              {locale === 'zh'
                ? '已有密钥可在这里粘贴，也可以直接登录试跑'
                : 'Use your AGS_API_KEY or sign in below'}
            </label>
            <input
              id="playground-apikey"
              type="password"
              placeholder="ags_live_..."
              value={apiKeyOverride}
              onChange={(e) => setApiKeyOverride(e.target.value)}
              className="ags-font-mono w-full border border-[var(--ags-crt-muted)]/40 bg-black/40 px-3 py-1.5 text-xs text-[var(--ags-crt-fg)] focus:border-[var(--ags-crt-phosphor)] focus:outline-none"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleRunPlayground}
            disabled={isRunning || (!isAuthenticated && !apiKeyOverride.trim())}
            className="ags-btn-arcade ags-btn-primary ags-font-hud px-4 py-2 text-xs"
          >
            <PlayIcon size={15} weight="fill" />
            {isRunning ? copy.playgroundRunning : copy.playgroundRunBtn}
          </button>

          {!isAuthenticated && !apiKeyOverride.trim() && (
            <Link
              to={localePath(locale, '/dashboard')}
              onClick={() => {
                sessionStorage.setItem(draftKey, userInput);
                sessionStorage.setItem('communityReturn', location.pathname);
              }}
              className="ags-font-hud text-xs text-[var(--ags-coin-amber)] underline"
            >
              {locale === 'zh'
                ? '> 登录后回到这里试跑，新用户赠 50 Mana'
                : '> Sign in for 50 free Mana to run live'}
            </Link>
          )}
        </div>

        {/* Error Display */}
        {errorMsg && (
          <div className="border-2 border-[var(--ags-danger-rose)] bg-[var(--ags-danger-rose)]/15 p-3 text-xs text-rose-200 flex items-start gap-2">
            <WarningCircleIcon size={16} weight="fill" className="shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {imageUrl && (
          <a
            className="ags-btn-arcade ags-btn-secondary text-sm"
            href={imageUrl}
            download={
              skill.slug +
              (imageUrl.endsWith('mock-sprite-preview') ? '-preview.svg' : '-preview.png')
            }
          >
            {locale === 'zh' ? '下载生成结果' : 'Download image'}
          </a>
        )}
        {imageUrl && (
          <div className="space-y-2">
            <div className="ags-sprite-checkerboard border-2 border-[var(--ags-crt-phosphor)]/60 p-6 flex items-center justify-center">
              <img
                src={imageUrl}
                alt={localized.title}
                className="ags-pixel-crisp max-h-56 w-auto object-contain"
              />
            </div>
            {lastChargedMana !== null && (
              <p className="ags-font-hud text-[11px] text-[var(--ags-crt-phosphor)]">
                * COMPLETED · CHARGED {lastChargedMana} MANA
              </p>
            )}
          </div>
        )}

        {/* LLM / Code Output */}
        {textOutput && (
          <div className="space-y-2">
            <pre className="ags-font-mono max-h-80 overflow-auto border-2 border-[var(--ags-crt-phosphor)]/50 bg-black/70 p-3.5 text-xs leading-relaxed text-[var(--ags-crt-fg)] whitespace-pre-wrap">
              {textOutput}
            </pre>
            {lastChargedMana !== null && (
              <p className="ags-font-hud text-[11px] text-[var(--ags-crt-phosphor)]">
                * COMPLETED · CHARGED {lastChargedMana} MANA
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
