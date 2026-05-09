/**
 * Consistent Hashing
 * Ensures the same IP always maps to the same node,
 * even when nodes are added or removed.
 *
 * How it works:
 * - Each node is placed at multiple positions (virtual nodes) on a "hash ring" (0 – 2^32).
 * - An incoming IP is hashed to a position on the ring.
 * - The request is routed to the first node clockwise from that position.
 * - Adding/removing a node only affects the IPs that sit between it and its predecessor.
 */

const VIRTUAL_NODES = 100; // replicas per node on the ring

// Simple 32-bit FNV-1a hash — fast, deterministic, good distribution
function fnv1a(str) {
  let hash = 2166136261; // FNV offset basis
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = (hash * 16777619) >>> 0; // FNV prime, keep 32-bit unsigned
  }
  return hash;
}

class ConsistentHashRing {
  constructor() {
    this.ring = new Map(); // position → nodeName
    this.sortedKeys = [];  // sorted ring positions
  }

  // Add a node (with its weight-scaled virtual-node count)
  addNode(nodeName, weight = 1) {
    const vnodes = VIRTUAL_NODES * weight;
    for (let i = 0; i < vnodes; i++) {
      const key = fnv1a(`${nodeName}:vnode-${i}`);
      this.ring.set(key, nodeName);
    }
    this._rebuildSortedKeys();
  }

  // Remove a node from the ring
  removeNode(nodeName, weight = 1) {
    const vnodes = VIRTUAL_NODES * weight;
    for (let i = 0; i < vnodes; i++) {
      const key = fnv1a(`${nodeName}:vnode-${i}`);
      this.ring.delete(key);
    }
    this._rebuildSortedKeys();
  }

  // Route an IP to a node
  getNode(ip) {
    if (this.sortedKeys.length === 0) return null;

    const hash = fnv1a(ip);

    // Binary search: find the first ring position >= hash
    let lo = 0, hi = this.sortedKeys.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.sortedKeys[mid] < hash) lo = mid + 1;
      else hi = mid;
    }

    // Wrap around: if hash is beyond the last position, use the first node
    const pos = this.sortedKeys[lo] >= hash ? this.sortedKeys[lo] : this.sortedKeys[0];
    return this.ring.get(pos);
  }

  _rebuildSortedKeys() {
    this.sortedKeys = [...this.ring.keys()].sort((a, b) => a - b);
  }
}

module.exports = { ConsistentHashRing };
