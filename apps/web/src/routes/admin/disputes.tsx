import { createFileRoute } from '@tanstack/react-router';
import { RequestPage } from '../../components/community/job.tsx';
import { type Detail, type Job, useData } from '../../components/community/shared.tsx';
export const Route = createFileRoute('/admin/disputes')({
  validateSearch: (raw: Record<string, unknown>) => ({
    id: typeof raw.id === 'string' ? raw.id : undefined,
  }),
  component: Disputes,
});
function Disputes() {
  const { id } = Route.useSearch();
  const base = '/admin/api/community/';
  const queue = useData<Job[]>(`${base}disputes`);
  const mail = useData<{ action: string; total: number; attempts: number }[]>(`${base}mail`);
  const stats = useData<{
    held: number;
    overdue: number;
    mismatches: number;
    mailReady: boolean;
    paused: boolean;
  }>(`${base}health`);
  const item = useData<Detail>(id ? `${base}disputes/${id}` : '');
  return (
    <section className="space-y-5 p-5">
      <h1 className="text-2xl font-bold">争议裁决 · Bounties</h1>
      <p role="status">{queue.error || item.error || mail.error || stats.error}</p>
      {stats.data && (
        <div className="space-y-2 border rounded-md bg-white p-4">
          <p>
            冻结 {stats.data.held} Mana · 到期待处理 {stats.data.overdue} · 账目不符{' '}
            {stats.data.mismatches}
          </p>
          {!stats.data.mailReady && (
            <p className="text-amber-800">邮件服务未配置，站内通知仍可用。</p>
          )}
          {stats.data.paused && <p>新悬赏已暂停，已有任务正常处理。</p>}
        </div>
      )}
      {item.data ? (
        <RequestPage detail={item.data} admin t={(zh) => zh} skills={[]} />
      ) : queue.data?.length === 0 ? (
        '暂无争议'
      ) : (
        queue.data?.map((r) => (
          <a className="block border p-3" href={`/admin/disputes?id=${r.id}`} key={r.id}>
            {r.title} · {r.amount} Mana
          </a>
        ))
      )}
      <h2>邮件发送队列 · Outbox</h2>
      {mail.data?.map((m) => (
        <p key={m.action + m.attempts}>
          {m.action} · 待发 {m.total} · 已尝试 {m.attempts}
        </p>
      ))}
    </section>
  );
}
