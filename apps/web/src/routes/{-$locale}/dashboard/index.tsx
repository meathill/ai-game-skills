import { CLI_COMMAND } from '@aigameskills/skills-spec';
import {
  CoinsIcon,
  CopyIcon,
  CreditCardIcon,
  KeyIcon,
  PlusIcon,
  SignOutIcon,
  TrashIcon,
} from '@phosphor-icons/react';
import { createFileRoute, Link, useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { localePath, resolveLocale } from '../../../lib/i18n.ts';
import { readPlaygroundReturn } from '../../../lib/playground-return.ts';
import { buildNoIndexHead } from '../../../lib/seo.ts';
import {
  createDashboardApiKeyFn,
  fetchDashboardDataFn,
  openStripePortalFn,
  revokeDashboardApiKeyFn,
} from '../../../server/functions/storefront-fns.ts';

export const Route = createFileRoute('/{-$locale}/dashboard/')({
  loader: async () => fetchDashboardDataFn(),
  head: ({ params }) => {
    const locale = resolveLocale(params.locale);
    return buildNoIndexHead(
      locale === 'zh' ? '开发者主机 · AI Game Skills' : 'Developer Console · AI Game Skills',
    );
  },
  component: PlayerDashboardPage,
});

function PlayerDashboardPage() {
  const { locale: rawLocale } = Route.useParams();
  const locale = resolveLocale(rawLocale);
  const data = Route.useLoaderData();
  const router = useRouter();

  const createKeyFn = useServerFn(createDashboardApiKeyFn);
  const revokeKeyFn = useServerFn(revokeDashboardApiKeyFn);
  const portalFn = useServerFn(openStripePortalFn);

  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);

  const [newKeyName, setNewKeyName] = useState('');
  const [revealedRawKey, setRevealedRawKey] = useState<string | null>(null);

  async function handleEmailAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setIsSubmittingAuth(true);
    try {
      const endpoint =
        authMode === 'signup' ? '/api/auth/sign-up/email' : '/api/auth/sign-in/email';
      const payload =
        authMode === 'signup'
          ? { name: name.trim() || 'Indie Maker', email: email.trim(), password }
          : { email: email.trim(), password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string };
        setAuthError(errBody.message ?? `Authentication failed (${res.status})`);
      } else {
        const next = sessionStorage.getItem('communityReturn');
        if (next && (readPlaygroundReturn(next) || /^\/(zh\/)?community(\?|$)/.test(next))) {
          sessionStorage.removeItem('communityReturn');
          location.assign(next);
          return;
        }
        await router.invalidate();
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  }

  async function handleSignOut() {
    await fetch('/api/auth/sign-out', { method: 'POST' });
    await router.invalidate();
  }

  async function handleCreateKey(e: React.FormEvent) {
    e.preventDefault();
    const created = await createKeyFn({ data: { name: newKeyName || 'Local Agent CLI' } });
    setRevealedRawKey(created.rawKey);
    setNewKeyName('');
    await router.invalidate();
  }

  async function handleRevokeKey(keyId: string) {
    await revokeKeyFn({ data: { keyId } });
    await router.invalidate();
  }

  async function handleOpenBillingPortal() {
    const { portalUrl } = await portalFn();
    window.location.href = portalUrl;
  }

  if (!data.user || !data.wallet) {
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <div className="ags-cartridge p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <span className="ags-font-hud text-xs text-[var(--ags-ink-muted)]">
              {locale === 'zh' ? '开发者账号' : 'PLAYER AUTHENTICATION'}
            </span>
            <h1 className="ags-font-pixel-display text-3xl">
              {authMode === 'signup'
                ? locale === 'zh'
                  ? '创建开发者账号（立领 50 Mana）'
                  : 'CREATE ACCOUNT (+50 FREE MANA)'
                : locale === 'zh'
                  ? '登录开发者主机'
                  : 'SIGN IN TO CONSOLE'}
            </h1>
          </div>

          <form onSubmit={handleEmailAuthSubmit} className="space-y-3.5">
            {authMode === 'signup' && (
              <div>
                <label htmlFor="auth-name" className="ags-font-hud block text-xs mb-1">
                  {locale === 'zh' ? '工作室或昵称' : 'STUDIO / HANDLE'}
                </label>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="PixelForge Studio"
                  className="w-full border-2 border-[var(--ags-ink)] bg-[var(--ags-surface)] px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="ags-font-hud block text-xs mb-1">
                {locale === 'zh' ? '邮箱' : 'EMAIL'}
              </label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dev@studio.com"
                className="w-full border-2 border-[var(--ags-ink)] bg-[var(--ags-surface)] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="ags-font-hud block text-xs mb-1">
                {locale === 'zh' ? '密码（至少 8 位）' : 'PASSWORD (MIN 8 CHARS)'}
              </label>
              <input
                id="auth-password"
                type="password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border-2 border-[var(--ags-ink)] bg-[var(--ags-surface)] px-3 py-2 text-sm"
              />
            </div>

            {authError && <p className="text-xs font-semibold text-rose-700">{authError}</p>}

            <button
              type="submit"
              disabled={isSubmittingAuth}
              className="ags-btn-arcade ags-btn-primary ags-font-hud w-full py-2.5 text-xs"
            >
              {isSubmittingAuth
                ? locale === 'zh'
                  ? '请稍候…'
                  : 'WORKING...'
                : authMode === 'signup'
                  ? locale === 'zh'
                    ? '注册并领取 50 Mana'
                    : 'INSERT COIN & START (+50 MANA)'
                  : locale === 'zh'
                    ? '登录'
                    : 'SIGN IN'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => setAuthMode(authMode === 'signup' ? 'signin' : 'signup')}
            className="ags-font-hud w-full text-center text-xs underline cursor-pointer"
          >
            {authMode === 'signup'
              ? locale === 'zh'
                ? '已有账号？登录'
                : 'Already have an account? Sign in'
              : locale === 'zh'
                ? '还没有账号？注册领取 50 Mana'
                : 'Need an account? Sign up for 50 free Mana'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="ags-font-hud text-xs text-[var(--ags-ink-muted)]">
            PLAYER CONSOLE · {data.user.email}
          </span>
          <h1 className="ags-font-pixel-display text-4xl">
            WELCOME, {data.user.name.toUpperCase()}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            className="ags-btn-arcade ags-btn-primary px-3 py-2 text-xs"
            href={localePath(locale, '/community?tab=mine')}
          >
            {locale === 'zh' ? '作品、求助与通知' : 'My community'}
          </a>
          {data.wallet.planTier !== 'free' && (
            <button
              type="button"
              onClick={handleOpenBillingPortal}
              className="ags-btn-arcade ags-btn-secondary ags-font-hud px-3.5 py-2 text-xs"
            >
              <CreditCardIcon size={15} weight="bold" />
              BILLING PORTAL
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="ags-btn-arcade ags-btn-secondary ags-font-hud px-3.5 py-2 text-xs"
          >
            <SignOutIcon size={15} weight="bold" />
            SIGN OUT
          </button>
        </div>
      </div>

      {/* Dual-Bucket Mana HUD */}
      <section className="ags-crt-bezel p-6 grid gap-6 md:grid-cols-3">
        <div>
          <span className="ags-font-hud text-xs text-[var(--ags-crt-muted)]">TOTAL AVAILABLE</span>
          <p className="ags-font-pixel-display text-5xl text-[var(--ags-coin-amber)] mt-1">
            {data.wallet.availableCredits} MANA
          </p>
          <span className="ags-font-hud text-[11px] text-[var(--ags-crt-phosphor)] uppercase">
            PLAN: {data.wallet.planTier}
          </span>
        </div>

        <div>
          <span className="ags-font-hud text-xs text-[var(--ags-crt-muted)]">
            CYCLE SUBSCRIPTION BUCKET (SPENT FIRST)
          </span>
          <p className="ags-font-pixel-display text-3xl text-[var(--ags-crt-fg)] mt-1">
            {data.wallet.activeSubCredits} MANA
          </p>
        </div>

        <div className="flex flex-col justify-between">
          <div>
            <span className="ags-font-hud text-xs text-[var(--ags-crt-muted)]">
              PERMANENT TOP-UP BUCKET (NEVER EXPIRES)
            </span>
            <p className="ags-font-pixel-display text-3xl text-[var(--ags-mana-cyan)] mt-1">
              {data.wallet.topupCredits} MANA
            </p>
          </div>
          <Link
            to={localePath(locale, '/pricing')}
            className="ags-btn-arcade ags-btn-primary ags-font-hud mt-3 px-3 py-1.5 text-xs self-start"
          >
            <CoinsIcon size={14} weight="fill" />
            REFILL / UPGRADE
          </Link>
        </div>
      </section>

      {/* API Keys Management */}
      <section className="ags-cartridge p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="ags-font-hud flex items-center gap-2 text-sm font-bold">
              <KeyIcon size={18} weight="bold" />
              UNIFIED PROXY API KEYS (`AGS_API_KEY`)
            </h2>
            <p className="text-xs text-[var(--ags-ink-muted)] mt-0.5">
              Use with `{CLI_COMMAND} login &lt;key&gt;` or `https://aigameskills.com/api/v1`
            </p>
          </div>

          <form onSubmit={handleCreateKey} className="flex gap-2">
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="e.g. MacBook Claude Code"
              className="border-2 border-[var(--ags-ink)] bg-[var(--ags-surface)] px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="ags-btn-arcade ags-btn-primary ags-font-hud px-3 py-1.5 text-xs"
            >
              <PlusIcon size={14} weight="bold" />
              NEW KEY
            </button>
          </form>
        </div>

        {revealedRawKey && (
          <div className="border-2 border-[var(--ags-ink)] bg-[var(--ags-coin-amber)]/35 p-4 space-y-2">
            <p className="ags-font-hud text-xs font-bold">
              SAVE THIS KEY NOW. IT WILL NEVER BE SHOWN AGAIN:
            </p>
            <div className="flex items-center justify-between gap-2 bg-[var(--ags-crt-bg)] px-3 py-2 text-[var(--ags-crt-phosphor)]">
              <code className="ags-font-mono text-xs break-all">{revealedRawKey}</code>
              <button
                type="button"
                onClick={() => void navigator.clipboard.writeText(revealedRawKey)}
                className="ags-font-hud shrink-0 border border-current px-2 py-1 text-[10px] cursor-pointer"
              >
                <CopyIcon size={13} weight="bold" />
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-[var(--ags-ink)]/15 border-t border-[var(--ags-ink)]/20">
          {data.apiKeys.length === 0 ? (
            <p className="py-4 text-xs text-[var(--ags-ink-muted)]">
              No active API keys yet. Create one above to connect your local coding agent.
            </p>
          ) : (
            data.apiKeys.map((k) => (
              <div key={k.id} className="flex items-center justify-between py-3 text-xs">
                <div>
                  <span className="font-bold">{k.name}</span>
                  <code className="ags-font-mono ml-3 bg-[var(--ags-surface-muted)] px-2 py-0.5">
                    {k.key_prefix}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={() => handleRevokeKey(k.id)}
                  className="ags-font-hud inline-flex items-center gap-1 text-rose-700 hover:underline cursor-pointer"
                >
                  <TrashIcon size={14} weight="bold" />
                  REVOKE
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Recent Usage & Ledger */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="ags-cartridge p-5 space-y-3">
          <h3 className="ags-font-hud text-xs font-bold">RECENT AI PROXY CALLS</h3>
          {data.recentUsage.length === 0 ? (
            <p className="text-xs text-[var(--ags-ink-muted)]">No proxy requests recorded yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {data.recentUsage.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between border-b border-[var(--ags-ink)]/10 pb-1.5"
                >
                  <span>
                    <strong>{log.model}</strong> ({log.skill_slug ?? 'direct'})
                  </span>
                  <span className="ags-font-hud">-{log.mana_charged} MANA</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="ags-cartridge p-5 space-y-3">
          <h3 className="ags-font-hud text-xs font-bold">MANA LEDGER HISTORY</h3>
          <div className="space-y-2 text-xs">
            {data.recentLedger.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between border-b border-[var(--ags-ink)]/10 pb-1.5"
              >
                <span className="uppercase ags-font-hud text-[11px]">{item.reason}</span>
                <span className="ags-font-mono font-bold">
                  {item.delta_sub + item.delta_topup > 0 ? '+' : ''}
                  {item.delta_sub + item.delta_topup} MANA
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
