import { BETTER_AUTH_SECRET } from "$app/env/private";
import type { RequestEvent } from "@sveltejs/kit";

export interface RateLimitOptions {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

interface BucketEntry {
  timestamps: number[];
  expiresAt: number;
}

const MAX_BUCKET_KEYS = 50_000;
const PRUNE_INTERVAL_MS = 60_000;

const buckets = new Map<string, BucketEntry>();
let lastPruneAt = Date.now();

function pruneExpired(now: number): void {
  if (now - lastPruneAt < PRUNE_INTERVAL_MS && buckets.size < MAX_BUCKET_KEYS) {
    return;
  }

  for (const [key, entry] of buckets) {
    if (entry.expiresAt <= now) {
      buckets.delete(key);
    }
  }

  // If still over capacity under heavy load, evict oldest entries (Map preserves insertion order)
  if (buckets.size >= MAX_BUCKET_KEYS) {
    const excess = buckets.size - Math.floor(MAX_BUCKET_KEYS * 0.8);
    let removed = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }

  lastPruneAt = now;
}

export function checkRateLimit(key: string, options: RateLimitOptions): RateLimitResult {
  const now = Date.now();
  pruneExpired(now);

  const windowStart = now - options.windowMs;
  const existing = buckets.get(key);
  const recent = existing ? existing.timestamps.filter((ts) => ts > windowStart) : [];

  if (recent.length >= options.limit) {
    const oldestInWindow = recent[0] ?? now;
    const resetAt = oldestInWindow + options.windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));

    buckets.set(key, {
      timestamps: recent,
      expiresAt: resetAt
    });

    return {
      allowed: false,
      remaining: 0,
      resetAt,
      retryAfterSeconds
    };
  }

  recent.push(now);
  const resetAt = (recent[0] ?? now) + options.windowMs;

  buckets.set(key, {
    timestamps: recent,
    expiresAt: resetAt
  });

  return {
    allowed: true,
    remaining: Math.max(0, options.limit - recent.length),
    resetAt,
    retryAfterSeconds: 0
  };
}

export function getClientIp(event: RequestEvent): string {
  try {
    return event.getClientAddress() || "unknown";
  } catch {
    return "unknown";
  }
}

export function hashIdentifier(raw: string): string {
  const hasher = new Bun.CryptoHasher("sha256", BETTER_AUTH_SECRET);
  hasher.update(raw);
  return hasher.digest("hex");
}
