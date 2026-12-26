import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import type { CompiledSkillBundle, SupportedLocale } from '@aigameskills/skills-spec';

export type TargetAgentType = 'antigravity' | 'claude' | 'cursor' | 'codex';

export interface CliUserConfig {
  apiKey?: string;
  apiBaseUrl: string;
  locale: SupportedLocale;
}

export interface LockfileEntry {
  version: string;
  agent: TargetAgentType;
  mode: 'hosted' | 'byok';
  installedAt: string;
}

export interface SkillsLockfile {
  skills: Record<string, LockfileEntry>;
}

const DEFAULT_API_BASE = 'https://aigameskills.com/api/v1';
const LOCKFILE_NAME = '.aigameskills-lock.json';

export function resolveConfigFilePath(customHomeDir = homedir()): string {
  return join(customHomeDir, '.config', 'aigameskills', 'config.json');
}

export function loadCliConfig(customHomeDir = homedir()): CliUserConfig {
  const path = resolveConfigFilePath(customHomeDir);
  if (!existsSync(path)) {
    return {
      apiBaseUrl: process.env.AGS_API_BASE ?? DEFAULT_API_BASE,
      apiKey: process.env.AGS_API_KEY,
      locale: 'en',
    };
  }
  const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<CliUserConfig>;
  return {
    apiBaseUrl: parsed.apiBaseUrl ?? process.env.AGS_API_BASE ?? DEFAULT_API_BASE,
    apiKey: parsed.apiKey ?? process.env.AGS_API_KEY,
    locale: parsed.locale === 'zh' ? 'zh' : 'en',
  };
}

export function saveCliConfig(config: Partial<CliUserConfig>, customHomeDir = homedir()): string {
  const current = loadCliConfig(customHomeDir);
  const merged: CliUserConfig = { ...current, ...config };
  const filePath = resolveConfigFilePath(customHomeDir);
  mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
  writeFileSync(filePath, `${JSON.stringify(merged, null, 2)}\n`, { mode: 0o600 });
  return filePath;
}

export function detectAgentSkillRoot(
  projectRoot: string,
  explicitAgent?: TargetAgentType,
): { agent: TargetAgentType; skillsDir: string } {
  const agent: TargetAgentType =
    explicitAgent ??
    (existsSync(join(projectRoot, '.claude'))
      ? 'claude'
      : existsSync(join(projectRoot, '.cursor'))
        ? 'cursor'
        : existsSync(join(projectRoot, '.codex'))
          ? 'codex'
          : 'antigravity');

  const dirMap: Record<TargetAgentType, string> = {
    antigravity: join(projectRoot, '.agents', 'skills'),
    claude: join(projectRoot, '.claude', 'skills'),
    cursor: join(projectRoot, '.cursor', 'skills'),
    codex: join(projectRoot, '.codex', 'skills'),
  };

  return { agent, skillsDir: dirMap[agent] };
}

export function readProjectLockfile(projectRoot: string): SkillsLockfile {
  const lockPath = resolve(projectRoot, LOCKFILE_NAME);
  if (!existsSync(lockPath)) {
    return { skills: {} };
  }
  return JSON.parse(readFileSync(lockPath, 'utf8')) as SkillsLockfile;
}

export function writeProjectLockfile(projectRoot: string, lockfile: SkillsLockfile): void {
  const lockPath = resolve(projectRoot, LOCKFILE_NAME);
  writeFileSync(lockPath, `${JSON.stringify(lockfile, null, 2)}\n`, 'utf8');
}

export async function installSkillToWorkspace(params: {
  slug: string;
  projectRoot: string;
  agent?: TargetAgentType;
  config: CliUserConfig;
  fetchImpl?: typeof fetch;
}): Promise<{ version: string; targetDir: string; mode: 'hosted' | 'byok' }> {
  const fetchFn = params.fetchImpl ?? fetch;
  const headers: Record<string, string> = {};
  if (params.config.apiKey) {
    headers.Authorization = `Bearer ${params.config.apiKey}`;
  }

  const mode = params.config.apiKey ? 'hosted' : 'byok';
  const bundleUrl = `${params.config.apiBaseUrl.replace(/\/+$/, '')}/skills/${params.slug}/bundle?locale=${params.config.locale}&mode=${mode}`;
  const res = await fetchFn(bundleUrl, { headers });
  if (!res.ok) {
    throw new Error(`Failed to fetch skill "${params.slug}" (HTTP ${res.status})`);
  }

  const bundle = (await res.json()) as CompiledSkillBundle;
  if (bundle.isDeprecated) console.warn('Deprecated / 不再推荐使用', bundle.slug);
  const { agent, skillsDir } = detectAgentSkillRoot(params.projectRoot, params.agent);
  const targetSkillDir = join(skillsDir, bundle.slug);

  for (const file of bundle.files) {
    const safeRelPath = file.path.replace(/^(\.\.(\/|\\|$))+/, '');
    const fullFilePath = join(targetSkillDir, safeRelPath);
    mkdirSync(dirname(fullFilePath), { recursive: true });
    writeFileSync(fullFilePath, file.content, 'utf8');
  }

  const lock = readProjectLockfile(params.projectRoot);
  lock.skills[bundle.slug] = {
    version: bundle.version,
    agent,
    mode: bundle.mode,
    installedAt: new Date().toISOString(),
  };
  writeProjectLockfile(params.projectRoot, lock);

  return {
    version: bundle.version,
    targetDir: targetSkillDir,
    mode: bundle.mode,
  };
}

export async function syncWorkspaceSkills(params: {
  projectRoot: string;
  config: CliUserConfig;
  fetchImpl?: typeof fetch;
}): Promise<{ updated: string[]; unchanged: string[] }> {
  const fetchFn = params.fetchImpl ?? fetch;
  const lock = readProjectLockfile(params.projectRoot);
  const installedSlugs = Object.keys(lock.skills);
  if (installedSlugs.length === 0) {
    return { updated: [], unchanged: [] };
  }

  const catalogRes = await fetchFn(
    `${params.config.apiBaseUrl.replace(/\/+$/, '')}/skills?locale=${params.config.locale}`,
  );
  if (!catalogRes.ok) {
    throw new Error(`Failed to fetch remote skill catalog (HTTP ${catalogRes.status})`);
  }

  const catalog = (await catalogRes.json()) as {
    skills: Array<{ slug: string; isDeprecated?: boolean; version: string }>;
  };
  for (const skill of catalog.skills)
    if (skill.isDeprecated && installedSlugs.includes(skill.slug))
      console.warn('Deprecated / 不再推荐使用', skill.slug);
  const remoteVersions = new Map(catalog.skills.map((s) => [s.slug, s.version]));

  const updated: string[] = [];
  const unchanged: string[] = [];

  for (const slug of installedSlugs) {
    const localEntry = lock.skills[slug];
    const remoteVer = remoteVersions.get(slug);
    if (!localEntry || !remoteVer || remoteVer === localEntry.version) {
      unchanged.push(slug);
      continue;
    }
    await installSkillToWorkspace({
      slug,
      projectRoot: params.projectRoot,
      agent: localEntry.agent,
      config: params.config,
      fetchImpl: fetchFn,
    });
    updated.push(slug);
  }

  return { updated, unchanged };
}
