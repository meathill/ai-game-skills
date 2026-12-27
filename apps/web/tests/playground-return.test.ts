import { expect, it } from 'vitest';
import { readDraft, readPlaygroundReturn } from '../src/lib/playground-return.ts';

it('只回到本站的技能详情页', () => {
  expect(readPlaygroundReturn('/zh/skills/pixel-sprite-animator')).toBe(
    '/zh/skills/pixel-sprite-animator',
  );
  expect(readPlaygroundReturn('/skills/hero')).toBe('/skills/hero');
  for (const s of ['//other.example', '/skills/../admin', '/zh/dashboard', null])
    expect(readPlaygroundReturn(s)).toBeNull();
});

it('登录回跳时反复挂载组件仍保留草稿，直到演练成功才清除', () => {
  const storage = new Map([['playground:hero', '握斧的兽人']]);
  for (let i = 0; i < 2; i++)
    expect(readDraft({ getItem: (key) => storage.get(key) ?? null }, 'hero', '柯基')).toBe(
      '握斧的兽人',
    );
  expect(readDraft({ getItem: (key) => storage.get(key) ?? null }, 'wolf', '狼')).toBe('狼');
  storage.delete('playground:hero');
  expect(readDraft({ getItem: (key) => storage.get(key) ?? null }, 'hero', '柯基')).toBe('柯基');
});
