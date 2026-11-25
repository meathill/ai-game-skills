import { Badge, Button, Input, LayerCard, Table } from '@cloudflare/kumo';
import { PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { fetchAdminSkillsListFn } from '../../../server/functions/admin-fns.ts';

export const Route = createFileRoute('/admin/skills/')({
  loader: async () => fetchAdminSkillsListFn(),
  component: AdminSkillsCatalogPage,
});

function AdminSkillsCatalogPage() {
  const { skills } = Route.useLoaderData();
  const [filterText, setFilterText] = useState('');

  const filtered = skills.filter((s) => {
    const q = filterText.trim().toLowerCase();
    if (!q) return true;
    return (
      s.slug.includes(q) ||
      s.translations.en.title.toLowerCase().includes(q) ||
      s.translations.zh.title.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Skills Catalog CMS</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Manage bilingual SKILL.md definitions, bundled scripts, and Playground Mana pricing.
          </p>
        </div>
        <Link to="/admin/skills/$slug" params={{ slug: 'new' }}>
          <Button variant="primary" icon={<PlusIcon size={16} />}>
            New Skill
          </Button>
        </Link>
      </div>

      <div className="max-w-sm">
        <Input
          placeholder="Filter by slug or EN/ZH title..."
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
        />
      </div>

      <LayerCard className="p-0 overflow-hidden">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.Head>Slug &amp; Bilingual Titles</Table.Head>
              <Table.Head>Class</Table.Head>
              <Table.Head>Version</Table.Head>
              <Table.Head>Mana</Table.Head>
              <Table.Head>Status</Table.Head>
              <Table.Head>Edit</Table.Head>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {filtered.map((skill) => (
              <Table.Row key={skill.id}>
                <Table.Cell>
                  <p className="font-mono text-xs font-semibold">{skill.slug}</p>
                  <p className="text-xs text-neutral-700">{skill.translations.en.title}</p>
                  <p className="text-xs text-neutral-500">{skill.translations.zh.title}</p>
                </Table.Cell>
                <Table.Cell>
                  <Badge variant="info">{skill.category}</Badge>
                </Table.Cell>
                <Table.Cell className="font-mono text-xs">v{skill.version}</Table.Cell>
                <Table.Cell>{skill.playgroundCostMana}</Table.Cell>
                <Table.Cell>
                  <Badge variant={skill.status === 'published' ? 'success' : 'warning'}>
                    {skill.status}
                  </Badge>
                </Table.Cell>
                <Table.Cell>
                  <Link to="/admin/skills/$slug" params={{ slug: skill.slug }}>
                    <Button variant="secondary" size="sm" icon={<PencilSimpleIcon size={14} />}>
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
  );
}
