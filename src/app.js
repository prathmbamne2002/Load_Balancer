/**
 * Express Application
 * Routes:
 *   POST /route            – Route a specific IP through the load balancer
 *   POST /simulate         – Simulate N random requests
 *   GET  /nodes            – List all registered nodes
 *   POST /nodes            – Register a new node
 *   DELETE /nodes/:name    – Remove a node
 *   PATCH /nodes/:name/health – Manually set node health (healthy/unhealthy)
 *   GET  /metrics          – View request distribution stats
 *   POST /metrics/reset    – Reset all metrics
 */

const express = require("express");
const { LoadBalancer, simulateTraffic } = require("./loadBalancer");
const { registerNode, removeNode, getAllNodes, markNodeHealthy, markNodeUnhealthy } = require("./nodeRegistry");
const { getMetrics, resetMetrics } = require("./metrics");
const { getRateLimitStats } = require("./rateLimiter");

const app = express();
app.use(express.json());

// ── Simple request logger ────────────────────────────────────────────────────
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ── Route a single IP ────────────────────────────────────────────────────────
app.post("/route", (req, res) => {
  const { ip } = req.body;
  if (!ip) return res.status(400).json({ error: "ip is required in request body." });

  const result = LoadBalancer(ip);

  if (result.rateLimited) {
    return res.status(429).json({ error: "Rate limit exceeded. Try again later.", ip });
  }
  if (result.error) {
    return res.status(503).json({ error: result.error, ip });
  }

  return res.json({ ip, routedTo: result.node, message: `Request from ${ip} routed to ${result.node}` });
});

// ── Simulate random traffic ──────────────────────────────────────────────────
app.post("/simulate", (req, res) => {
  const count = parseInt(req.body.count) || 10;
  if (count < 1 || count > 500) {
    return res.status(400).json({ error: "count must be between 1 and 500." });
  }
  const results = simulateTraffic(count);
  return res.json({ simulated: count, results });
});

// ── List nodes ───────────────────────────────────────────────────────────────
app.get("/nodes", (req, res) => {
  return res.json({ nodes: getAllNodes() });
});

// ── Register a new node ──────────────────────────────────────────────────────
app.post("/nodes", (req, res) => {
  const { name, url, weight } = req.body;
  if (!name) return res.status(400).json({ error: "name is required." });

  const w = parseInt(weight) || 1;
  if (w < 1 || w > 10) return res.status(400).json({ error: "weight must be between 1 and 10." });

  const result = registerNode(name, url || null, w);
  if (!result.success) return res.status(409).json({ error: result.message });

  return res.status(201).json({ message: `Node "${name}" registered.`, node: result.node });
});

// ── Remove a node ────────────────────────────────────────────────────────────
app.delete("/nodes/:name", (req, res) => {
  const result = removeNode(req.params.name);
  if (!result.success) return res.status(404).json({ error: result.message });
  return res.json({ message: result.message });
});

// ── Manually set node health ─────────────────────────────────────────────────
app.patch("/nodes/:name/health", (req, res) => {
  const { name } = req.params;
  const { healthy } = req.body;

  if (typeof healthy !== "boolean") {
    return res.status(400).json({ error: "healthy (boolean) is required." });
  }

  if (healthy) markNodeHealthy(name);
  else markNodeUnhealthy(name), markNodeUnhealthy(name), markNodeUnhealthy(name); // trigger 3 failures

  const nodes = getAllNodes();
  const node = nodes.find((n) => n.name === name);
  if (!node) return res.status(404).json({ error: `Node "${name}" not found.` });

  return res.json({ message: `Node "${name}" marked ${healthy ? "HEALTHY" : "UNHEALTHY"}.`, node });
});

// ── Metrics dashboard ────────────────────────────────────────────────────────
app.get("/metrics", (req, res) => {
  return res.json({ metrics: getMetrics(), rateLimitStats: getRateLimitStats() });
});

app.post("/metrics/reset", (req, res) => {
  resetMetrics();
  return res.json({ message: "Metrics reset." });
});

// ── Health check ─────────────────────────────────────────────────────────────
app.get("/health", (req, res) => {
  return res.json({ status: "ok", uptime: process.uptime() });
});

// ── 404 catch-all ────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found.` });
});

module.exports = app;
