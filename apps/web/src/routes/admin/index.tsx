import { Badge, Button, LayerCard, Table } from '@cloudflare/kumo';
import { PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { fetchAdminOverviewFn } from '../../server/functions/admin-fns.ts';

export const Route = createFileRoute('/admin/')({
  loader: async () => fetchAdminOverviewFn(),
  component: AdminOverviewPage,
});

function AdminOverviewPage() {
  const { metrics, topSkills, recentLogs } = Route.useLoaderData();

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Operations Overview</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Real-time D1 catalog stats, subscription telemetry, and unified AI proxy usage.
          </p>
        </div>
        <Link to="/admin/skills/$slug" params={{ slug: 'new' }}>
          <Button variant="primary" icon={<PlusIcon size={16} />}>
            Create Skill
          </Button>
        </Link>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <LayerCard className="p-4 space-y-1">
          <p className="text-xs font-medium text-neutral-500">Total Skills in CMS</p>
          <p className="text-3xl font-bold">{metrics.totalSkills}</p>
        </LayerCard>

        <LayerCard className="p-4 space-y-1">
          <p className="text-xs font-medium text-neutral-500">Registered Developers</p>
          <p className="text-3xl font-bold">{metrics.totalUsers}</p>
        </LayerCard>

        <LayerCard className="p-4 space-y-1">
          <p className="text-xs font-medium text-neutral-500">Active Pro Subscriptions</p>
          <p className="text-3xl font-bold">{metrics.activeSubscriptions}</p>
        </LayerCard>

        <LayerCard className="p-4 space-y-1">
          <p className="text-xs font-medium text-neutral-500">24h Proxy Mana / Calls</p>
          <p className="text-3xl font-bold">
            {metrics.manaSpent24h}{' '}
            <span className="text-sm font-normal text-neutral-500">
              ({metrics.proxyRequests24h} reqs)
            </span>
          </p>
        </LayerCard>
      </div>

      {/* Top Installed Cartridges */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Top Game Dev Skills</h2>
          <Link to="/admin/skills" className="text-xs font-medium text-blue-600 hover:underline">
            View all skills
          </Link>
        </div>

        <LayerCard className="p-0 overflow-hidden">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Slug</Table.Head>
                <Table.Head>Category</Table.Head>
                <Table.Head>Version</Table.Head>
                <Table.Head>Installs</Table.Head>
                <Table.Head>Status</Table.Head>
                <Table.Head>Action</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {topSkills.map((skill) => (
                <Table.Row key={skill.id}>
                  <Table.Cell className="font-mono text-xs font-semibold">{skill.slug}</Table.Cell>
                  <Table.Cell>
                    <Badge variant="neutral">{skill.category}</Badge>
                  </Table.Cell>
                  <Table.Cell className="font-mono text-xs">v{skill.version}</Table.Cell>
                  <Table.Cell>{skill.installCount.toLocaleString()}</Table.Cell>
                  <Table.Cell>
                    <Badge variant={skill.status === 'published' ? 'success' : 'warning'}>
                      {skill.status}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    <Link to="/admin/skills/$slug" params={{ slug: skill.slug }}>
                      <Button variant="ghost" size="sm" icon={<PencilSimpleIcon size={14} />}>
                        Edit
                      </Button>
                    </Link>
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
        </LayerCard>
      </div>

      {/* Recent AI Proxy Telemetry */}
      <div className="space-y-3">
        <h2 className="text-base font-semibold">Recent AI Proxy Requests</h2>
        <LayerCard className="p-0 overflow-hidden">
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.Head>Model</Table.Head>
                <Table.Head>Modality</Table.Head>
                <Table.Head>Skill</Table.Head>
                <Table.Head>Mana Charged</Table.Head>
                <Table.Head>Latency</Table.Head>
                <Table.Head>Status</Table.Head>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {recentLogs.length === 0 ? (
                <Table.Row>
                  <Table.Cell className="text-neutral-500 text-xs" colSpan={6}>
                    No AI proxy calls logged yet. Run a skill in the Playground or via CLI to
                    populate telemetry.
                  </Table.Cell>
                </Table.Row>
              ) : (
                recentLogs.map((log) => (
                  <Table.Row key={log.id}>
                    <Table.Cell className="font-mono text-xs">{log.model}</Table.Cell>
                    <Table.Cell>{log.modality}</Table.Cell>
                    <Table.Cell className="font-mono text-xs">
                      {log.skill_slug ?? 'direct'}
                    </Table.Cell>
                    <Table.Cell>{log.mana_charged}</Table.Cell>
                    <Table.Cell>{log.latency_ms} ms</Table.Cell>
                    <Table.Cell>
                      <Badge variant={log.status === 'ok' ? 'success' : 'error'}>
                        {log.status}
                      </Badge>
                    </Table.Cell>
                  </Table.Row>
                ))
              )}
            </Table.Body>
          </Table>
        </LayerCard>
      </div>
    </div>
  );
}
