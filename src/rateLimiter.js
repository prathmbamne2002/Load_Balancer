/**
 * In-memory Rate Limiter (sliding window per IP)
 * Limits each IP to `MAX_REQUESTS` requests within `WINDOW_MS`.
 */

const WINDOW_MS = 60_000;  // 1 minute
const MAX_REQUESTS = 20;   // max requests per IP per window

const ipWindows = new Map(); // ip → [timestamp, ...]

function isRateLimited(ip) {
  const now = Date.now();
  const windowStart = now - WINDOW_MS;

  // Get or create request-timestamp array for this IP
  if (!ipWindows.has(ip)) ipWindows.set(ip, []);
  const timestamps = ipWindows.get(ip);

  // Drop timestamps outside the current window
  while (timestamps.length > 0 && timestamps[0] < windowStart) {
    timestamps.shift();
  }

  if (timestamps.length >= MAX_REQUESTS) {
    return { limited: true, count: timestamps.length, limit: MAX_REQUESTS };
  }

  timestamps.push(now);
  return { limited: false, count: timestamps.length, limit: MAX_REQUESTS };
}

function getRateLimitStats() {
  const stats = {};
  for (const [ip, ts] of ipWindows.entries()) {
    const windowStart = Date.now() - WINDOW_MS;
    const active = ts.filter((t) => t >= windowStart);
    if (active.length > 0) stats[ip] = { requests: active.length, limit: MAX_REQUESTS };
  }
  return stats;
}

module.exports = { isRateLimited, getRateLimitStats, WINDOW_MS, MAX_REQUESTS };
