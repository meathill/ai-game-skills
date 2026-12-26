import { DownloadSimpleIcon, HeartIcon } from '@phosphor-icons/react';
import { useEffect, useState } from 'react';
import { attach, License } from './forms.tsx';
import {
  Action,
  type Asset,
  api,
  BASE,
  button,
  field,
  panel,
  path,
  primary,
  type Translate,
  useAction,
  type Work,
} from './shared.tsx';

function Code({ src }: { src: string }) {
  const [code, set] = useState('');
  useEffect(() => {
    const c = new AbortController();
    fetch(src, { signal: c.signal })
      .then((r) => r.text())
      .then((s) => set(s.slice(0, 6000)))
      .catch(() => set('…'));
    return () => c.abort();
  }, [src]);
  return (
    <pre className="max-h-72 overflow-auto bg-neutral-900 text-emerald-200 p-4 text-sm">{code}</pre>
  );
}
function Preview({ file, base }: { file: Asset; base: string }) {
  const src = `${base}files/${file.id}`;
  if (file.mime.startsWith('image'))
    return (
      <img
        className="w-full object-contain max-h-96 bg-slate-100"
        src={src}
        alt={file.name}
        loading="lazy"
      />
    );
  if (file.mime.startsWith('audio'))
    return (
      <audio controls className="w-full" src={src} preload="none">
        <track kind="captions" />
      </audio>
    );
  if (file.mime.startsWith('video'))
    return (
      <video controls className="w-full max-h-96" src={src} preload="metadata">
        <track kind="captions" />
      </video>
    );
  return <Code src={src} />;
}
export function WorkCard({
  work: w,
  t,
  admin = false,
  full = false,
}: {
  work: Work;
  t: Translate;
  admin?: boolean;
  full?: boolean;
}) {
  const base = admin ? '/admin/api/community/' : BASE;
  const a = useAction();
  const previews = w.files.filter((f) => f.role === 'preview');
  const originals = w.files.filter((f) => f.role === 'original');
  const [liked, set] = useState(w.liked);
  const [total, count] = useState(w.likes);
  function toggle(kind: 'gallery' | 'downloads', enable: boolean, license?: string) {
    void a.run(async () => {
      await api(`works/${w.id}/permissions`, { kind, enable, license });
      location.reload();
    });
  }
  return (
    <article className={panel}>
      <div className="flex gap-2 justify-between text-xs items-center">
        <span className="ags-font-mono">
          {w.slug} · v{w.version}
        </span>
        {w.round && (
          <strong>{w.round === 1 ? t('首次交付', 'Delivery') : t('补交', 'Revision')}</strong>
        )}
      </div>
      {(full ? previews : previews.slice(0, 1)).map((file) => (
        <Preview key={file.id} file={file} base={base} />
      ))}
      <div>
        <h3 className="text-xl font-extrabold">
          {admin ? (
            w.title
          ) : (
            <a href={path(t, { work: w.id })} className="hover:underline">
              {w.title}
            </a>
          )}
        </h3>
        <p className="text-sm">
          {w.author} · {w.submitted && new Date(w.submitted).toLocaleString()}
        </p>
      </div>
      <div className="flex flex-wrap gap-1">
        {w.tools.map((name) => (
          <a
            key={name}
            className="text-xs border px-2 py-1 bg-cyan-100"
            href={path(t, { tool: name })}
          >
            {name}
          </a>
        ))}
        {w.model && <span>{w.model}</span>}
      </div>
      {full && (
        <>
          <p className="whitespace-pre-wrap">{w.description}</p>
          {w.link && (
            <a href={w.link} target="_blank" rel="noreferrer" className="block underline">
              {w.link} ↗
            </a>
          )}
          {w.license && (
            <p className="bg-amber-50 p-3">
              {t('使用许可', 'License')} · {w.license}
            </p>
          )}
          {originals.map((file) => (
            <a
              key={file.id}
              href={`${base}files/${file.id}`}
              download={file.name}
              className="flex gap-2 items-center underline"
            >
              <DownloadSimpleIcon />
              {file.name} ({Math.ceil(file.bytes / 1024)} KB)
            </a>
          ))}
          {!admin && w.requestId && (
            <a className="underline block" href={path(t, { request: w.requestId })}>
              {t('查看原求助', 'See request')} ↗
            </a>
          )}
          {!admin && w.canShare && (
            <details className="border-t pt-3 space-y-3">
              <summary className="font-bold cursor-pointer">
                {t('管理展示与下载', 'Manage visibility')} ·{' '}
                {w.gallery === 3
                  ? t('公开', 'Public')
                  : w.gallery
                    ? t('等待另一方同意', 'Consent pending')
                    : t('未展示', 'Not listed')}
              </summary>
              {w.round && (
                <p>
                  {t(
                    '双方同意后公开，任何一方均可撤回。',
                    'Both parties must agree. Either can withdraw.',
                  )}
                </p>
              )}
              {!previews.length && w.side === 1 && (
                <label>
                  {t('补充预览', 'Add a preview')}
                  <input
                    type="file"
                    className={field}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file)
                        void a.run(async () => {
                          await attach(w.id, 'preview', file);
                          location.reload();
                        });
                    }}
                  />
                </label>
              )}
              {!!previews.length && (
                <Action onClick={() => toggle('gallery', !(w.gallery & w.side))}>
                  {w.gallery & w.side
                    ? t('撤下展示并关闭下载', 'Unlist and disable downloads')
                    : t('同意展示预览', 'List preview')}
                </Action>
              )}
              {!!originals.length &&
                (!w.round || w.gallery === 3) &&
                (w.downloads & w.side ? (
                  <Action onClick={() => toggle('downloads', false)}>
                    {w.downloads === 3
                      ? t('关闭下载', 'Disable downloads')
                      : t('撤回下载授权', 'Withdraw consent')}
                  </Action>
                ) : (
                  <form
                    className="space-y-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      toggle(
                        'downloads',
                        true,
                        String(new FormData(e.currentTarget).get('license')),
                      );
                    }}
                  >
                    <License t={t} initial={w.license} />
                    <button className={primary} type="submit">
                      {t('同意开放原件下载', 'Allow downloads')}
                    </button>
                  </form>
                ))}
            </details>
          )}
        </>
      )}
      <div className="flex justify-between gap-2">
        {!admin && w.publicView && (
          <button
            type="button"
            aria-label={t('点赞', 'Like')}
            aria-pressed={liked}
            disabled={a.busy}
            className="cursor-pointer flex gap-2 items-center"
            onClick={() =>
              a.run(async () => {
                const updated = await api<Work>(`works/${w.id}/like`, { enable: !liked });
                set(updated.liked);
                count(updated.likes);
              })
            }
          >
            <HeartIcon size={20} weight={liked ? 'fill' : 'regular'} />
            {total}
          </button>
        )}
        {!full && (
          <a className={button} href={path(t, { work: w.id })}>
            {t('查看作品', 'View work')} ↗
          </a>
        )}
      </div>
      {a.feedback}
    </article>
  );
}
