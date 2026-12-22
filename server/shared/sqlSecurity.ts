const SAFE_SQL_IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/;
const SAFE_ENTITY_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/;

export function assertSafeSqlIdentifier(
  identifier: string,
  allowlist?: ReadonlySet<string>,
): string {
  if (typeof identifier !== 'string' || !SAFE_SQL_IDENTIFIER_RE.test(identifier)) {
    throw new Error(`Unsafe SQL identifier rejected: ${String(identifier)}`);
  }
  if (allowlist && !allowlist.has(identifier)) {
    throw new Error(`Disallowed SQL table identifier: ${identifier}`);
  }
  return identifier;
}

export function assertSafeEntityId(value: unknown, maxLen = 96): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > maxLen || !SAFE_ENTITY_ID_RE.test(trimmed)) {
    return '';
  }
  return trimmed;
}
