import {
  AI_MODALITIES,
  type AiModality,
  GAME_ENGINES,
  type GameEngineTag,
  SKILL_CATEGORIES,
  type SkillCategorySlug,
  type SkillDefinition,
} from '@aigameskills/skills-spec';
import { Banner, Button, Input, InputArea, LayerCard, Tabs } from '@cloudflare/kumo';
import { ArrowLeftIcon, FloppyDiskIcon } from '@phosphor-icons/react';
import { createFileRoute, Link, useNavigate, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { SkillScriptsEditorPanel } from '../../../components/admin/SkillScriptsEditorPanel.tsx';
import {
  fetchAdminSkillBySlugFn,
  saveAdminSkillClient,
} from '../../../server/functions/admin-fns.ts';

function createBlankSkill(): SkillDefinition {
  return {
    id: `sk_${Date.now()}`,
    slug: 'new-game-skill',
    category: 'engines',
    status: 'draft',
    version: '1.0.0',
    engines: ['godot4'],
    modalities: ['code'],
    stats: { tokenEfficiency: 8, autonomy: 8, complexity: 6 },
    playgroundCostMana: 5,
    playgroundModelClass: 'llm',
    featuredRank: null,
    installCount: 0,
    authorName: null,
    sourceUrl: null,
    license: null,
    upstreamCommit: null,
    upstreamBranch: null,
    upstreamPrUrl: null,
    upstreamSyncedAt: null,
    translations: {
      en: {
        locale: 'en',
        title: 'New Game Dev Skill',
        summary: 'Concise summary of the game development problem solved.',
        skillMarkdown: '## Overview\n\nWrite deterministic game engineering rules here.',
        playgroundPromptTemplate: 'Generate game code for: {{input}}',
        playgroundInputLabel: 'Feature Specification',
        playgroundDefaultInput: '2D platformer coyote time jump',
        seoTitle: 'New Game Dev Skill - AI Game Skills',
        seoDescription: 'Specialized AI game development skill.',
      },
      zh: {
        locale: 'zh',
        title: '新建游戏开发技能',
        summary: '简明描述本技能解决的核心游戏工程问题。',
        skillMarkdown: '## 技能目标\n\n在此编写具体的游戏研发约束与规范。',
        playgroundPromptTemplate: '请为以下需求生成游戏代码：{{input}}',
        playgroundInputLabel: '玩法需求描述',
        playgroundDefaultInput: '2D 平台跳跃土狼时间与输入缓冲',
        seoTitle: '新建游戏开发技能 - AI Game Skills',
        seoDescription: '专为游戏开发者打造的 AI 技能卡带。',
      },
    },
    files: [],
  };
}

export const Route = createFileRoute('/admin/skills/$slug')({
  loader: async ({ params }) => fetchAdminSkillBySlugFn({ data: { slug: params.slug } }),
  component: AdminSkillEditorPage,
});

function AdminSkillEditorPage() {
  const { skill: loadedSkill } = Route.useLoaderData();
  const [draft, setDraft] = useState<SkillDefinition>(() => loadedSkill ?? createBlankSkill());
  const [activeTab, setActiveTab] = useState<'en' | 'zh' | 'files'>('en');
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const router = useRouter();
  const navigate = useNavigate();

  function toggleEngine(engine: GameEngineTag) {
    const exists = draft.engines.includes(engine);
    const next = exists ? draft.engines.filter((e) => e !== engine) : [...draft.engines, engine];
    if (next.length > 0) {
      setDraft({ ...draft, engines: next });
    }
  }

  function toggleModality(modality: AiModality) {
    const exists = draft.modalities.includes(modality);
    const next = exists
      ? draft.modalities.filter((m) => m !== modality)
      : [...draft.modalities, modality];
    if (next.length > 0) {
      setDraft({ ...draft, modalities: next });
    }
  }

  async function handleSaveSkill(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    try {
      const res = await saveAdminSkillClient({ data: { skill: draft } });
      await router.invalidate();
      setFeedback({ kind: 'ok', text: `Saved "${res.slug}" successfully.` });
      void navigate({ to: '/admin/skills/$slug', params: { slug: res.slug } });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to save skill',
      });
    } finally {
      setIsSaving(false);
    }
  }

  const activeLocale = activeTab === 'zh' ? 'zh' : 'en';
  const currentTr = draft.translations[activeLocale];

  function updateLocalizedField(field: keyof typeof currentTr, value: string) {
    setDraft({
      ...draft,
      translations: {
        ...draft.translations,
        [activeLocale]: {
          ...currentTr,
          [field]: value,
        },
      },
    });
  }

  return (
    <form onSubmit={handleSaveSkill} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/admin/skills"
            className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:underline"
          >
            <ArrowLeftIcon size={14} />
            Back to Skills List
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">
            {loadedSkill ? `Edit Skill: ${loadedSkill.slug}` : 'Create New Game Skill'}
          </h1>
        </div>

        <Button
          type="submit"
          variant="primary"
          loading={isSaving}
          icon={<FloppyDiskIcon size={16} />}
        >
          Save &amp; Publish Changes
        </Button>
      </div>

      {feedback && (
        <Banner
          variant={feedback.kind === 'ok' ? 'default' : 'error'}
          title={feedback.kind === 'ok' ? 'Saved' : 'Save Error'}
          description={feedback.text}
        />
      )}

      {/* Core Metadata Card */}
      <LayerCard className="p-6 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Slug (kebab-case)"
            disabled={loadedSkill?.status === 'published'}
            value={draft.slug}
            onChange={(e) => setDraft({ ...draft, slug: e.target.value.trim() })}
          />
          <Input
            label="Version (SemVer)"
            value={draft.version}
            onChange={(e) => setDraft({ ...draft, version: e.target.value.trim() })}
          />
          <Input
            label="Playground Mana Cost"
            type="number"
            min={1}
            value={String(draft.playgroundCostMana)}
            onChange={(e) =>
              setDraft({ ...draft, playgroundCostMana: Number.parseInt(e.target.value, 10) || 5 })
            }
          />
          <div>
            <label htmlFor="skill-status-select" className="block text-sm font-medium mb-1.5">
              Publication Status
            </label>
            <select
              id="skill-status-select"
              disabled={loadedSkill?.status === 'published'}
              value={draft.status}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  status: e.target.value as SkillDefinition['status'],
                })
              }
              className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              <option value="published">published</option>
              <option value="draft">draft</option>
              <option value="archived">archived</option>
            </select>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.isDeprecated ?? false}
                onChange={(e) => setDraft({ ...draft, isDeprecated: e.target.checked })}
              />{' '}
              Deprecated · 不再推荐使用
            </label>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Author (Optional)"
            placeholder="e.g. Cayden (@Cayden970207)"
            value={draft.authorName ?? ''}
            onChange={(e) => setDraft({ ...draft, authorName: e.target.value || null })}
          />
          <Input
            label="Upstream Source URL (Optional)"
            placeholder="https://github.com/owner/repo"
            value={draft.sourceUrl ?? ''}
            onChange={(e) => setDraft({ ...draft, sourceUrl: e.target.value || null })}
          />
          <Input
            label="License (Optional)"
            placeholder="e.g. MIT"
            value={draft.license ?? ''}
            onChange={(e) => setDraft({ ...draft, license: e.target.value || null })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Upstream Commit (Optional)"
            placeholder="40-char git SHA"
            value={draft.upstreamCommit ?? ''}
            onChange={(e) => setDraft({ ...draft, upstreamCommit: e.target.value.trim() || null })}
          />
          <Input
            label="Upstream Branch (Optional)"
            placeholder="e.g. main"
            value={draft.upstreamBranch ?? ''}
            onChange={(e) => setDraft({ ...draft, upstreamBranch: e.target.value.trim() || null })}
          />
          <Input
            label="Upstream PR URL (Optional)"
            placeholder="https://github.com/owner/repo/pull/1"
            value={draft.upstreamPrUrl ?? ''}
            onChange={(e) => setDraft({ ...draft, upstreamPrUrl: e.target.value.trim() || null })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="skill-category-select" className="block text-sm font-medium mb-1.5">
              Skill Category Class
            </label>
            <select
              id="skill-category-select"
              value={draft.category}
              onChange={(e) =>
                setDraft({ ...draft, category: e.target.value as SkillCategorySlug })
              }
              className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              {SKILL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="skill-modelclass-select" className="block text-sm font-medium mb-1.5">
              Playground Execution Pipeline
            </label>
            <select
              id="skill-modelclass-select"
              value={draft.playgroundModelClass}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  playgroundModelClass: e.target.value as SkillDefinition['playgroundModelClass'],
                })
              }
              className="w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              <option value="llm">llm (Code / Design / Math)</option>
              <option value="image">image (Pixel Sprite / Tileset)</option>
              <option value="audio">audio (SFX / BGM)</option>
              <option value="video">video (Preview Clip)</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-neutral-600">Supported Game Engines</p>
          <div className="flex flex-wrap gap-2">
            {GAME_ENGINES.map((eng) => (
              <Button
                key={eng}
                type="button"
                size="xs"
                variant={draft.engines.includes(eng) ? 'primary' : 'outline'}
                onClick={() => toggleEngine(eng)}
              >
                {eng}
              </Button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-neutral-600">AI Modalities</p>
          <div className="flex flex-wrap gap-2">
            {AI_MODALITIES.map((mod) => (
              <Button
                key={mod}
                type="button"
                size="xs"
                variant={draft.modalities.includes(mod) ? 'primary' : 'outline'}
                onClick={() => toggleModality(mod)}
              >
                {mod}
              </Button>
            ))}
          </div>
        </div>
      </LayerCard>

      {/* Bilingual Content & Bundled Scripts Tabs */}
      <LayerCard className="p-6 space-y-5">
        <Tabs
          variant="segmented"
          value={activeTab}
          onValueChange={(val) => setActiveTab(val as 'en' | 'zh' | 'files')}
          tabs={[
            { value: 'en', label: 'English (Default)' },
            { value: 'zh', label: '简体中文' },
            { value: 'files', label: `Bundled Scripts (${draft.files.length})` },
          ]}
        />

        {activeTab === 'files' ? (
          <SkillScriptsEditorPanel
            files={draft.files}
            onChange={(nextFiles) => setDraft({ ...draft, files: nextFiles })}
          />
        ) : (
          <div className="space-y-4">
            <Input
              label={`Title (${activeLocale.toUpperCase()})`}
              value={currentTr.title}
              onChange={(e) => updateLocalizedField('title', e.target.value)}
            />
            <Input
              label={`Short Summary (${activeLocale.toUpperCase()})`}
              value={currentTr.summary}
              onChange={(e) => updateLocalizedField('summary', e.target.value)}
            />
            <InputArea
              label={`SKILL.md Markdown Body (${activeLocale.toUpperCase()})`}
              autoResize
              minRows={10}
              value={currentTr.skillMarkdown}
              onValueChange={(val) => updateLocalizedField('skillMarkdown', val)}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Playground Input Label"
                value={currentTr.playgroundInputLabel}
                onChange={(e) => updateLocalizedField('playgroundInputLabel', e.target.value)}
              />
              <Input
                label="Playground Default Sample Input"
                value={currentTr.playgroundDefaultInput}
                onChange={(e) => updateLocalizedField('playgroundDefaultInput', e.target.value)}
              />
            </div>
            <InputArea
              label="Playground Prompt Template (use {{input}} placeholder)"
              autoResize
              minRows={3}
              value={currentTr.playgroundPromptTemplate}
              onValueChange={(val) => updateLocalizedField('playgroundPromptTemplate', val)}
            />
          </div>
        )}
      </LayerCard>
    </form>
  );
}
