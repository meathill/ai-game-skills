// 直接打包仓库中的 CLI，避免安装命令依赖未发布的 npm 包。
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = new URL('../packages/cli/', import.meta.url);
const dir = new URL('dist/', root);
const dest = new URL('../apps/web/public/', import.meta.url);
mkdirSync(dir, { recursive: true });
mkdirSync(dest, { recursive: true });
for (const name of ['bin', 'cli-core', 'upload']) {
  const source = readFileSync(new URL('src/' + name + '.ts', root), 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2023,
      rewriteRelativeImportExtensions: true,
    },
  }).outputText;
  writeFileSync(new URL(name + '.js', dir), js);
}
const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
writeFileSync(
  new URL('package.json', dir),
  JSON.stringify({
    name: 'aigameskills',
    version,
    type: 'module',
    bin: { aigameskills: 'bin.js' },
    files: ['bin.js', 'cli-core.js', 'upload.js'],
  }),
);
execFileSync(
  'npm',
  ['pack', '--ignore-scripts', '--silent', '--pack-destination', fileURLToPath(dest)],
  { cwd: dir },
);
