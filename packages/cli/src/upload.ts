import { openAsBlob } from 'node:fs';
import { basename } from 'node:path';
import { stderr, stdin } from 'node:process';
export async function readGrant() {
  if (!stdin.isTTY) {
    let grant = '';
    for await (const chunk of stdin) {
      grant += String(chunk);
      if (grant.includes('\n')) break;
    }
    return grant.trim();
  }
  stderr.write('Upload grant (hidden): ');
  stdin.setRawMode(true);
  let value = '';
  try {
    for await (const chunk of stdin) {
      for (const c of String(chunk)) {
        if (c === '\r' || c === '\n') return value.trim();
        if (c === '\x03') throw new Error('Cancelled');
        value = c === '\x7f' ? value.slice(0, -1) : value + c;
      }
    }
  } finally {
    stdin.setRawMode(false);
    stderr.write('\n');
  }
  return value.trim();
}
export async function uploadFiles(args: string[], token: string, send: typeof fetch = fetch) {
  const [id, ...files] = args;
  if (!id || !/^[-\w]+$/.test(id) || !token || !files.length)
    throw new Error('Usage: aigameskills upload <id> [--preview file] [--original file ...]');
  const form = new FormData();
  let role = 'original';
  for (const path of files) {
    if (path === '--preview' || path === '--original') {
      role = path.slice(2);
      continue;
    }
    form.append(role, await openAsBlob(path), basename(path));
  }
  const base = (process.env.AGS_API_BASE ?? 'https://aigameskills.com/api/v1').replace(/\/+$/, '');
  const url = new URL(`${base}/community/uploads/${id}`);
  if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname))
    throw new Error('HTTPS required');
  const result = await send(url, {
    method: 'POST',
    redirect: 'error',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!result.ok)
    throw new Error(
      `Upload failed (HTTP ${result.status}). Check the file list and request a new grant.`,
    );
  console.log('Uploaded. Return to MCP to review and confirm.', id);
}
