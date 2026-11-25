const KEY_PREFIX_TAG = 'ags_live_';

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, '0');
  }
  return out;
}

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return bytesToHex(new Uint8Array(digest));
}

export interface GeneratedApiKey {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
}

export async function generateApiKeyPair(): Promise<GeneratedApiKey> {
  const randomBytes = new Uint8Array(20);
  crypto.getRandomValues(randomBytes);
  const tokenSecret = bytesToHex(randomBytes);
  const rawKey = `${KEY_PREFIX_TAG}${tokenSecret}`;
  const keyPrefix = `${KEY_PREFIX_TAG}${tokenSecret.slice(0, 6)}...`;
  const keyHash = await sha256Hex(rawKey);
  return { rawKey, keyPrefix, keyHash };
}

export interface AuthenticatedCaller {
  userId: string;
  apiKeyId: string | null;
}

export async function authenticateBearerApiKey(
  d1: D1Database,
  authorizationHeader: string | null,
  nowMs = Date.now(),
): Promise<AuthenticatedCaller | null> {
  if (!authorizationHeader?.startsWith('Bearer ')) {
    return null;
  }
  const rawToken = authorizationHeader.slice(7).trim();
  if (!rawToken.startsWith(KEY_PREFIX_TAG)) {
    return null;
  }

  const keyHash = await sha256Hex(rawToken);
  const row = await d1
    .prepare(
      `SELECT id, user_id
       FROM api_keys
       WHERE key_hash = ? AND revoked_at IS NULL`,
    )
    .bind(keyHash)
    .first<{ id: string; user_id: string }>();

  if (!row) {
    return null;
  }

  await d1.prepare('UPDATE api_keys SET last_used_at = ? WHERE id = ?').bind(nowMs, row.id).run();

  return {
    userId: row.user_id,
    apiKeyId: row.id,
  };
}

export async function createUserApiKey(
  d1: D1Database,
  userId: string,
  name: string,
  nowMs = Date.now(),
): Promise<{ id: string; rawKey: string; keyPrefix: string; name: string; createdAt: number }> {
  const pair = await generateApiKeyPair();
  const id = `key_${crypto.randomUUID()}`;
  const cleanName = name.trim() || 'Default Agent Key';

  await d1
    .prepare(
      `INSERT INTO api_keys (id, user_id, name, key_prefix, key_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, userId, cleanName, pair.keyPrefix, pair.keyHash, nowMs)
    .run();

  return {
    id,
    rawKey: pair.rawKey,
    keyPrefix: pair.keyPrefix,
    name: cleanName,
    createdAt: nowMs,
  };
}

export async function revokeUserApiKey(
  d1: D1Database,
  userId: string,
  keyId: string,
  nowMs = Date.now(),
): Promise<boolean> {
  const res = await d1
    .prepare(
      'UPDATE api_keys SET revoked_at = ? WHERE id = ? AND user_id = ? AND revoked_at IS NULL',
    )
    .bind(nowMs, keyId, userId)
    .run();
  return (res.meta.changes ?? 0) > 0;
}
