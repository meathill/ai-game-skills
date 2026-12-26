import { type FormEvent, useState } from 'react';
import {
  api,
  BASE,
  field,
  type Job,
  panel,
  path,
  primary,
  type Skill,
  SkillSelect,
  type Translate,
  useAction,
  Verify,
  type Viewer,
  type Work,
} from './shared.tsx';
export const licenses = [
  'CC0-1.0',
  'CC-BY-4.0',
  'CC-BY-NC-4.0',
  'MIT',
  'Apache-2.0',
  'GPL-3.0-only',
];
export function License({ t, initial = '' }: { t: Translate; initial?: string }) {
  return (
    <label className="block">
      {t('使用许可 · 选择或填写自定义条款', 'License · choose or write custom terms')}
      <input
        name="license"
        className={field}
        required
        maxLength={2000}
        list="license-options"
        defaultValue={initial}
      />
      <datalist id="license-options">
        {licenses.map((l) => (
          <option key={l} value={l} />
        ))}
      </datalist>
    </label>
  );
}
export async function attach(id: string, role: string, file: File) {
  const res = await fetch(
    `${BASE}submissions/${id}/files?${new URLSearchParams({ role, name: file.name })}`,
    { method: 'POST', body: file },
  );
  if (!res.ok) throw Error(((await res.json()) as { error: string }).error);
  return ((await res.json()) as { revision: number }).revision;
}
interface Props {
  t: Translate;
  skills: Skill[];
  slug: string;
  me: Viewer;
}
export function RequestForm({ t, skills, slug, me }: Props) {
  const draftKey = `help:${me.id}:${slug}`;
  const [saved] = useState(
    () => JSON.parse(sessionStorage.getItem(draftKey) ?? '{}') as Record<string, string>,
  );
  const [amount, setAmount] = useState(Number(saved.amount) || 0);
  const a = useAction();
  const [id] = useState(() => crypto.randomUUID());
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void a.run(async () => {
      const req = await api<Job>('requests', { ...Object.fromEntries(form), amount, id });
      sessionStorage.removeItem(draftKey);
      location.assign(path(t, { request: req.id }));
    });
  }
  return (
    <form
      className={panel}
      onSubmit={submit}
      onChange={(e) => {
        const values = Object.fromEntries(new FormData(e.currentTarget));
        sessionStorage.setItem(draftKey, JSON.stringify(values));
      }}
    >
      <h2 className="text-xl font-bold">{t('发布求助', 'Post a request')}</h2>
      <SkillSelect {...{ skills, t, value: saved.slug ?? slug }} />
      <label className="block">
        {t('需求标题', 'Title')}
        <input name="title" defaultValue={saved.title} className={field} maxLength={160} required />
      </label>
      <label className="block">
        {t('说明目标、交付文件和验收标准', 'Goal, deliverables and acceptance criteria')}
        <textarea
          defaultValue={saved.description}
          rows={5}
          className={field}
          maxLength={5000}
          name="description"
          required
        />
      </label>
      <label className="block">
        {t('悬赏金额 · 填 0 免费求助', 'Mana bounty · enter 0 for free help')}
        <input
          type="number"
          name="amount"
          value={amount}
          min={0}
          max={me.available}
          required
          className={field}
          onChange={(e) => setAmount(Number(e.target.value))}
        />
      </label>
      <p>
        {t('可用于悬赏的永久余额', 'Eligible permanent balance')} · {me.available} Mana
      </p>
      {amount > 0 && (
        <>
          <label className="block">
            {t('交付类型', 'Deliverable')}
            <select name="delivery" className={field} required defaultValue={saved.delivery ?? ''}>
              <option value="">{t('请选择', 'Choose a type')}</option>
              <option value="assets">
                {t('素材或混合项目 · 必须上传原件', 'Assets or mixed · files required')}
              </option>
              <option value="code">{t('纯代码 · 可仅交外链', 'Code only · links allowed')}</option>
            </select>
          </label>
          <Verify me={me} t={t} />
          <p>
            {t(
              '发布后立即冻结。待认领时可取消，认领后 24 小时内交付。',
              'Funds are held immediately. Cancel before a claim. Delivery is due 24 hours after claiming.',
            )}
          </p>
        </>
      )}
      {a.feedback}
      <button type="submit" disabled={a.busy || (amount > 0 && !me.verified)} className={primary}>
        {amount
          ? t(`冻结 ${amount} Mana 并发布`, `Hold ${amount} Mana and post`)
          : t('发布无偿求助', 'Post free request')}
      </button>
    </form>
  );
}

export function WorkForm({
  t,
  skills,
  slug,
  job,
}: {
  t: Translate;
  skills: Skill[];
  slug: string;
  job?: Job;
}) {
  const [gallery, setGallery] = useState(true);
  const [downloads, setDownloads] = useState(false);
  const [tools, setTools] = useState<string[]>([]);
  const [tool, edit] = useState('');
  const a = useAction();
  const paid = !!job?.amount;
  const options = ['ChatGPT', 'Claude', 'Codex', 'Gemini', 'Aseprite', 'Blender', 'Godot', 'Unity'];
  function add(value: string) {
    if (value.trim() && !tools.includes(value.trim())) setTools([...tools, value.trim()]);
    edit('');
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void a.run(async () => {
      const selected = tool.trim() ? [...tools, tool.trim()] : tools;
      if (!selected.length) throw Error(t('至少添加一个创作工具', 'Add at least one tool'));
      const draft = await api<Work>('submissions', {
        slug: job?.slug ?? form.get('slug'),
        requestId: job?.id,
        title: form.get('title'),
        tools: selected,
        model: form.get('model'),
        description: form.get('description'),
        link: form.get('link'),
        gallery,
        downloads,
        license: form.get('license') ?? '',
      });
      let revision = draft.revision;
      for (const role of ['preview', 'original']) {
        for (const file of form.getAll(role))
          if (file instanceof File && file.size) revision = await attach(draft.id, role, file);
      }
      await api(`submissions/${draft.id}/confirm`, { revision });
      location.assign(path(t, job ? { request: job.id } : { work: draft.id }));
    });
  }
  return (
    <form className={panel} onSubmit={submit}>
      <h2 className="text-xl font-bold">
        {paid ? t('私密交付', 'Private delivery') : t('发布作品', 'Share a work')}
      </h2>
      {job ? (
        <p>
          {job.slug} · {job.title}
        </p>
      ) : (
        <SkillSelect {...{ skills, t, value: slug }} />
      )}
      <label className="block">
        {t('作品名', 'Title')}
        <input className={field} name="title" maxLength={160} required />
      </label>
      <fieldset className="space-y-2">
        <legend>{t('实际创作工具 · 至少一种', 'Creative tools · select at least one')}</legend>
        <div className="flex flex-wrap gap-1.5">
          {[...new Set([...options, ...tools])].map((name) => (
            <button
              type="button"
              aria-pressed={tools.includes(name)}
              key={name}
              className="border px-2 py-1 text-sm cursor-pointer aria-pressed:bg-amber-300"
              onClick={() =>
                tools.includes(name) ? setTools(tools.filter((t) => t !== name)) : add(name)
              }
            >
              {tools.includes(name) ? '✓ ' : ''}
              {name}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            className={field}
            value={tool}
            maxLength={64}
            placeholder={t('其他工具', 'Custom tool')}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add(tool);
              }
            }}
          />
          <button type="button" className="border px-4 shrink-0" onClick={() => add(tool)}>
            {t('添加', 'Add')}
          </button>
        </div>
      </fieldset>
      <label className="block">
        {t('模型（选填）', 'Model (optional)')}
        <input name="model" className={field} maxLength={128} />
      </label>
      <label className="block">
        {t('作品说明', 'Description')}
        <textarea name="description" className={field} maxLength={4000} />
      </label>
      {job && !paid && (
        <label className="block">
          <input type="checkbox" checked={gallery} onChange={(e) => setGallery(e.target.checked)} />{' '}
          {t('同时展示在 Skill 作品区', 'Also show in Skill gallery')}
        </label>
      )}
      <label className="block">
        {t('站内预览 · 图片、音视频或代码文件', 'On-site preview · image, video, audio or code')}
        <input type="file" name="preview" required={gallery && !paid} multiple className={field} />
      </label>
      <label className="block">
        {t('原件 · 素材悬赏必须上传', 'Originals · required for asset bounties')}
        <input
          type="file"
          name="original"
          multiple
          required={downloads || job?.delivery === 'assets'}
          className={field}
        />
      </label>
      <p className="text-xs">
        {t(
          '最多 16 个文件，每个不超过 50 MiB。预览请使用单独文件。',
          'Up to 16 files, 50 MiB each. Use separate preview files.',
        )}
      </p>
      <label className="block">
        {t('作品或代码外链', 'Work or code link')}
        <input name="link" type="url" placeholder="https://" className={field} />
      </label>
      {paid ? (
        <p>
          {t(
            '交付仅双方可见。发生争议时管理员可复核。',
            'Private to both parties, with admin access for disputes.',
          )}
        </p>
      ) : (
        <>
          <label className="block">
            <input
              type="checkbox"
              checked={downloads}
              onChange={(e) => setDownloads(e.target.checked)}
            />{' '}
            {t('开放原件下载', 'Allow downloads')}
          </label>
          {downloads && <License t={t} />}
        </>
      )}
      {a.feedback}
      <button type="submit" className={primary} disabled={a.busy}>
        {paid ? t('确认交付', 'Confirm delivery') : t('确认发布', 'Publish')}
      </button>
    </form>
  );
}
