import {
  AI_MODALITIES,
  type CompiledSkillBundle,
  type CompiledSkillFile,
  type CompileSkillOptions,
  GAME_ENGINES,
  SKILL_CATEGORIES,
  type SkillBundleMode,
  type SkillDefinition,
  type SkillLocalizedContent,
} from './types.ts';

export const CLI_COMMAND = 'npx https://aigameskills.com/aigameskills-0.1.0.tgz';
const DEFAULT_API_BASE_URL = 'https://aigameskills.com/api/v1';
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const COMMIT_HASH_PATTERN = /^[0-9a-f]{7,40}$/i;
const ENDPOINT_PLACEHOLDER = '// __AGS_RUNTIME_CONFIG__';

export function validateSkillDefinition(skill: SkillDefinition): string[] {
  const errors: string[] = [];

  if (!SLUG_PATTERN.test(skill.slug)) {
    errors.push(`Invalid kebab-case slug: "${skill.slug}"`);
  }
  if (!SKILL_CATEGORIES.includes(skill.category)) {
    errors.push(`Invalid category: "${skill.category}"`);
  }
  if (skill.engines.length === 0 || skill.engines.some((eng) => !GAME_ENGINES.includes(eng))) {
    errors.push('Skill must declare at least one valid game engine tag');
  }
  if (skill.modalities.length === 0 || skill.modalities.some((m) => !AI_MODALITIES.includes(m))) {
    errors.push('Skill must declare at least one valid AI modality');
  }

  for (const [statKey, score] of Object.entries(skill.stats)) {
    if (!Number.isInteger(score) || score < 1 || score > 10) {
      errors.push(`Stat "${statKey}" must be an integer between 1 and 10`);
    }
  }

  if (skill.sourceUrl?.trim()) {
    const trimmedUrl = skill.sourceUrl.trim();
    if (!trimmedUrl.startsWith('https://') && !trimmedUrl.startsWith('http://')) {
      errors.push(`Invalid sourceUrl (must start with http:// or https://): "${trimmedUrl}"`);
    }
  }

  if (skill.upstreamPrUrl?.trim()) {
    const trimmedPrUrl = skill.upstreamPrUrl.trim();
    if (!trimmedPrUrl.startsWith('https://') && !trimmedPrUrl.startsWith('http://')) {
      errors.push(`Invalid upstreamPrUrl (must start with http:// or https://): "${trimmedPrUrl}"`);
    }
  }
  if (skill.upstreamCommit?.trim() && !COMMIT_HASH_PATTERN.test(skill.upstreamCommit.trim())) {
    errors.push(`Invalid upstreamCommit (expected 7-40 hex chars): "${skill.upstreamCommit}"`);
  }

  for (const locale of ['en', 'zh'] as const) {
    const content = skill.translations[locale];
    if (!content?.title.trim() || !content.skillMarkdown.trim()) {
      errors.push(`Missing required localized title or markdown for locale "${locale}"`);
    }
  }

  return errors;
}

function escapeYamlDoubleQuoted(input: string): string {
  return input.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ').trim();
}

export function buildSkillMarkdownDocument(
  skill: SkillDefinition,
  localized: SkillLocalizedContent,
  mode: SkillBundleMode,
  apiBaseUrl: string,
): string {
  const headerLines = [
    '---',
    `name: ${skill.slug}`,
    `description: "${escapeYamlDoubleQuoted(localized.summary)}"`,
    `version: "${skill.version}"`,
    `category: ${skill.category}`,
    `engines: [${skill.engines.join(', ')}]`,
    `modalities: [${skill.modalities.join(', ')}]`,
    `homepage: "https://aigameskills.com/skills/${skill.slug}"`,
    ...(skill.authorName?.trim() ? [`author: "${escapeYamlDoubleQuoted(skill.authorName)}"`] : []),
    ...(skill.sourceUrl?.trim() ? [`source: "${escapeYamlDoubleQuoted(skill.sourceUrl)}"`] : []),
    ...(skill.license?.trim() ? [`license: "${escapeYamlDoubleQuoted(skill.license)}"`] : []),
    ...(skill.upstreamCommit?.trim()
      ? [`upstream_commit: "${escapeYamlDoubleQuoted(skill.upstreamCommit)}"`]
      : []),
    '---',
    '',
  ];

  const runtimeFooter =
    mode === 'hosted'
      ? [
          '',
          '---',
          '## Unified AI Proxy Configuration (Hosted Mode)',
          '',
          `- Base URL: \`${apiBaseUrl}\``,
          '- Auth Header: `Authorization: Bearer $AGS_API_KEY`',
          `- Sync Command: \`${CLI_COMMAND} sync\``,
        ].join('\n')
      : [
          '',
          '---',
          '## BYOK Configuration (Manual Mode)',
          '',
          '- Configure your own upstream provider endpoints and keys (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `FAL_KEY`) in `.env` before running bundled scripts.',
          `- Switch to zero-setup unified Mana credits anytime with \`${CLI_COMMAND} add ${skill.slug}\`.`,
        ].join('\n');

  return `${headerLines.join('\n')}${localized.skillMarkdown.trim()}\n${runtimeFooter}\n`;
}

export function buildRuntimeConfigSnippet(mode: SkillBundleMode, apiBaseUrl: string): string {
  if (mode === 'hosted') {
    return [
      `const AGS_API_BASE = process.env.AGS_API_BASE ?? '${apiBaseUrl}';`,
      'const AGS_API_KEY = process.env.AGS_API_KEY;',
      'if (!AGS_API_KEY) {',
      '  throw new Error("Missing AGS_API_KEY. Set AGS_API_KEY.");',
      '}',
    ].join('\n');
  }

  return [
    "const UPSTREAM_API_BASE = process.env.OPENAI_BASE_URL ?? 'https://api.openai.com/v1';",
    'const UPSTREAM_API_KEY = process.env.OPENAI_API_KEY ?? process.env.GEMINI_API_KEY;',
    'if (!UPSTREAM_API_KEY) {',
    '  throw new Error("BYOK mode requires OPENAI_API_KEY or GEMINI_API_KEY in your environment.");',
    '}',
  ].join('\n');
}

export function compileSkillBundle(
  skill: SkillDefinition,
  options: CompileSkillOptions,
): CompiledSkillBundle {
  const validationErrors = validateSkillDefinition(skill);
  if (validationErrors.length > 0) {
    throw new Error(`Cannot compile invalid skill "${skill.slug}": ${validationErrors.join('; ')}`);
  }

  const apiBaseUrl = options.apiBaseUrl ?? DEFAULT_API_BASE_URL;
  const localized = skill.translations[options.locale] ?? skill.translations.en;
  const runtimeSnippet = buildRuntimeConfigSnippet(options.mode, apiBaseUrl);

  const compiledFiles: CompiledSkillFile[] = [
    {
      path: 'SKILL.md',
      content: buildSkillMarkdownDocument(skill, localized, options.mode, apiBaseUrl),
    },
  ];

  for (const file of skill.files) {
    const transformedContent = file.content.includes(ENDPOINT_PLACEHOLDER)
      ? (options.mode === 'byok'
          ? file.content
              .replaceAll('AGS_API_BASE', 'UPSTREAM_API_BASE')
              .replaceAll('AGS_API_KEY', 'UPSTREAM_API_KEY')
          : file.content
        ).replaceAll(ENDPOINT_PLACEHOLDER, runtimeSnippet)
      : file.content;

    compiledFiles.push({
      path: file.path,
      content: transformedContent,
    });
  }

  return {
    slug: skill.slug,
    isDeprecated: skill.isDeprecated,
    version: skill.version,
    category: skill.category,
    mode: options.mode,
    locale: options.locale,
    files: compiledFiles,
    installCommand: `${CLI_COMMAND} add ${skill.slug}`,
  };
}
