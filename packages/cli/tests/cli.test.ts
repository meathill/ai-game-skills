import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  installSkillToWorkspace,
  readProjectLockfile,
  saveCliConfig,
  syncWorkspaceSkills,
} from '../src/cli-core.ts';

describe('@aigameskills/cli installer & incremental sync', () => {
  it('installs hosted skill bundle, writes lockfile, and upgrades when remote version bumps', async () => {
    const tempHome = mkdtempSync(join(tmpdir(), 'ags-home-'));
    const tempProj = mkdtempSync(join(tmpdir(), 'ags-proj-'));

    try {
      saveCliConfig(
        { apiKey: 'ags_live_test123456', apiBaseUrl: 'https://aigameskills.com/api/v1' },
        tempHome,
      );

      let remoteVersion = '1.0.0';
      const mockFetch: typeof fetch = async (input) => {
        const url = String(input);
        if (url.includes('/bundle')) {
          return Response.json({
            slug: 'godot4-gdscript-idioms',
            version: remoteVersion,
            category: 'engines',
            mode: 'hosted',
            locale: 'en',
            installCommand: 'npx aigameskills add godot4-gdscript-idioms',
            files: [
              { path: 'SKILL.md', content: `# Godot 4 (${remoteVersion})` },
              { path: 'scripts/check.ts', content: 'export const OK = 1;' },
            ],
          });
        }
        return Response.json({
          skills: [
            {
              slug: 'godot4-gdscript-idioms',
              version: remoteVersion,
              isDeprecated: remoteVersion === '1.0.0',
            },
          ],
        });
      };

      const installed = await installSkillToWorkspace({
        slug: 'godot4-gdscript-idioms',
        projectRoot: tempProj,
        agent: 'claude',
        config: {
          apiKey: 'ags_live_test123456',
          apiBaseUrl: 'https://aigameskills.com/api/v1',
          locale: 'en',
        },
        fetchImpl: mockFetch,
      });

      expect(installed.mode).toBe('hosted');
      expect(existsSync(join(tempProj, '.claude/skills/godot4-gdscript-idioms/SKILL.md'))).toBe(
        true,
      );

      // Sync when unchanged -> 0 updated
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const sync1 = await syncWorkspaceSkills({
        projectRoot: tempProj,
        config: {
          apiKey: 'ags_live_test123456',
          apiBaseUrl: 'https://aigameskills.com/api/v1',
          locale: 'en',
        },
        fetchImpl: mockFetch,
      });
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('Deprecated'),
        'godot4-gdscript-idioms',
      );
      warn.mockRestore();
      expect(sync1.updated).toEqual([]);
      expect(sync1.unchanged).toEqual(['godot4-gdscript-idioms']);

      // Bump remote version -> sync upgrades file & lockfile
      remoteVersion = '1.1.0';
      const sync2 = await syncWorkspaceSkills({
        projectRoot: tempProj,
        config: {
          apiKey: 'ags_live_test123456',
          apiBaseUrl: 'https://aigameskills.com/api/v1',
          locale: 'en',
        },
        fetchImpl: mockFetch,
      });
      expect(sync2.updated).toEqual(['godot4-gdscript-idioms']);
      expect(readProjectLockfile(tempProj).skills['godot4-gdscript-idioms']?.version).toBe('1.1.0');
      expect(
        readFileSync(join(tempProj, '.claude/skills/godot4-gdscript-idioms/SKILL.md'), 'utf8'),
      ).toContain('1.1.0');
    } finally {
      rmSync(tempHome, { recursive: true, force: true });
      rmSync(tempProj, { recursive: true, force: true });
    }
  });
});
