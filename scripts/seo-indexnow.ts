import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SEED_SKILLS } from '../packages/db/src/seed/index.ts';

const DEFAULT_HOST = 'aigameskills.com';
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const CORE_PATHS = ['/', '/zh', '/skills', '/zh/skills'] as const;
const INDEXNOW_KEY_PATTERN = /^[a-zA-Z0-9-]{8,128}$/;
const WRANGLER_CONFIG_PATH = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../apps/web/wrangler.jsonc',
);

export function resolveIndexNowKey(
  envKey: string | undefined = process.env.INDEXNOW_KEY,
  wranglerConfigPath = WRANGLER_CONFIG_PATH,
): string {
  const fromEnv = envKey?.trim();
  if (fromEnv) {
    return fromEnv;
  }
  try {
    const raw = readFileSync(wranglerConfigPath, 'utf8');
    const match = raw.match(/"INDEXNOW_KEY"\s*:\s*"([^"]+)"/);
    return match?.[1]?.trim() ?? '';
  } catch {
    return '';
  }
}

export interface IndexNowPayloadInput {
  host?: string;
  key: string;
  slugs?: string[];
  urls?: string[];
  includeCore?: boolean;
}

export interface IndexNowPayload {
  host: string;
  key: string;
  keyLocation: string;
  urlList: string[];
}

export function buildIndexNowPayload(input: IndexNowPayloadInput): IndexNowPayload {
  const host = (input.host?.trim() || DEFAULT_HOST).replace(/^https?:\/\//, '').replace(/\/+$/, '');
  const origin = `https://${host}`;
  const includeCore = input.includeCore ?? true;
  const urlSet = new Set<string>();

  if (includeCore) {
    for (const path of CORE_PATHS) {
      urlSet.add(`${origin}${path}`);
    }
  }

  for (const slug of input.slugs ?? []) {
    const cleanSlug = slug.trim();
    if (!cleanSlug) continue;
    urlSet.add(`${origin}/skills/${cleanSlug}`);
    urlSet.add(`${origin}/zh/skills/${cleanSlug}`);
  }

  for (const rawUrl of input.urls ?? []) {
    const cleanUrl = rawUrl.trim();
    if (!cleanUrl) continue;
    urlSet.add(cleanUrl);
  }

  return {
    host,
    key: input.key,
    keyLocation: `${origin}/${input.key}.txt`,
    urlList: [...urlSet],
  };
}

function parseCliArgs(argv: string[]) {
  const slugs: string[] = [];
  const urls: string[] = [];
  let includeCore = true;
  let all = false;
  let dryRun = false;
  let host = DEFAULT_HOST;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--slug' && next) {
      slugs.push(
        ...next
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      );
      i += 1;
    } else if (arg === '--url' && next) {
      urls.push(next.trim());
      i += 1;
    } else if (arg === '--host' && next) {
      host = next.trim();
      i += 1;
    } else if (arg === '--no-core') {
      includeCore = false;
    } else if (arg === '--all') {
      all = true;
    } else if (arg === '--dry-run') {
      dryRun = true;
    }
  }

  if (all) {
    slugs.push(...SEED_SKILLS.map((s) => s.slug));
  }

  return { host, slugs, urls, includeCore, dryRun };
}

async function main(): Promise<void> {
  const key = resolveIndexNowKey();
  if (!key || !INDEXNOW_KEY_PATTERN.test(key)) {
    console.error(
      'Missing or invalid INDEXNOW_KEY in environment or apps/web/wrangler.jsonc (8-128 alnum/hyphen chars).',
    );
    process.exit(1);
  }

  const parsed = parseCliArgs(process.argv.slice(2));
  const payload = buildIndexNowPayload({
    host: parsed.host,
    key,
    slugs: parsed.slugs,
    urls: parsed.urls,
    includeCore: parsed.includeCore,
  });

  if (payload.urlList.length === 0) {
    console.error('No URLs to submit. Pass --slug <slug>, --url <url>, or --all.');
    process.exit(1);
  }

  console.log(
    `IndexNow target host=${payload.host} urls=${payload.urlList.length} keyLength=${key.length}`,
  );
  for (const url of payload.urlList) {
    console.log(`  - ${url}`);
  }

  if (parsed.dryRun) {
    console.log('Dry run complete; skipping network submission.');
    return;
  }

  const response = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload),
  });

  if (response.status !== 200 && response.status !== 202) {
    const body = await response.text().catch(() => '');
    console.error(`IndexNow submission failed: HTTP ${response.status} ${body.slice(0, 200)}`);
    process.exit(1);
  }

  console.log(`IndexNow submitted successfully: HTTP ${response.status}`);
}

const isEntrypoint =
  typeof process.argv[1] === 'string' && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isEntrypoint) {
  await main();
}
