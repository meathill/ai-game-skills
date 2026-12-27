export function readPlaygroundReturn(path: string | null) {
  return path && /^\/(zh\/)?skills\/[a-z0-9]+(-[a-z0-9]+)*$/.test(path) ? path : null;
}

export function readDraft(
  storage: { getItem(key: string): string | null },
  slug: string,
  fallback: string,
) {
  return storage.getItem('playground:' + slug) ?? fallback;
}
