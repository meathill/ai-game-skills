import { Badge, Button, Input, LayerCard, Table } from '@cloudflare/kumo';
import { CoinsIcon } from '@phosphor-icons/react';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { adjustUserManaAdminFn, fetchAdminUsersFn } from '../../server/functions/admin-fns.ts';

export const Route = createFileRoute('/admin/users')({
  loader: async () => fetchAdminUsersFn(),
  component: AdminUsersManaPage,
});

function AdminUsersManaPage() {
  const { users } = Route.useLoaderData();
  const adjustFn = useServerFn(adjustUserManaAdminFn);
  const router = useRouter();
  const [deltaByUser, setDeltaByUser] = useState<Record<string, string>>({});

  async function handleGrantBonus(userId: string) {
    const raw = deltaByUser[userId] ?? '100';
    const amount = Number.parseInt(raw, 10);
    if (!Number.isFinite(amount) || amount === 0) {
      return;
    }
    await adjustFn({
      data: {
        userId,
        topupDelta: amount,
        note: 'Manual admin Mana adjustment',
      },
    });
    await router.invalidate();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Users &amp; Mana Wallets</h1>
        <p className="text-sm text-neutral-500 mt-0.5">
          Inspect developer subscription tiers and issue permanent bonus Mana adjustments.
        </p>
      </div>

      <LayerCard className="p-0 overflow-hidden">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.Head>Developer</Table.Head>
              <Table.Head>Plan Tier</Table.Head>
              <Table.Head>Cycle Sub Mana</Table.Head>
              <Table.Head>Permanent Top-Up Mana</Table.Head>
              <Table.Head>Adjust Permanent Mana</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {users.length === 0 ? (
              <Table.Row>
                <Table.Cell className="text-xs text-neutral-500" colSpan={5}>
                  No registered C-end users yet. Sign up via `/dashboard` to test wallet creation.
                </Table.Cell>
              </Table.Row>
            ) : (
              users.map((u) => (
                <Table.Row key={u.id}>
                  <Table.Cell>
                    <p className="font-medium text-sm">{u.name}</p>
                    <p className="font-mono text-xs text-neutral-500">{u.email}</p>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge variant={u.plan_tier === 'free' ? 'neutral' : 'teal'}>
                      {u.plan_tier}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell className="font-mono">{u.sub_credits}</Table.Cell>
                  <Table.Cell className="font-mono font-semibold">{u.topup_credits}</Table.Cell>
                  <Table.Cell>
                    <div className="flex items-center gap-2">
                      <Input
                        size="sm"
                        type="number"
                        className="w-24"
                        value={deltaByUser[u.id] ?? '100'}
                        onChange={(e) => setDeltaByUser({ ...deltaByUser, [u.id]: e.target.value })}
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        icon={<CoinsIcon size={14} />}
                        onClick={() => void handleGrantBonus(u.id)}
                      >
                        Apply
                      </Button>
                    </div>
                  </Table.Cell>
                </Table.Row>
              ))
            )}
          </Table.Body>
        </Table>
      </LayerCard>
    </div>
  );
}
