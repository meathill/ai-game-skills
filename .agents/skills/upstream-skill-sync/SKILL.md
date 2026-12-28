---

name: upstream-skill-sync
description: Use when importing a community GitHub skill into aigameskills.com, maintaining local patches, submitting fixes upstream, or rebasing local patches onto new upstream releases.
---

# Upstream GitHub Skill Sync & Patch Rebase Workflow

Use this workflow whenever you import a third-party GitHub skill into `meathill/ai-game-skills`, maintain local security/bugfix patches, submit fixes upstream, or rebase onto a newer upstream release.

## Directory Layout & DB Fields

- **Local clone cache (gitignored)**: `.upstream-cache/<slug>/`
- **Upstream manifest**: `upstream/<slug>/upstream.json`
  - Fields: `slug`, `repo`, `branch`, `commit`, `prUrl`, `syncedAt`, `assetFile`, `exportName`, `fileMappings` (supports `{ path, kind }` and `{ dir, ext?, excludeExt?, recursive?: true, kind }` for nested multi-skill collections)
- **Local patches**: `upstream/<slug>/patches/*.patch` (ordered `git format-patch` files on top of `commit`)
- **Compiled TS asset module**: `packages/db/src/seed/assets/<slug>-files.ts`
- **DB tracking columns on `skills`**: `upstream_commit`, `upstream_branch`, `upstream_pr_url`, `upstream_synced_at`

## 1. Initial Import of a New Community GitHub Skill

1. Verify license compatibility (MIT / Apache-2.0 / BSD / CC0, etc.) and always include the full upstream `LICENSE` in `fileMappings`.
2. Create `upstream/<slug>/upstream.json` with `repo`, `branch`, base `commit` (`HEAD`), `assetFile`, `exportName`, and `fileMappings`.
3. Clone upstream into the local cache:

   ```bash
   pnpm run upstream:clone -- --slug <slug>
   ```
4. Audit upstream scripts and templates for security issues (credential leaks, unsafe shell args) and functional bugs.
5. If local fixes are required:
   - Commit each logical fix cleanly on branch `ags-sync/<slug>` inside `.upstream-cache/<slug>`.
   - Export patches into the repo:

     ```bash
     pnpm run upstream:export-patches -- --slug <slug>
     ```
   - Fork the upstream repository, push the fix branch, and open a polite PR upstream with `gh pr create`.
   - Record the PR URL in `upstream/<slug>/upstream.json` (`prUrl`) and the skill seed (`upstreamPrUrl`).
6. Generate the Workers-compatible TS asset module (which exports both `<PREFIX>_FILES` and `<PREFIX>_UPSTREAM_META`) and refresh manifest metadata:

   ```bash
   pnpm run upstream:rebuild-assets -- --slug <slug>
   ```
7. Add the bilingual (`en` / `zh`) seed entry (including `authorName`, `sourceUrl`, `license`, and spreading `...<PREFIX>_UPSTREAM_META` directly — no manual commit/timestamp copy-paste) and update tests.
8. Run Section 3 (Quality Gates, Auto-Deploy & Remote D1 Sync).

## 2. Syncing When Upstream Publishes New Commits or Releases

1. Check all tracked community skills (or one slug) for new upstream commits and upstream PR status:

   ```bash
   pnpm run upstream:check
   pnpm run upstream:check -- --slug <slug> --json
   ```
2. For each skill with new upstream commits, rebase and replay local patches onto the latest upstream head:

   ```bash
   pnpm run upstream:rebase -- --slug <slug>
   ```

   - Patches already merged upstream are automatically skipped (`git am --3way --empty=drop`).
   - **AI Conflict Resolution**: If `git am` stops on a conflict:
     1. Inspect conflicting files in `.upstream-cache/<slug>`.
     2. Check whether upstream fixed the same issue differently; if already resolved upstream, run `git am --skip`.
     3. Otherwise resolve the conflict cleanly, verify the patched script (`python3 -m py_compile` / `node --check` / unit tests), stage with `git add`, and run `git am --continue`.
3. Re-export remaining unmerged patches so `upstream/<slug>/patches/` stays aligned with the new base commit:

   ```bash
   pnpm run upstream:export-patches -- --slug <slug> --base <new-upstream-head>
   ```

   - If all patches were merged upstream, remove obsolete `.patch` files and update `prUrl` / status accordingly.
4. Rebuild the TS asset module and update `upstream/<slug>/upstream.json`:

   ```bash
   pnpm run upstream:rebuild-assets -- --slug <slug>
   ```
5. Because the seed file spreads `...<PREFIX>_UPSTREAM_META`, `upstreamCommit` and `upstreamSyncedAt` update automatically; only edit `version` or bilingual docs/summaries in the seed file if upstream changed behavior or version.

## 3. Quality Gates, Auto-Deploy & Remote D1 Sync

1. Run all local checks:

   ```bash
   pnpm run check && pnpm run typecheck && pnpm run test && pnpm run build
   ```
2. Commit and push to `master` — **never** run manual `wrangler deploy` or `pnpm run deploy` (Git push triggers automatic deployment):

   ```bash
   git add -A && git commit -m "chore(upstream): sync <slug> to <short-hash>" && git push origin master
   ```
3. Sync the skill to remote D1 (`aigameskills-db`) scoped to that slug:
   - **Initial import (safe insert-missing-only, default)**:

     ```bash
     pnpm run db:sync-sql -- --slug <slug> --out /tmp/sync-<slug>.sql
     pnpm --filter @aigameskills/web exec wrangler d1 execute aigameskills-db --remote --yes --file /tmp/sync-<slug>.sql
     ```

   - **Subsequent sync / update (explicit overwrite)**:

     ```bash
     pnpm run db:sync-sql -- --slug <slug> --overwrite --out /tmp/sync-<slug>.sql
     pnpm --filter @aigameskills/web exec wrangler d1 execute aigameskills-db --remote --yes --file /tmp/sync-<slug>.sql
     ```

4. Verify the live bundle endpoint returns HTTP 200 with updated `upstream_commit`, `LICENSE`, and files:

   ```bash
   curl -fsSL "https://aigameskills.com/api/v1/skills/<slug>/bundle?locale=en&mode=byok" | head -n 40
   ```

5. After syncing live D1 (when `INDEXNOW_KEY` is configured), notify Bing via IndexNow:

   ```bash
   pnpm run seo:indexnow -- --slug <slug>
   ```
