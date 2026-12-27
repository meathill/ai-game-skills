export function readPlaygroundReturn(path: string | null) {
  return path && /^\/(zh\/)?skills\/[a-z0-9]+(-[a-z0-9]+)*$/.test(path) ? path : null;
}
