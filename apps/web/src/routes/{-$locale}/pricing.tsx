import { CoinsIcon, LightningIcon, SparkleIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { localePath, resolveLocale } from '../../lib/i18n.ts';
import { buildPageSeoHead, STATIC_PAGE_SEO } from '../../lib/seo.ts';
import type { BillingSku } from '../../server/billing/stripe-service.ts';
import {
  getViewerContextFn,
  startStripeCheckoutFn,
} from '../../server/functions/storefront-fns.ts';

export const Route = createFileRoute('/{-$locale}/pricing')({
  loader: async () => getViewerContextFn(),
  head: ({ params }) => {
    const locale = resolveLocale(params.locale);
    const seo = STATIC_PAGE_SEO.pricing[locale];
    return buildPageSeoHead({
      locale,
      normalizedPath: '/pricing',
      title: seo.title,
      description: seo.description,
    });
  },
  component: PricingPage,
});

function PricingPage() {
  const { locale: rawLocale } = Route.useParams();
  const locale = resolveLocale(rawLocale);
  const { user } = Route.useLoaderData();
  const checkoutFn = useServerFn(startStripeCheckoutFn);
  const [loadingSku, setLoadingSku] = useState<BillingSku | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleCheckout(sku: BillingSku) {
    setErrorMsg(null);
    setLoadingSku(sku);
    try {
      const { checkoutUrl } = await checkoutFn({ data: { sku } });
      window.location.href = checkoutUrl;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start Stripe Checkout');
      setLoadingSku(null);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-12">
      <div className="space-y-3">
        <span className="ags-font-hud inline-flex items-center gap-1.5 border-2 border-[var(--ags-ink)] bg-[var(--ags-coin-amber)] px-3 py-1 text-xs font-bold">
          <SparkleIcon size={14} weight="fill" />
          SUPPLY SHOP &amp; MANA ARMORY
        </span>
        <h1 className="ags-font-pixel-display text-4xl sm:text-6xl">
          {locale === 'zh'
            ? '一张订阅卡，接通全模态游戏 AI 管线'
            : 'ONE UNIFIED KEY FOR CODE, SPRITES, SFX & VIDEO'}
        </h1>
        <p className="max-w-2xl text-base text-[var(--ags-ink-muted)]">
          {locale === 'zh'
            ? '所有 SKILL.md 永久免费阅读与 BYOK。升级 Indie Pro 获取月度 Mana 额度、CLI 自动增量同步与免配多平台密钥的一站式 AI 网关。'
            : 'Every SKILL.md stays free forever. Subscribe for monthly Mana refills, instant CLI sync, and zero multi-vendor API key juggling.'}
        </p>
      </div>

      {errorMsg && (
        <div className="ags-cartridge border-[var(--ags-danger-rose)] bg-rose-50 p-4 text-sm text-rose-900 flex items-center gap-2">
          <WarningCircleIcon size={18} weight="fill" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Subscription Tiers */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Starter Free */}
        <div className="ags-cartridge flex flex-col justify-between p-6 space-y-6">
          <div className="space-y-3">
            <span className="ags-font-hud text-xs text-[var(--ags-ink-muted)]">
              TIER 01 · STARTER
            </span>
            <h2 className="ags-font-pixel-display text-4xl">$0</h2>
            <p className="text-sm text-[var(--ags-ink-muted)]">
              {locale === 'zh'
                ? '适合尝鲜在线演练场与自备 Key 玩家'
                : 'For BYOK builders & Playground trials'}
            </p>
            <ul className="space-y-2 pt-2 text-sm">
              <li>* {locale === 'zh' ? '注册立赠 50 体验 Mana' : '50 Starter Mana on sign-up'}</li>
              <li>
                *{' '}
                {locale === 'zh'
                  ? '无限制浏览与下载全部公开 Skills'
                  : 'Unlimited SKILL.md browsing & BYOK export'}
              </li>
              <li>
                * {locale === 'zh' ? '支持网页端 CRT 演练场试跑' : 'Live CRT Web Playground access'}
              </li>
            </ul>
          </div>

          <Link
            to={localePath(locale, '/dashboard')}
            className="ags-btn-arcade ags-btn-secondary ags-font-hud w-full py-2.5 text-xs"
          >
            {user ? 'OPEN CONSOLE' : 'CLAIM 50 FREE MANA'}
          </Link>
        </div>

        {/* Indie Pro Monthly */}
        <div className="ags-cartridge flex flex-col justify-between p-6 space-y-6 bg-[var(--ags-coin-amber)]/15">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="ags-font-hud text-xs font-bold">TIER 02 · INDIE PRO</span>
              <span className="ags-font-hud bg-[var(--ags-ink)] text-[var(--ags-surface)] px-2 py-0.5 text-[10px]">
                POPULAR
              </span>
            </div>
            <h2 className="ags-font-pixel-display text-4xl">
              $19 <span className="text-lg font-sans font-normal">/ mo</span>
            </h2>
            <p className="text-sm text-[var(--ags-ink-muted)]">
              {locale === 'zh'
                ? '独立游戏日常高频研发主力套餐'
                : 'Built for active solo devs & game jams'}
            </p>
            <ul className="space-y-2 pt-2 text-sm">
              <li>
                *{' '}
                {locale === 'zh'
                  ? '每月发放 2,000 Mana（优先消耗当期额度）'
                  : '2,000 Mana refilled every month'}
              </li>
              <li>
                *{' '}
                {locale === 'zh'
                  ? '多 API Key 签发，直连 Claude / Cursor / CLI'
                  : 'Multiple AGS_API_KEY tokens for local agents'}
              </li>
              <li>
                *{' '}
                {locale === 'zh'
                  ? '像素图、音效与视频生成产物自动持久化至 R2'
                  : 'Permanent R2 hosting for generated sprites & audio'}
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => handleCheckout('pro_monthly')}
            disabled={loadingSku !== null}
            className="ags-btn-arcade ags-btn-primary ags-font-hud w-full py-2.5 text-xs"
          >
            <LightningIcon size={15} weight="fill" />
            {loadingSku === 'pro_monthly' ? 'REDIRECTING...' : 'SUBSCRIBE $19/MO'}
          </button>
        </div>

        {/* Indie Pro Annual */}
        <div className="ags-cartridge flex flex-col justify-between p-6 space-y-6">
          <div className="space-y-3">
            <span className="ags-font-hud text-xs text-[var(--ags-ink-muted)]">
              TIER 03 · STUDIO ANNUAL (SAVE 21%)
            </span>
            <h2 className="ags-font-pixel-display text-4xl">
              $180 <span className="text-lg font-sans font-normal">/ yr</span>
            </h2>
            <p className="text-sm text-[var(--ags-ink-muted)]">
              {locale === 'zh'
                ? '长线商业独立游戏立项团队首选'
                : '25% bonus monthly Mana for full-cycle teams'}
            </p>
            <ul className="space-y-2 pt-2 text-sm">
              <li>
                *{' '}
                {locale === 'zh'
                  ? '每月发放 2,500 Mana（全年共 30,000 Mana）'
                  : '2,500 Mana every month (30,000/yr)'}
              </li>
              <li>
                *{' '}
                {locale === 'zh'
                  ? '包含全部 Indie Pro 一键同步与多模态特权'
                  : 'Everything in Indie Pro + priority queue'}
              </li>
            </ul>
          </div>

          <button
            type="button"
            onClick={() => handleCheckout('pro_yearly')}
            disabled={loadingSku !== null}
            className="ags-btn-arcade ags-btn-secondary ags-font-hud w-full py-2.5 text-xs"
          >
            {loadingSku === 'pro_yearly' ? 'REDIRECTING...' : 'SUBSCRIBE $180/YR'}
          </button>
        </div>
      </div>

      {/* Never-Expiring Mana Top-Up Packs */}
      <section className="ags-crt-bezel p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="ags-font-pixel-display text-3xl text-[var(--ags-crt-fg)]">
            {locale === 'zh'
              ? '永久有效 Mana 补给包（永不过期）'
              : 'PERMANENT MANA TOP-UP POTIONS (NEVER EXPIRE)'}
          </h2>
          <p className="text-sm text-[var(--ags-crt-muted)] mt-1">
            {locale === 'zh'
              ? '系统计费自动优先扣减会重置的月度订阅 Mana，当月耗尽后才无缝扣减永久补给包余额。'
              : 'Our dual-bucket ledger automatically spends expiring monthly Mana first before touching your permanent top-up stash.'}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between border-2 border-[var(--ags-crt-fg)]/40 bg-[var(--ags-crt-panel)] p-4">
            <div>
              <div className="ags-font-hud flex items-center gap-1.5 text-sm text-[var(--ags-mana-cyan)]">
                <CoinsIcon size={16} weight="fill" />
                <span>+1,000 MANA PACK</span>
              </div>
              <p className="text-xs text-[var(--ags-crt-muted)] mt-0.5">
                One-time purchase · Never expires
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCheckout('topup_1000')}
              disabled={loadingSku !== null}
              className="ags-btn-arcade ags-btn-primary ags-font-hud px-4 py-2 text-xs"
            >
              BUY $10
            </button>
          </div>

          <div className="flex items-center justify-between border-2 border-[var(--ags-coin-amber)] bg-[var(--ags-crt-panel)] p-4">
            <div>
              <div className="ags-font-hud flex items-center gap-1.5 text-sm text-[var(--ags-coin-amber)]">
                <CoinsIcon size={16} weight="fill" />
                <span>+4,000 MANA CHEST (14% BONUS)</span>
              </div>
              <p className="text-xs text-[var(--ags-crt-muted)] mt-0.5">
                One-time purchase · Never expires
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCheckout('topup_4000')}
              disabled={loadingSku !== null}
              className="ags-btn-arcade ags-btn-primary ags-font-hud px-4 py-2 text-xs"
            >
              BUY $35
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
