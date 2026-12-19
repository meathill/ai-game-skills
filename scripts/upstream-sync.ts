import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

type AssetKind = 'script' | 'reference' | 'template';

interface FileMapping {
  path?: string;
  dir?: string;
  ext?: string;
  excludeExt?: string[];
  recursive?: boolean;
  kind: AssetKind;
}

interface UpstreamManifest {
  slug: string;
  repo: string;
  branch: string;
  commit: string;
  prUrl: string | null;
  syncedAt: number;
  assetFile: string;
  exportName: string;
  metaExportName?: string;
  fileMappings: FileMapping[];
}

interface CliFlags {
  slug?: string;
  ref?: string;
  target?: string;
  base?: string;
  json: boolean;
}

const ROOT_DIR = resolve(import.meta.dirname, '..');
const UPSTREAM_DIR = join(ROOT_DIR, 'upstream');
const CACHE_DIR = join(ROOT_DIR, '.upstream-cache');

function runCmd(cmd: string, args: string[], cwd = ROOT_DIR): string {
  return execFileSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

function tryRunCmd(
  cmd: string,
  args: string[],
  cwd = ROOT_DIR,
): { ok: boolean; stdout: string; stderr: string } {
  try {
    const stdout = runCmd(cmd, args, cwd);
    return { ok: true, stdout, stderr: '' };
  } catch (err) {
    const execErr = err as { stdout?: Buffer | string; stderr?: Buffer | string; message?: string };
    return {
      ok: false,
      stdout: String(execErr.stdout ?? '').trim(),
      stderr: String(execErr.stderr ?? execErr.message ?? '').trim(),
    };
  }
}

function parseFlags(argv: string[]): CliFlags {
  const flags: CliFlags = { json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') continue;
    if (arg === '--slug' && argv[i + 1]) {
      flags.slug = argv[++i];
    } else if (arg === '--ref' && argv[i + 1]) {
      flags.ref = argv[++i];
    } else if (arg === '--target' && argv[i + 1]) {
      flags.target = argv[++i];
    } else if (arg === '--base' && argv[i + 1]) {
      flags.base = argv[++i];
    } else if (arg === '--json') {
      flags.json = true;
    }
  }
  return flags;
}

function loadManifest(slug: string): UpstreamManifest {
  const filePath = join(UPSTREAM_DIR, slug, 'upstream.json');
  if (!existsSync(filePath)) {
    throw new Error(`Upstream manifest not found: ${filePath}`);
  }
  return JSON.parse(readFileSync(filePath, 'utf8')) as UpstreamManifest;
}

function saveManifest(manifest: UpstreamManifest): void {
  const filePath = join(UPSTREAM_DIR, manifest.slug, 'upstream.json');
  writeFileSync(filePath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

function listTrackedSlugs(slugFilter?: string): string[] {
  if (slugFilter) {
    return [slugFilter];
  }
  if (!existsSync(UPSTREAM_DIR)) {
    return [];
  }
  return readdirSync(UPSTREAM_DIR)
    .filter((entry) => existsSync(join(UPSTREAM_DIR, entry, 'upstream.json')))
    .sort();
}

function listPatchFiles(slug: string): string[] {
  const patchesDir = join(UPSTREAM_DIR, slug, 'patches');
  if (!existsSync(patchesDir)) {
    return [];
  }
  return readdirSync(patchesDir)
    .filter((name) => name.endsWith('.patch'))
    .sort()
    .map((name) => join(patchesDir, name));
}

function ensureCloned(manifest: UpstreamManifest): string {
  mkdirSync(CACHE_DIR, { recursive: true });
  const repoDir = join(CACHE_DIR, manifest.slug);
  const remoteUrl = `https://github.com/${manifest.repo}.git`;
  if (!existsSync(join(repoDir, '.git'))) {
    runCmd('git', ['clone', remoteUrl, repoDir]);
  } else {
    runCmd('git', ['fetch', 'origin', '--prune'], repoDir);
  }
  return repoDir;
}

function handleCheck(flags: CliFlags): void {
  const slugs = listTrackedSlugs(flags.slug);
  const reports = slugs.map((slug) => {
    const manifest = loadManifest(slug);
    const remoteUrl = `https://github.com/${manifest.repo}.git`;
    const lsOut = runCmd('git', ['ls-remote', remoteUrl, `refs/heads/${manifest.branch}`]);
    const latestCommit = lsOut.split(/\s+/)[0] ?? '';
    const isUpToDate = latestCommit === manifest.commit;

    let prState: string | null = null;
    if (manifest.prUrl) {
      const prRes = tryRunCmd('gh', ['pr', 'view', manifest.prUrl, '--json', 'state']);
      if (prRes.ok) {
        const parsed = JSON.parse(prRes.stdout) as { state?: string };
        prState = parsed.state ?? null;
      } else {
        prState = 'UNKNOWN';
      }
    }

    const patchCount = listPatchFiles(slug).length;
    return {
      slug,
      repo: manifest.repo,
      branch: manifest.branch,
      syncedCommit: manifest.commit,
      latestCommit,
      isUpToDate,
      patchCount,
      prUrl: manifest.prUrl,
      prState,
    };
  });

  if (flags.json) {
    process.stdout.write(`${JSON.stringify(reports, null, 2)}\n`);
    return;
  }

  for (const r of reports) {
    const statusLabel = r.isUpToDate ? 'UP-TO-DATE' : 'UPDATE-AVAILABLE';
    const prInfo = r.prUrl ? ` | PR: ${r.prState ?? 'UNKNOWN'} (${r.prUrl})` : '';
    process.stdout.write(
      `[${statusLabel}] ${r.slug} (${r.repo}@${r.branch}) synced=${r.syncedCommit.slice(0, 7)} latest=${r.latestCommit.slice(0, 7)} patches=${r.patchCount}${prInfo}\n`,
    );
  }
}

function handleClone(flags: CliFlags): void {
  if (!flags.slug) {
    throw new Error('Missing required flag: --slug <slug>');
  }
  const manifest = loadManifest(flags.slug);
  const repoDir = ensureCloned(manifest);
  const ref = flags.ref ?? manifest.commit;
  runCmd('git', ['checkout', '-B', `ags-sync/${manifest.slug}`, ref], repoDir);
  const head = runCmd('git', ['rev-parse', 'HEAD'], repoDir);
  process.stdout.write(`Checked out ${manifest.slug} at ${head} in ${repoDir}\n`);
}

function handleExportPatches(flags: CliFlags): void {
  if (!flags.slug) {
    throw new Error('Missing required flag: --slug <slug>');
  }
  const manifest = loadManifest(flags.slug);
  const repoDir = join(CACHE_DIR, manifest.slug);
  if (!existsSync(join(repoDir, '.git'))) {
    throw new Error(`Upstream cache not found at ${repoDir}. Run upstream:clone first.`);
  }
  const baseRef = flags.base ?? manifest.commit;
  const patchesDir = join(UPSTREAM_DIR, manifest.slug, 'patches');
  mkdirSync(patchesDir, { recursive: true });
  for (const oldFile of readdirSync(patchesDir)) {
    if (oldFile.endsWith('.patch')) {
      rmSync(join(patchesDir, oldFile));
    }
  }
  const out = runCmd(
    'git',
    ['format-patch', '--no-signature', '-o', patchesDir, `${baseRef}..HEAD`],
    repoDir,
  );
  const created = out ? out.split('\n').filter(Boolean) : [];
  process.stdout.write(`Exported ${created.length} patch(es) to ${patchesDir}\n`);
  for (const file of created) {
    process.stdout.write(`  - ${file}\n`);
  }
}

function handleRebase(flags: CliFlags): void {
  if (!flags.slug) {
    throw new Error('Missing required flag: --slug <slug>');
  }
  const manifest = loadManifest(flags.slug);
  const repoDir = ensureCloned(manifest);
  const targetRef = flags.target ?? `origin/${manifest.branch}`;
  const targetCommit = runCmd('git', ['rev-parse', targetRef], repoDir);

  tryRunCmd('git', ['am', '--abort'], repoDir);
  runCmd('git', ['checkout', '-B', `ags-sync/${manifest.slug}`, targetCommit], repoDir);

  const patches = listPatchFiles(manifest.slug);
  let appliedCount = 0;
  let skippedCount = 0;

  for (const patchPath of patches) {
    const headBefore = runCmd('git', ['rev-parse', 'HEAD'], repoDir);
    const res = tryRunCmd('git', ['am', '--3way', '--empty=drop', patchPath], repoDir);
    if (!res.ok) {
      const conflicts = tryRunCmd(
        'git',
        ['diff', '--name-only', '--diff-filter=U'],
        repoDir,
      ).stdout;
      process.stderr.write(`[CONFLICT] Patch failed to apply cleanly: ${patchPath}\n`);
      if (conflicts) {
        process.stderr.write(`Conflicting files:\n${conflicts}\n`);
      }
      process.stderr.write(
        `${[
          'Next steps:',
          `  1. Resolve conflicts in ${repoDir}`,
          '  2. Run: git add <resolved-files> && git am --continue',
          `  3. Run: pnpm run upstream:export-patches -- --slug ${manifest.slug} --base ${targetCommit}`,
          `  4. Run: pnpm run upstream:rebuild-assets -- --slug ${manifest.slug}`,
        ].join('\n')}\n`,
      );
      process.exit(1);
    }
    const headAfter = runCmd('git', ['rev-parse', 'HEAD'], repoDir);
    if (headAfter === headBefore) {
      skippedCount += 1;
      process.stdout.write(`  [SKIPPED - already merged upstream] ${patchPath}\n`);
    } else {
      appliedCount += 1;
      process.stdout.write(`  [APPLIED] ${patchPath}\n`);
    }
  }

  process.stdout.write(
    `Rebase complete for ${manifest.slug} on ${targetCommit.slice(0, 7)}: applied=${appliedCount}, skipped=${skippedCount}\n`,
  );
}

function collectMappedFiles(
  repoDir: string,
  mappings: FileMapping[],
): { path: string; kind: AssetKind; content: string }[] {
  const byPath = new Map<string, { path: string; kind: AssetKind; content: string }>();

  for (const mapping of mappings) {
    if (mapping.path) {
      const fullPath = join(repoDir, mapping.path);
      if (existsSync(fullPath) && statSync(fullPath).isFile()) {
        byPath.set(mapping.path, {
          path: mapping.path,
          kind: mapping.kind,
          content: readFileSync(fullPath, 'utf8'),
        });
      }
      continue;
    }

    if (mapping.dir) {
      const walkDir = (relDir: string) => {
        const dirPath = join(repoDir, relDir);
        if (!existsSync(dirPath)) return;
        for (const name of readdirSync(dirPath).sort()) {
          const fullPath = join(dirPath, name);
          const stat = statSync(fullPath);
          const relPath = `${relDir}/${name}`;
          if (stat.isDirectory()) {
            if (mapping.recursive) {
              walkDir(relPath);
            }
            continue;
          }
          if (!stat.isFile()) continue;
          if (mapping.ext && !name.endsWith(mapping.ext)) continue;
          if (mapping.excludeExt?.some((excluded) => name.endsWith(excluded))) continue;
          byPath.set(relPath, {
            path: relPath,
            kind: mapping.kind,
            content: readFileSync(fullPath, 'utf8'),
          });
        }
      };
      walkDir(mapping.dir);
    }
  }

  return [...byPath.values()].sort((a, b) => a.path.localeCompare(b.path));
}

function handleRebuildAssets(flags: CliFlags): void {
  if (!flags.slug) {
    throw new Error('Missing required flag: --slug <slug>');
  }
  const manifest = loadManifest(flags.slug);
  const repoDir = join(CACHE_DIR, manifest.slug);
  if (!existsSync(join(repoDir, '.git'))) {
    throw new Error(
      `Upstream cache not found at ${repoDir}. Run upstream:clone or upstream:rebase first.`,
    );
  }

  const baseCommit =
    tryRunCmd('git', ['merge-base', 'HEAD', `origin/${manifest.branch}`], repoDir).stdout ||
    runCmd('git', ['rev-parse', 'HEAD'], repoDir);
  if (manifest.commit !== baseCommit || !manifest.syncedAt) {
    manifest.commit = baseCommit;
    manifest.syncedAt = Date.now();
    saveManifest(manifest);
  }

  const metaExportName =
    manifest.metaExportName ??
    (manifest.exportName.endsWith('_FILES')
      ? `${manifest.exportName.slice(0, -'_FILES'.length)}_UPSTREAM_META`
      : `${manifest.exportName}_UPSTREAM_META`);

  const files = collectMappedFiles(repoDir, manifest.fileMappings);
  const lines = [
    "import type { SkillFileAsset } from '@aigameskills/skills-spec';",
    '',
    `export const ${metaExportName} = {`,
    `  upstreamCommit: ${JSON.stringify(manifest.commit)},`,
    `  upstreamBranch: ${JSON.stringify(manifest.branch)},`,
    `  upstreamPrUrl: ${JSON.stringify(manifest.prUrl)},`,
    `  upstreamSyncedAt: ${manifest.syncedAt},`,
    '} as const;',
    '',
    `export const ${manifest.exportName}: SkillFileAsset[] = [`,
    ...files.map(
      (f) =>
        `  { path: ${JSON.stringify(f.path)}, kind: ${JSON.stringify(f.kind)}, content: ${JSON.stringify(f.content)} },`,
    ),
    '];',
    '',
  ];

  const outPath = join(ROOT_DIR, manifest.assetFile);
  writeFileSync(outPath, lines.join('\n'), 'utf8');

  process.stdout.write(
    `Rebuilt ${files.length} asset(s) + ${metaExportName} -> ${manifest.assetFile}\nManifest: commit=${manifest.commit} syncedAt=${manifest.syncedAt}\n`,
  );
}

function main(): void {
  const [command, ...rest] = process.argv.slice(2);
  const flags = parseFlags(rest);

  switch (command) {
    case 'check':
      handleCheck(flags);
      break;
    case 'clone':
      handleClone(flags);
      break;
    case 'export-patches':
      handleExportPatches(flags);
      break;
    case 'rebase':
      handleRebase(flags);
      break;
    case 'rebuild-assets':
      handleRebuildAssets(flags);
      break;
    default:
      throw new Error(
        `Unknown command "${command ?? ''}". Expected one of: check, clone, rebase, export-patches, rebuild-assets`,
      );
  }
}

main();
