/**
 * API key checks for the pilot salary API. Server only (node:crypto).
 * SALARY_API_KEYS holds SHA-256 hex hashes, never raw keys.
 */

import { createHash, timingSafeEqual } from "node:crypto";

const HASH_PATTERN = /^[0-9a-f]{64}$/;
export const MAX_API_KEY_LENGTH = 256;

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key, "utf8").digest("hex");
}

/** Comma-separated list. Entries that are not SHA-256 hex are ignored. */
export function parseKeyHashes(env: string | undefined): string[] {
  return (env ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter((h) => HASH_PATTERN.test(h));
}

export function readBearerToken(authorization: string | null): string | null {
  const match = /^Bearer +([^\s]+) *$/i.exec(authorization ?? "");
  return match && match[1].length <= MAX_API_KEY_LENGTH ? match[1] : null;
}

/** Returns the matching configured hash, comparing against every entry in constant time. */
export function matchApiKey(token: string | null, hashes: readonly string[]): string | null {
  if (!token) return null;
  const candidate = Buffer.from(hashApiKey(token), "hex");
  let matched: string | null = null;
  for (const hash of hashes) {
    if (timingSafeEqual(candidate, Buffer.from(hash, "hex"))) matched = hash;
  }
  return matched;
}
