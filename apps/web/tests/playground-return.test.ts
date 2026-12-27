import { expect, it } from 'vitest';
import { readPlaygroundReturn } from '../src/lib/playground-return.ts';

it('只回到本站的技能详情页', () => {
  expect(readPlaygroundReturn('/zh/skills/pixel-sprite-animator')).toBe(
    '/zh/skills/pixel-sprite-animator',
  );
  expect(readPlaygroundReturn('/skills/hero')).toBe('/skills/hero');
  for (const s of ['//other.example', '/skills/../admin', '/zh/dashboard', null])
    expect(readPlaygroundReturn(s)).toBeNull();
});
