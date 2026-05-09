/**
 * Node Registry
 * Manages the pool of backend nodes: registration, health status, weights.
 */

const { ConsistentHashRing } = require("./consistentHash");

const ring = new ConsistentHashRing();

// Each node: { name, url, weight, healthy, failCount, addedAt }
const nodeRegistry = new Map();

const MAX_FAIL_COUNT = 3; // mark unhealthy after this many consecutive failures

function registerNode(name, url = null, weight = 1) {
  if (nodeRegistry.has(name)) {
    return { success: false, message: `Node "${name}" already exists.` };
  }
  const node = { name, url, weight, healthy: true, failCount: 0, addedAt: new Date().toISOString() };
  nodeRegistry.set(name, node);
  ring.addNode(name, weight);
  return { success: true, node };
}

function removeNode(name) {
  const node = nodeRegistry.get(name);
  if (!node) return { success: false, message: `Node "${name}" not found.` };
  ring.removeNode(name, node.weight);
  nodeRegistry.delete(name);
  return { success: true, message: `Node "${name}" removed.` };
}

function markNodeHealthy(name) {
  const node = nodeRegistry.get(name);
  if (!node) return;
  if (!node.healthy) {
    node.healthy = true;
    node.failCount = 0;
    ring.addNode(name, node.weight); // re-add to ring
  }
}

function markNodeUnhealthy(name) {
  const node = nodeRegistry.get(name);
  if (!node) return;
  node.failCount += 1;
  if (node.failCount >= MAX_FAIL_COUNT && node.healthy) {
    node.healthy = false;
    ring.removeNode(name, node.weight); // remove from ring so traffic re-routes
    console.warn(`[HealthCheck] Node "${name}" marked UNHEALTHY after ${node.failCount} failures.`);
  }
}

function getAllNodes() {
  return [...nodeRegistry.values()];
}

function getHealthyNodes() {
  return getAllNodes().filter((n) => n.healthy);
}

function resolveNode(ip) {
  // Try consistent-hash ring (only contains healthy nodes)
  let name = ring.getNode(ip);

  // Fallback: if ring is empty (all nodes unhealthy), pick any node round-robin
  if (!name) {
    const all = getAllNodes();
    if (all.length === 0) return null;
    name = all[0].name;
  }

  return nodeRegistry.get(name) || null;
}

module.exports = { registerNode, removeNode, markNodeHealthy, markNodeUnhealthy, getAllNodes, getHealthyNodes, resolveNode };
