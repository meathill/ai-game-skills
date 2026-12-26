import { useState } from 'react';
import { WorkForm } from './forms.tsx';
import {
  Action,
  api,
  button,
  type Detail,
  field,
  type Job,
  panel,
  path,
  SignIn,
  type Skill,
  statusText,
  type Translate,
  useAction,
  Verify,
  type Viewer,
} from './shared.tsx';
import { WorkCard } from './work.tsx';
export function RequestCard({ job, t }: { job: Job; t: Translate }) {
  return (
    <a className={panel} href={path(t, { request: job.id })}>
      <div className="flex justify-between gap-2 text-xs items-center">
        <strong className="bg-amber-200 px-2 py-1 border">
          {job.amount ? `${job.amount} Mana` : t('无偿', 'Free')}
        </strong>
        {statusText(job.state, t)}
      </div>
      <h3 className="text-xl font-bold">{job.title}</h3>
      <p className="line-clamp-3">{job.description}</p>
      <div className="text-sm">
        {job.slug} · {job.name}
      </div>
      {job.amount === 0 && (
        <p>
          {job.working} {t('人正在做', 'working')}
        </p>
      )}
    </a>
  );
}
export function RequestPage({
  detail,
  t,
  me,
  skills,
  admin = false,
}: {
  detail: Detail;
  t: Translate;
  me?: Viewer | null;
  skills: Skill[];
  admin?: boolean;
}) {
  const { row: j, works, history } = detail;
  const a = useAction();
  const [reason, set] = useState('');
  const owner = me?.id === j.owner;
  const creator = me?.id === j.claimant;
  const review = j.state === 'review' || j.state === 'review2';
  const hasReason = admin || (owner && review);
  const paid = !!j.amount;
  function act(action: string, msg?: string) {
    if (msg && !window.confirm(msg)) return;
    void a.run(async () => {
      const base = admin ? '/admin/api/community/disputes' : 'requests';
      await api(`${base}/${j.id}/${action}`, { version: j.version, reason, enable: !j.marked });
      if (admin) location.assign('/admin/disputes');
      else location.reload();
    });
  }
  return (
    <div className="space-y-5">
      <section className={panel}>
        <div className="flex flex-wrap gap-2 font-bold items-center">
          <span className="border px-2 bg-amber-200">
            {paid ? `${j.amount} Mana` : t('无偿', 'Free')}
          </span>
          {statusText(j.state, t)} · {j.slug}
        </div>
        {paid && j.delivery !== 'auto' && (
          <p>
            {j.delivery === 'assets'
              ? t('素材需站内上传原件', 'Original assets required')
              : t('代码可上传或提交外链', 'Code files or external link')}
          </p>
        )}
        <h2 className="text-2xl font-extrabold">{j.title}</h2>
        <p className="text-sm">
          {j.name} · {new Date(j.created).toLocaleString()}{' '}
          {paid ? j.creator && `→ ${j.creator}` : `· ${j.working} ${t('人正在做', 'working')}`}
        </p>
        <p className="whitespace-pre-wrap">{j.description}</p>
        {j.deadline && (
          <p className="bg-amber-100 p-2 font-semibold">
            {t('截止', 'Due')} · {new Date(j.deadline).toLocaleString()}
          </p>
        )}
        {review && owner && (
          <p>
            {t(
              '请在 72 小时内检查文件及外链权限。逾期未提出异议将自动发奖。',
              'Check files and links within 72 hours. The reward is paid automatically unless you object.',
            )}
          </p>
        )}
        {history.map((h) => (
          <p key={`${h.created}-${h.action}`} className="border-l-2 pl-3 text-sm">
            {new Date(h.created).toLocaleString()} · {statusText(h.action, t)} {h.reason}
          </p>
        ))}
        {hasReason && (
          <label className="block">
            {admin
              ? '裁决理由 / Decision reason'
              : t('异议原因（仅提出异议时填写）', 'Reason for objection')}
            <textarea
              className={field}
              value={reason}
              maxLength={2000}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        )}
        {paid && j.state === 'open' && !owner && me && <Verify t={t} me={me} />}
        {a.feedback}
        <fieldset disabled={a.busy} className="flex flex-wrap gap-3">
          {!me && !admin && <SignIn t={t} />}
          {me && !paid && (
            <Action onClick={() => act('participation')}>
              {j.marked ? t('取消标记', 'Stop working') : t('我在做', 'I’m working on it')}
            </Action>
          )}
          {owner && j.state === 'open' && (
            <Action
              onClick={() =>
                act(
                  paid ? 'cancel' : 'resolve',
                  paid ? t('取消并解冻？', 'Cancel and release funds?') : undefined,
                )
              }
            >
              {paid ? t('取消悬赏', 'Cancel bounty') : t('标记已解决', 'Mark solved')}
            </Action>
          )}
          {paid && j.state === 'open' && !owner && me?.verified && (
            <Action
              main
              onClick={() =>
                act(
                  'claim',
                  t('确认认领？请在 24 小时内交付。', 'Claim and deliver within 24 hours?'),
                )
              }
            >
              {t('认领 · 24 小时', 'Claim · 24h')}
            </Action>
          )}
          {owner && review && (
            <>
              <Action
                main
                onClick={() => act('accept', t('确认验收并发放 Mana？', 'Approve and pay Mana?'))}
              >
                {t('验收并发奖', 'Accept and pay')}
              </Action>
              <Action disabled={!reason.trim()} onClick={() => act('object')}>
                {j.state === 'review'
                  ? t('要求补交一次', 'Request revision')
                  : t('请求管理员裁决', 'Escalate dispute')}
              </Action>
            </>
          )}
          {creator && j.state === 'revision' && (
            <Action
              onClick={() =>
                act('decline', t('拒绝会全额退款，确认？', 'Decline and refund in full?'))
              }
            >
              {t('拒绝补交', 'Decline revision')}
            </Action>
          )}
          {admin &&
            ['award', 'refund'].map((action) => (
              <Action
                key={action}
                disabled={!reason.trim()}
                onClick={() => act(action, '确认最终裁决？ / Confirm final decision?')}
              >
                {action === 'award' ? '发奖 / Award' : '退款 / Refund'}
              </Action>
            ))}
        </fieldset>
      </section>
      {works.map((work) => (
        <WorkCard work={work} key={work.id} full admin={admin} t={t} />
      ))}
      {me && (!paid || (creator && ['claimed', 'revision'].includes(j.state))) && (
        <WorkForm t={t} skills={skills} job={j} slug={j.slug} />
      )}
      <a className={button} href={path(t, { tab: 'requests', slug: j.slug })}>
        {t('更多求助', 'More requests')}
      </a>
    </div>
  );
}
