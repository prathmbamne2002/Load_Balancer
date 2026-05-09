/**
 * Entry Point – starts the Express server and seeds default nodes.
 */

const app = require("./src/app");
const { registerNode } = require("./src/nodeRegistry");
const { simulateTraffic } = require("./src/loadBalancer");

const PORT = process.env.PORT || 3000;

// ── Seed default nodes (matching the original assignment) ────────────────────
// weight determines how many virtual nodes the server gets on the ring
// (higher weight = more traffic directed its way)
registerNode("Node-A", "http://node-a:8001", 1);
registerNode("Node-B", "http://node-b:8002", 2); // Node-B handles 2× traffic
registerNode("Node-C", "http://node-c:8003", 1);

console.log("✅  Registered nodes: Node-A (weight 1), Node-B (weight 2), Node-C (weight 1)\n");

// ── Run the original simulation on startup (assignment requirement) ───────────
simulateTraffic(10);

// ── Start server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀  Load Balancer running at http://localhost:${PORT}`);
  console.log(`\nAvailable endpoints:`);
  console.log(`  POST   /route              – Route a specific IP`);
  console.log(`  POST   /simulate           – Simulate N random requests`);
  console.log(`  GET    /nodes              – List all nodes`);
  console.log(`  POST   /nodes              – Register a new node`);
  console.log(`  DELETE /nodes/:name        – Remove a node`);
  console.log(`  PATCH  /nodes/:name/health – Set node health`);
  console.log(`  GET    /metrics            – View metrics dashboard`);
  console.log(`  POST   /metrics/reset      – Reset metrics`);
  console.log(`  GET    /health             – Server health\n`);
});
