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
  const queue = useData<Job[]>(base + 'disputes');
  const mail = useData<{ action: string; total: number; attempts: number }[]>(base + 'mail');
  const item = useData<Detail>(id ? base + 'disputes/' + id : '');
  return (
    <section className="space-y-5 p-5">
      <h1 className="text-2xl font-bold">争议裁决 · Bounties</h1>
      <p role="status">{queue.error || item.error || mail.error}</p>
      {item.data ? (
        <RequestPage detail={item.data} admin t={(zh) => zh} skills={[]} />
      ) : queue.data?.length === 0 ? (
        '暂无争议'
      ) : (
        queue.data?.map((r) => (
          <a className="block border p-3" href={'/admin/disputes?id=' + r.id} key={r.id}>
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
