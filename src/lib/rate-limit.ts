// ============================================================================
// SERVER-SIDE SLIDING WINDOW RATE LIMITER
// Protects login sync, Player UID lookup, order tracking, and checkout APIs
// ============================================================================

interface RateLimitBucket {
  timestamps: number[];
}

const store = new Map<string, RateLimitBucket>();

// Periodic cleanup to avoid unbounded memory growth
function cleanupExpiredBuckets(now: number, maxWindowMs: number) {
  if (store.size < 2000) return;
  for (const [key, bucket] of store.entries()) {
    const valid = bucket.timestamps.filter((t) => now - t < maxWindowMs);
    if (valid.length === 0) {
      store.delete(key);
    } else {
      bucket.timestamps = valid;
    }
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  identifier: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  cleanupExpiredBuckets(now, Math.max(windowMs, 300_000));

  const existing = store.get(identifier) ?? { timestamps: [] };
  const validTimestamps = existing.timestamps.filter((t) => now - t < windowMs);

  if (validTimestamps.length >= limit) {
    const oldest = validTimestamps[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    store.set(identifier, { timestamps: validTimestamps });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  validTimestamps.push(now);
  store.set(identifier, { timestamps: validTimestamps });

  return {
    allowed: true,
    remaining: Math.max(0, limit - validTimestamps.length),
    retryAfterSeconds: 0,
  };
}

export function getClientIp(request: Request): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    return xff.split(',')[0]?.trim() || '127.0.0.1';
  }
  return request.headers.get('x-real-ip') || '127.0.0.1';
}
