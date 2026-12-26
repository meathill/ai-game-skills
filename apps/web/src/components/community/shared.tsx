import { type ReactNode, useEffect, useState } from 'react';
import type { requestDetail } from '../../server/community/requests.ts';

export type { Asset, Work } from '../../server/community/works.ts';
export type Detail = Awaited<ReturnType<typeof requestDetail>>;
export type Job = Detail['row'];
export type Translate = (zh: string, en: string) => string;
export type Skill = { slug: string; title: string; isDeprecated?: boolean; modalities: string[] };
export type Viewer = {
  id: string;
  email: string;
  verified: boolean;
  available: number;
  held: number;
  notices: {
    id: string;
    request_id: string;
    action: string;
    title: string;
    seen: number | null;
    created: number;
  }[];
};
export const BASE = '/api/v1/community/';
export function path(t: Translate, query: Record<string, string> = {}) {
  return `${t('/zh/community', '/community')}?${new URLSearchParams(query)}`;
}
export async function api<T>(route: string, body?: unknown): Promise<T> {
  const res = await fetch(
    route.startsWith('/') ? route : BASE + route,
    body === undefined
      ? {}
      : {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
  );
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    throw Error(data.message ?? data.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}
export function useData<T>(route: string) {
  const [data, set] = useState<T>();
  const [error, fail] = useState('');
  useEffect(() => {
    let live = true;
    set(undefined);
    fail('');
    if (route)
      api<T>(route)
        .then((value) => {
          if (live) set(value);
        })
        .catch((e) => {
          if (live) fail(e.message);
        });
    return () => {
      live = false;
    };
  }, [route]);
  return { data, error };
}
export function useAction() {
  const [error, set] = useState('');
  const [busy, wait] = useState(false);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    set('');
    try {
      await fn();
    } catch (e) {
      set(e instanceof Error ? e.message : String(e));
    } finally {
      wait(false);
    }
  }
  return {
    run,
    busy,
    feedback: (
      <>
        {error && (
          <p role="alert" className="border-l-4 border-red-600 p-2 text-red-800">
            {error}
          </p>
        )}
        {busy && <p role="status">…</p>}
      </>
    ),
  };
}
export const button = 'ags-btn-arcade ags-btn-secondary px-3 py-2 text-sm';
export const primary = 'ags-btn-arcade ags-btn-primary px-4 py-2 text-sm';
export const field = 'block w-full min-w-0 border-2 border-current bg-white px-3 py-2 font-normal';
export const panel = 'ags-cartridge p-5 space-y-4 min-w-0 wrap-anywhere';
export function Action({
  children,
  onClick,
  main = false,
  disabled = false,
}: {
  children: ReactNode;
  onClick: () => void;
  main?: boolean;
  disabled?: boolean;
}) {
  return (
    <button type="button" className={main ? primary : button} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}
export function Verify({ me, t }: { me: Viewer; t: Translate }) {
  const [sent, set] = useState(false);
  const a = useAction();
  if (me.verified) return null;
  return (
    <div className="border-l-4 border-amber-500 bg-amber-50 p-3 text-sm space-y-2">
      <p>
        {t(
          '发布和认领 Mana 悬赏前需验证邮箱。',
          'Verify your email before posting or claiming a bounty.',
        )}{' '}
        {me.email}
      </p>
      {sent ? (
        <p>
          {t(
            '请查看验证邮件，完成后刷新页面。',
            'Check your inbox, then reload after verification.',
          )}
        </p>
      ) : (
        <Action
          disabled={a.busy}
          onClick={() =>
            a.run(async () => {
              await api('/api/auth/send-verification-email', {
                email: me.email,
                callbackURL: location.href,
              });
              set(true);
            })
          }
        >
          {t('发送验证邮件', 'Send verification email')}
        </Action>
      )}
      {a.feedback}
    </div>
  );
}
export function SignIn({ t }: { t: Translate }) {
  return (
    <a
      className={primary}
      href={t('/zh/dashboard', '/dashboard')}
      onClick={() => sessionStorage.setItem('communityReturn', location.pathname + location.search)}
    >
      {t('登录参与', 'Sign in to participate')}
    </a>
  );
}
export function statusText(key: string, t: Translate) {
  const status: Record<string, string> = {
    open: t('待帮助', 'Open'),
    claimed: t('创作中', 'Claimed'),
    resolved: t('已解决', 'Solved'),
    review: t('等待验收', 'Review'),
    revision: t('等待补交', 'Revision needed'),
    review2: t('再次验收', 'Final review'),
    paid: t('已发奖', 'Paid'),
    refunded: t('已退款', 'Refunded'),
    cancelled: t('已取消', 'Cancelled'),
    dispute: t('待裁决', 'In dispute'),
    contribution: t('新投稿', 'New work'),
    reminder: t('即将到期', 'Deadline approaching'),
  };
  return status[key] ?? key;
}
export function SkillSelect({
  skills,
  t,
  value = '',
}: {
  skills: Skill[];
  t: Translate;
  value?: string;
}) {
  return (
    <select name="slug" required className={field} defaultValue={value}>
      <option value="">{t('选择 Skill', 'Select Skill')}</option>
      {skills.map((s) => (
        <option key={s.slug} value={s.slug}>
          {s.title}
          {s.isDeprecated ? t('（不再推荐）', ' (deprecated)') : ''}
        </option>
      ))}
    </select>
  );
}
export function Pages({
  offset,
  count,
  more,
  t,
}: {
  offset: number;
  count: number;
  more: (offset: number) => string;
  t: Translate;
}) {
  return (
    <div className="flex gap-3">
      {offset > 0 && (
        <a className={button} href={more(offset - 16)}>
          {t('上一页', 'Previous')}
        </a>
      )}
      {count === 16 && (
        <a className={button} href={more(offset + 16)}>
          {t('下一页', 'Next')}
        </a>
      )}
    </div>
  );
}
