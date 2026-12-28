import { Badge, Banner, Button, Surface } from '@cloudflare/kumo';
import {
  ArrowSquareOutIcon,
  ChartBarIcon,
  GameControllerIcon,
  PlusIcon,
  ShieldCheckIcon,
  StackIcon,
  UsersIcon,
} from '@phosphor-icons/react';
import { createFileRoute, Link, Outlet } from '@tanstack/react-router';
import { getAdminIdentityFn } from '../../server/functions/admin-fns.ts';
import adminKumoCss from '../../styles/admin-kumo.css?url';

export const Route = createFileRoute('/admin')({
  head: () => ({
    meta: [
      { title: 'Admin CMS · AI Game Skills (Zero Trust)' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
    links: [{ rel: 'stylesheet', href: adminKumoCss }],
  }),
  loader: async () => getAdminIdentityFn(),
  component: AdminLayoutShell,
});

function AdminLayoutShell() {
  const admin = Route.useLoaderData();

  return (
    <div className="ags-admin-shell bg-neutral-50 text-neutral-900">
      {admin.isDevBypass && (
        <Banner
          variant="alert"
          icon={<ShieldCheckIcon size={18} weight="fill" />}
          title="Local Development Zero Trust Bypass Active"
          description="Requests from localhost are permitted because AGS_ALLOW_DEV_ADMIN=true. Production enforces Cloudflare Access JWT verification."
        />
      )}

      <div className="ags-admin-grid mx-auto max-w-7xl">
        <Surface
          as="aside"
          className="border-b border-neutral-200 bg-white p-5 lg:border-b-0 lg:border-r space-y-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <GameControllerIcon size={24} weight="duotone" />
              <div>
                <p className="text-sm font-bold leading-tight">AI Game Skills</p>
                <p className="text-xs text-neutral-500">CMS &amp; Operations</p>
              </div>
            </div>
            <Badge variant="teal">Zero Trust</Badge>
          </div>

          <div className="rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs">
            <p className="text-neutral-500">Authenticated Identity</p>
            <p className="font-mono font-medium truncate mt-0.5">{admin.email}</p>
          </div>

          <nav className="space-y-1.5 text-sm">
            <Link
              to="/admin"
              activeOptions={{ exact: true }}
              activeProps={{ className: 'bg-neutral-900 text-white font-semibold' }}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 hover:bg-neutral-100"
            >
              <ChartBarIcon size={18} />
              <span>Overview &amp; Telemetry</span>
            </Link>

            <Link
              to="/admin/skills"
              activeProps={{ className: 'bg-neutral-900 text-white font-semibold' }}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 hover:bg-neutral-100"
            >
              <StackIcon size={18} />
              <span>Skills Catalog CMS</span>
            </Link>

            <Link
              to="/admin/users"
              activeProps={{ className: 'bg-neutral-900 text-white font-semibold' }}
              className="flex items-center gap-2.5 rounded-md px-3 py-2 hover:bg-neutral-100"
            >
              <UsersIcon size={18} />
              <span>Users &amp; Mana Wallets</span>
            </Link>
            <a className="block px-3 py-2" href="/admin/disputes">
              争议裁决 · Disputes
            </a>
          </nav>

          <div className="pt-4 border-t border-neutral-200 space-y-2">
            <Link to="/admin/skills/$slug" params={{ slug: 'new' }} className="block">
              <Button variant="primary" className="w-full" icon={<PlusIcon size={16} />}>
                New Game Skill
              </Button>
            </Link>
            <Link to="/{-$locale}" params={{ locale: undefined }} className="block">
              <Button variant="outline" className="w-full" icon={<ArrowSquareOutIcon size={16} />}>
                Open Pixel Storefront
              </Button>
            </Link>
          </div>
        </Surface>

        <main className="p-6 sm:p-8 min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
