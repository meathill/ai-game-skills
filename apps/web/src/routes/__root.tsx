import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import storefrontCss from '../styles/pixel-theme.css?url';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      {
        title: 'AI Game Skills · Curated AI Skills & Unified Proxy for Game Makers',
      },
      {
        name: 'description',
        content:
          'Open-source AI game development skills for sprite slicing, Wang tilesets, adaptive loop BGM, roguelike dungeons, combat balance, narrative graphs, and Godot 4 / Unity.',
      },
    ],
    links: [
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;600;800&family=Jersey+10&family=JetBrains+Mono:wght@400;600&family=Silkscreen:wght@400;700&display=swap',
      },
      { rel: 'stylesheet', href: storefrontCss },
    ],
    scripts: [
      {
        async: true,
        src: 'https://www.googletagmanager.com/gtm.js?id=GTM-TX6LSF2B',
      },
      {
        children:
          "window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date());",
      },
      {
        type: 'text/javascript',
        children:
          '(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "zj2ce48qic");',
      },
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  );
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
