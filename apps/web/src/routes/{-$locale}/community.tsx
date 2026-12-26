import { createFileRoute } from '@tanstack/react-router';
import { Hub } from '../../components/community/hub.tsx';
export const Route = createFileRoute('/{-$locale}/community')({
  validateSearch: (raw: Record<string, unknown>) => {
    const params: Record<string, string> = {};
    for (const k of ['tab', 'slug', 'tool', 'request', 'work', 'offset', 'kind', 'show'])
      if (typeof raw[k] === 'string' || typeof raw[k] === 'number') params[k] = String(raw[k]);
    return params;
  },
  component: Page,
});
function Page() {
  const { locale } = Route.useParams();
  const params = Route.useSearch();
  return (
    <Hub key={JSON.stringify(params)} params={params} t={(zh, en) => (locale === 'zh' ? zh : en)} />
  );
}
