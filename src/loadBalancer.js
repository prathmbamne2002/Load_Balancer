/**
 * Load Balancer – Core
 * Ties together: consistent hashing, health checks, rate limiting, and metrics.
 */

const { resolveNode, markNodeUnhealthy, getAllNodes } = require("./nodeRegistry");
const { isRateLimited, recordRateLimited } = require("./rateLimiter");
const { recordRequest } = require("./metrics");

// ─── Original helpers (kept as-is per assignment) ────────────────────────────

function generateRandomIP() {
  return Array.from({ length: 4 }, () => Math.floor(Math.random() * 256)).join(".");
}

function identifyNode(ip, selectedNode) {
  console.log(`Incoming IP: ${ip} → Routed to: ${selectedNode}`);
}

// ─── Redesigned Load Balancer ─────────────────────────────────────────────────

/**
 * LoadBalancer(ip)
 *
 * Replaces the original random-selection strategy with consistent hashing.
 * The same IP will always land on the same node (unless that node goes offline).
 *
 * Returns: { node, rateLimited, error }
 */
function LoadBalancer(ip) {
  // 1. Rate-limit check
  const rl = isRateLimited(ip);
  if (rl.limited) {
    recordRateLimited();
    console.warn(`[RateLimit] IP ${ip} has exceeded ${rl.limit} req/min. Request dropped.`);
    return { node: null, rateLimited: true, error: null };
  }

  // 2. Resolve node via consistent hash ring
  const start = Date.now();
  const nodeObj = resolveNode(ip);

  if (!nodeObj) {
    console.error(`[LoadBalancer] No available nodes to route ${ip}.`);
    return { node: null, rateLimited: false, error: "No available nodes" };
  }

  const latency = Date.now() - start;

  // 3. Log (original identifyNode preserved)
  identifyNode(ip, nodeObj.name);

  // 4. Record metrics
  recordRequest(nodeObj.name, latency);

  return { node: nodeObj.name, rateLimited: false, error: null };
}

// ─── Simulation helper (original kept, now uses new LoadBalancer) ─────────────

function simulateTraffic(requestCount = 10) {
  console.log(`\n${"─".repeat(50)}`);
  console.log(`Simulating ${requestCount} requests...\n`);
  const results = [];
  for (let i = 0; i < requestCount; i++) {
    const ip = generateRandomIP();
    const result = LoadBalancer(ip);
    results.push({ ip, ...result });
  }
  console.log(`${"─".repeat(50)}\n`);
  return results;
}

module.exports = { LoadBalancer, simulateTraffic, generateRandomIP };
