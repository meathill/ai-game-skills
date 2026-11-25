import type { WalletSnapshot } from '@aigameskills/db';
import { getSkillBySlug, listSkills } from '@aigameskills/db';
import type { SkillDefinition } from '@aigameskills/skills-spec';
import { createIsomorphicFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { buildAdminOverviewPayload, buildAdminUsersPayload } from '../admin-api.ts';
import {
  type VerifiedAdminIdentity,
  verifyCloudflareAccessRequest,
} from '../auth/cloudflare-access.ts';
import { ensureDatabaseBootstrapped } from '../bootstrap.ts';
import { extractAccessConfig, type WorkerRuntimeBindings } from '../env-config.ts';

async function requireServerAdminContext() {
  const cfWorkers = await import('cloudflare:workers');
  const workerEnv = cfWorkers.env as unknown as WorkerRuntimeBindings;
  await ensureDatabaseBootstrapped(workerEnv.DB);
  const request = getRequest();
  const admin = await verifyCloudflareAccessRequest(request, extractAccessConfig(workerEnv));
  return { workerEnv, admin };
}

async function fetchAdminJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...init,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? `Admin request failed (HTTP ${res.status})`);
  }
  return (await res.json()) as T;
}

export const getAdminIdentityFn = createIsomorphicFn()
  .server(async (): Promise<VerifiedAdminIdentity> => {
    const { admin } = await requireServerAdminContext();
    return admin;
  })
  .client(async (): Promise<VerifiedAdminIdentity> => fetchAdminJson('/admin/api/identity'));

export const fetchAdminOverviewFn = createIsomorphicFn()
  .server(async () => {
    const { workerEnv, admin } = await requireServerAdminContext();
    return buildAdminOverviewPayload(workerEnv, admin);
  })
  .client(async () =>
    fetchAdminJson<Awaited<ReturnType<typeof buildAdminOverviewPayload>>>('/admin/api/overview'),
  );

export const fetchAdminSkillsListFn = createIsomorphicFn()
  .server(async () => {
    const { workerEnv } = await requireServerAdminContext();
    const skills = await listSkills(workerEnv.DB, { includeDrafts: true });
    return { skills };
  })
  .client(async () => fetchAdminJson<{ skills: SkillDefinition[] }>('/admin/api/skills'));

export const fetchAdminSkillBySlugFn = createIsomorphicFn()
  .server(async (input: { data: { slug: string } }) => {
    const { workerEnv } = await requireServerAdminContext();
    if (input.data.slug === 'new') {
      return { skill: null };
    }
    const skill = await getSkillBySlug(workerEnv.DB, input.data.slug, true);
    return { skill };
  })
  .client(async (input: { data: { slug: string } }) =>
    fetchAdminJson<{ skill: SkillDefinition | null }>(
      `/admin/api/skills/${encodeURIComponent(input.data.slug)}`,
    ),
  );

export const fetchAdminUsersFn = createIsomorphicFn()
  .server(async () => {
    const { workerEnv } = await requireServerAdminContext();
    return buildAdminUsersPayload(workerEnv);
  })
  .client(async () =>
    fetchAdminJson<Awaited<ReturnType<typeof buildAdminUsersPayload>>>('/admin/api/users'),
  );

export async function saveAdminSkillClient(input: { data: { skill: SkillDefinition } }) {
  return fetchAdminJson<{ ok: boolean; slug: string }>('/admin/api/skills', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input.data),
  });
}

export async function adjustUserManaAdminClient(input: {
  data: { userId: string; topupDelta: number; note: string };
}) {
  return fetchAdminJson<{ snapshot: WalletSnapshot }>('/admin/api/users/mana', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input.data),
  });
}
