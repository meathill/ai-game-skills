import {
  GameControllerIcon,
  HandHeartIcon,
  ImagesIcon,
  PlusIcon,
  UserCircleIcon,
} from '@phosphor-icons/react';
import { RequestForm, WorkForm } from './forms.tsx';
import { RequestCard, RequestPage } from './job.tsx';
import {
  Action,
  api,
  button,
  type Detail,
  field,
  type Job,
  Pages,
  panel,
  path,
  primary,
  SignIn,
  type Skill,
  statusText,
  type Translate,
  useAction,
  useData,
  Verify,
  type Viewer,
  type Work,
} from './shared.tsx';
import { WorkCard } from './work.tsx';

type Params = Record<string, string>;
function Inbox({ me, t }: { me: Viewer; t: Translate }) {
  const { data } = useData<{ id: string; name: string; client: string }[]>('/oauth/connections');
  const a = useAction();
  return (
    <section className={panel}>
      <h2 className="font-bold text-lg">
        {t('我的悬赏', 'Bounty balance')} · {me.available} Mana · {t('冻结', 'Held')} {me.held}
      </h2>
      <Verify t={t} me={me} />
      <details>
        <summary className="font-semibold cursor-pointer">
          MCP · {t('已授权的应用', 'Connected clients')} ({data?.length ?? 0})
        </summary>
        <code>{location.origin}/mcp</code>
        {data?.map((g) => (
          <p className="mt-2" key={g.id}>
            {g.name ?? g.client}{' '}
            <Action
              onClick={() =>
                a.run(async () => {
                  await api('/oauth/connections', { id: g.id });
                  location.reload();
                })
              }
            >
              {t('撤销', 'Revoke')}
            </Action>
          </p>
        ))}
      </details>
      <details open={me.notices.some((n) => !n.seen)}>
        <summary className="cursor-pointer font-semibold">
          {t('通知', 'Notifications')} · {me.notices.filter((n) => !n.seen).length}
        </summary>
        {me.notices.map((n) => (
          <a
            className="block py-2 border-b text-sm"
            key={n.id}
            href={path(t, { request: n.request_id })}
          >
            {!n.seen && '● '}
            {statusText(n.action, t)} · {n.title} · {new Date(n.created).toLocaleString()}
          </a>
        ))}
        <Action
          onClick={() =>
            a.run(async () => {
              await api('notifications', {});
              location.reload();
            })
          }
        >
          {t('全部已读', 'Mark all read')}
        </Action>
      </details>
      {a.feedback}
    </section>
  );
}
function Feed({
  t,
  params,
  skills,
  me,
}: {
  t: Translate;
  params: Params;
  skills: Skill[];
  me: Viewer | null;
}) {
  const { tab, kind = '', slug = '', tool = '' } = params;
  const mine = tab === 'mine';
  const jobs = tab === 'requests' || (mine && params.show !== 'works');
  const offset = Number(params.offset) || 0;
  const filters = new URLSearchParams({ slug, kind, tool, offset: String(offset) });
  if (mine) filters.set('mine', '1');
  const { data, error } = useData<(Work | Job)[]>(`${jobs ? 'requests' : 'works'}?${filters}`);
  const labels = useData<string[]>('tools');
  return (
    <>
      {mine && me && (
        <>
          <Inbox me={me} t={t} />
          <div className="flex gap-3">
            <a className={jobs ? primary : button} href={path(t, { tab: 'mine' })}>
              {t('我的求助与认领', 'My tasks')}
            </a>
            <a className={!jobs ? primary : button} href={path(t, { tab: 'mine', show: 'works' })}>
              {t('我的作品', 'My works')}
            </a>
          </div>
        </>
      )}
      <form className="flex flex-wrap items-end gap-3" method="get">
        <input type="hidden" name="tab" value={tab ?? 'works'} />
        {mine && !jobs && <input type="hidden" name="show" value="works" />}
        <label className="min-w-0 flex-auto max-w-full sm:max-w-lg">
          Skill
          <select className={field} name="slug" defaultValue={slug}>
            <option value="">{t('全部 Skill', 'All skills')}</option>
            {skills.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.title}
                {s.isDeprecated ? t('（不再推荐）', ' (deprecated)') : ''}
              </option>
            ))}
          </select>
        </label>
        {jobs ? (
          <label>
            {t('求助类型', 'Request type')}
            <select name="kind" className={field} defaultValue={kind}>
              <option value="">{t('全部', 'All')}</option>
              <option value="free">{t('无偿', 'Free')}</option>
              <option value="paid">{t('悬赏', 'Bounties')}</option>
            </select>
          </label>
        ) : (
          <label className="min-w-0">
            {t('创作工具', 'Tools')}
            <input
              className={field}
              list="known-tools"
              name="tool"
              defaultValue={tool}
              placeholder="ChatGPT, Aseprite…"
            />
            <datalist id="known-tools">
              {labels.data?.map((name) => (
                <option value={name} key={name} />
              ))}
            </datalist>
          </label>
        )}
        <button className={button} type="submit">
          {t('筛选', 'Filter')}
        </button>
      </form>
      {error ? (
        <p role="alert">{error}</p>
      ) : !data ? (
        <p role="status">…</p>
      ) : (
        <>
          {data.length === 0 ? (
            <div className="ags-cartridge py-12 px-4 text-center space-y-4">
              <GameControllerIcon size={52} weight="duotone" className="mx-auto" />
              <h2 className="text-xl font-bold">
                {jobs
                  ? t('这里还没有求助', 'No requests here yet')
                  : t('这里还没有作品', 'No works here yet')}
              </h2>
              <a className={primary} href={path(t, { tab: jobs ? 'ask' : 'share', slug })}>
                {jobs ? t('发布求助', 'Ask for help') : t('上传作品', 'Share a work')}
              </a>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 items-start">
              {data.map((item) =>
                'tools' in item ? (
                  <WorkCard key={item.id} work={item} t={t} />
                ) : (
                  <RequestCard key={item.id} job={item} t={t} />
                ),
              )}
            </div>
          )}
          <Pages
            t={t}
            offset={offset}
            count={data.length}
            more={(n) => path(t, { ...params, offset: String(n) })}
          />
        </>
      )}
    </>
  );
}
export function Hub({ params, t }: { params: Params; t: Translate }) {
  const { slug = '', request, work, tab = 'works' } = params;
  const skills = useData<{ skills: Skill[] }>(`/api/v1/skills?locale=${t('zh', 'en')}`);
  const viewer = useData<Viewer | null>('me');
  const offset = Number(params.offset) || 0;
  const task = useData<Detail>(
    request ? `requests/${encodeURIComponent(request)}?offset=${offset}` : '',
  );
  const item = useData<Work>(work ? `works/${encodeURIComponent(work)}` : '');
  const error = skills.error || viewer.error || task.error || item.error;
  const me = viewer.data;
  const entries = skills.data?.skills;
  const tabs = [
    ['works', t('作品', 'Gallery'), ImagesIcon],
    ['requests', t('求助', 'Requests'), HandHeartIcon],
    ['mine', t('我的', 'My hub'), UserCircleIcon],
  ] as const;
  const link = (tab: string) => path(t, { tab, slug: tab === 'mine' ? '' : slug });
  const title = entries?.find((s) => s.slug === slug)?.title;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <p className="ags-font-hud text-xs mb-2">AI GAME SKILLS / COMMUNITY</p>
          <h1 className="ags-font-pixel-display text-4xl sm:text-5xl">
            {t('创作互助社区', 'Creator community')}
          </h1>
        </div>
        <div className="flex gap-3">
          <a className={button} href={link('ask')}>
            <HandHeartIcon size={19} />
            {t('发布求助', 'Ask for help')}
          </a>
          <a className={primary} href={link('share')}>
            <PlusIcon weight="bold" />
            {t('上传作品', 'Share a work')}
          </a>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {tabs.map(([key, name, Icon]) => (
          <a
            key={key}
            href={link(key)}
            className={tab === key && !work && !request ? primary : button}
          >
            <Icon size={18} />
            {name}
            {key === 'mine' && me?.notices.some((n) => !n.seen) && ' ●'}
          </a>
        ))}
      </div>
      {title && (
        <a href={`${t('/zh', '')}/skills/${slug}`} className="underline">
          {title} ↗
        </a>
      )}
      {error ? (
        <p role="alert">{error}</p>
      ) : !entries || me === undefined ? (
        <p role="status">…</p>
      ) : request ? (
        task.data && (
          <div className="max-w-3xl mx-auto space-y-4">
            <RequestPage detail={task.data} t={t} me={me} skills={entries} />
            <Pages
              t={t}
              offset={offset}
              count={task.data.works.length}
              more={(n) => path(t, { request, offset: String(n) })}
            />
          </div>
        )
      ) : work ? (
        item.data && (
          <div className="max-w-3xl mx-auto">
            <WorkCard work={item.data} t={t} full />
          </div>
        )
      ) : !me && ['mine', 'share', 'ask'].includes(tab) ? (
        <SignIn t={t} />
      ) : tab === 'ask' && me ? (
        <div className="max-w-2xl mx-auto">
          <RequestForm skills={entries} slug={slug} me={me} t={t} />
        </div>
      ) : tab === 'share' ? (
        <div className="max-w-2xl mx-auto">
          <WorkForm skills={entries} slug={slug} t={t} />
        </div>
      ) : (
        <Feed t={t} params={params} skills={entries} me={me} />
      )}
    </div>
  );
}
export function SkillCommunity({ slug, zh }: { slug: string; zh: boolean }) {
  const t: Translate = (cn, en) => (zh ? cn : en);
  const { data } = useData<Work[]>(`works?slug=${slug}`);
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap gap-3 items-center">
        <h2 className="font-bold mr-auto text-xl">{t('社区作品与求助', 'Community')}</h2>
        {(['works', 'share', 'requests', 'ask'] as const).map((tab, i) => (
          <a className={i === 1 ? primary : button} key={tab} href={path(t, { slug, tab })}>
            {
              [
                t('全部作品', 'All works'),
                t('上传作品', 'Share'),
                t('查看求助', 'Requests'),
                t('发布求助', 'Ask'),
              ][i]
            }
          </a>
        ))}
      </div>
      {!!data?.length && (
        <div className="grid gap-5 sm:grid-cols-3">
          {data.slice(0, 3).map((work) => (
            <WorkCard work={work} key={work.id} t={t} />
          ))}
        </div>
      )}
    </section>
  );
}
