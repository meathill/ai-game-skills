#!/usr/bin/env node
import {
  installSkillToWorkspace,
  loadCliConfig,
  saveCliConfig,
  syncWorkspaceSkills,
  type TargetAgentType,
} from './cli-core.ts';
import { readGrant, uploadFiles } from './upload.ts';

async function runCli(argv: string[]): Promise<void> {
  const [command, ...rest] = argv;
  if (command === 'upload') {
    await uploadFiles(rest, await readGrant());
    return;
  }
  const config = loadCliConfig();

  if (!command || command === 'help' || command === '--help') {
    console.log(
      [
        'AI Game Skills CLI (https://aigameskills.com)',
        '',
        'Commands:',
        '  aigameskills login <ags_live_key>          Save your unified Mana API key locally',
        '  aigameskills upload <id> [--preview file] [--original file ...]   Stage selected files for MCP',
        '  aigameskills list                          List available game dev AI skills',
        '  aigameskills add <slug> [--agent claude]   Install a skill into your project',
        '  aigameskills sync                          Upgrade all installed skills to latest',
      ].join('\n'),
    );
    return;
  }

  if (command === 'login') {
    const key = rest[0];
    if (!key?.startsWith('ags_live_')) {
      console.error('Error: Provide a valid API key starting with "ags_live_"');
      process.exitCode = 1;
      return;
    }
    const savedPath = saveCliConfig({ apiKey: key });
    console.log(`Saved API key to ${savedPath}`);
    return;
  }

  if (command === 'list') {
    const res = await fetch(
      `${config.apiBaseUrl.replace(/\/+$/, '')}/skills?locale=${config.locale}`,
    );
    if (!res.ok) {
      throw new Error(`Catalog request failed with HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      skills: Array<{
        slug: string;
        isDeprecated?: boolean;
        version: string;
        category: string;
        title: string;
      }>;
    };
    for (const s of data.skills) {
      if (s.isDeprecated) console.warn('Deprecated / 不再推荐使用', s.slug);
      console.log(`[${s.category.padEnd(9)}] ${s.slug.padEnd(32)} v${s.version}  ${s.title}`);
    }
    return;
  }

  if (command === 'add') {
    const slug = rest[0];
    if (!slug) {
      console.error(
        'Usage: aigameskills add <skill-slug> [--agent antigravity|claude|cursor|codex]',
      );
      process.exitCode = 1;
      return;
    }
    const agentFlagIndex = rest.indexOf('--agent');
    const explicitAgent =
      agentFlagIndex >= 0 ? (rest[agentFlagIndex + 1] as TargetAgentType | undefined) : undefined;

    const result = await installSkillToWorkspace({
      slug,
      projectRoot: process.cwd(),
      agent: explicitAgent,
      config,
    });
    console.log(`Installed ${slug}@${result.version} (${result.mode} mode) -> ${result.targetDir}`);
    return;
  }

  if (command === 'sync') {
    const summary = await syncWorkspaceSkills({
      projectRoot: process.cwd(),
      config,
    });
    console.log(
      `Sync complete: ${summary.updated.length} updated, ${summary.unchanged.length} already up to date.`,
    );
    return;
  }

  console.error(`Unknown command: "${command}". Run "aigameskills --help".`);
  process.exitCode = 1;
}

void runCli(process.argv.slice(2));
