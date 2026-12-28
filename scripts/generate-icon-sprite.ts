import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const webRequire = createRequire(resolve(rootDir, 'apps/web/package.json'));

const React = (await import(
  pathToFileURL(webRequire.resolve('react')).href
)) as typeof import('react');
const { renderToStaticMarkup } = (await import(
  pathToFileURL(webRequire.resolve('react-dom/server')).href
)) as typeof import('react-dom/server');
const phosphorSsrDir = resolve(dirname(webRequire.resolve('@phosphor-icons/react')), 'ssr');

const ICON_SPECS = [
  ['arrow-right', 'ArrowRight', 'bold'],
  ['arrow-up-right', 'ArrowUpRight', 'bold'],
  ['book-open-text', 'BookOpenText', 'bold'],
  ['check', 'Check', 'bold'],
  ['coins', 'Coins', 'fill'],
  ['copy', 'Copy', 'bold'],
  ['cpu', 'Cpu', 'bold'],
  ['cube', 'Cube', 'bold'],
  ['download-simple', 'DownloadSimple', 'bold'],
  ['game-controller', 'GameController', 'fill'],
  ['globe', 'Globe', 'bold'],
  ['key', 'Key', 'bold'],
  ['lightning', 'Lightning', 'fill'],
  ['magnifying-glass', 'MagnifyingGlass', 'bold'],
  ['music-notes', 'MusicNotes', 'bold'],
  ['palette', 'Palette', 'bold'],
  ['scales', 'Scales', 'bold'],
  ['shield-check', 'ShieldCheck', 'bold'],
  ['shuffle', 'Shuffle', 'bold'],
  ['sparkle', 'Sparkle', 'fill'],
  ['terminal-window', 'TerminalWindow', 'bold'],
] as const;

const symbols: string[] = [];

for (const [id, fileName, weight] of ICON_SPECS) {
  const mod = (await import(
    pathToFileURL(resolve(phosphorSsrDir, `${fileName}.es.js`)).href
  )) as Record<
    string,
    React.ComponentType<{ size?: number; weight?: 'bold' | 'fill' | 'regular' }>
  >;
  const Icon = mod[`${fileName}Icon`] ?? mod[fileName];
  if (!Icon) {
    throw new Error(`Missing Phosphor icon export in ${fileName}.es.js`);
  }
  const markup = renderToStaticMarkup(React.createElement(Icon, { size: 256, weight }));
  const innerMatch = markup.match(/^<svg[^>]*>([\s\S]*)<\/svg>$/);
  if (!innerMatch?.[1]) {
    throw new Error(`Unexpected SVG markup for ${fileName}: ${markup}`);
  }
  symbols.push(`  <symbol id="${id}" viewBox="0 0 256 256">${innerMatch[1]}</symbol>`);
}

const outPath = resolve(rootDir, 'apps/web/public/icons.svg');
mkdirSync(dirname(outPath), { recursive: true });
const sprite = ['<svg xmlns="http://www.w3.org/2000/svg">', ...symbols, '</svg>', ''].join('\n');
writeFileSync(outPath, sprite, 'utf8');
console.log(`Generated ${outPath} with ${symbols.length} symbols (${sprite.length} bytes)`);
