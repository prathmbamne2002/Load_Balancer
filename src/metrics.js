/**
 * Metrics Collector
 * Tracks per-node request counts, latencies, and error rates.
 */

const metrics = {
  totalRequests: 0,
  rateLimited: 0,
  routingErrors: 0,
  nodes: {}, // nodeName → { requests, totalLatencyMs, errors }
};

function recordRequest(nodeName, latencyMs, isError = false) {
  metrics.totalRequests += 1;

  if (!metrics.nodes[nodeName]) {
    metrics.nodes[nodeName] = { requests: 0, totalLatencyMs: 0, errors: 0 };
  }

  const n = metrics.nodes[nodeName];
  n.requests += 1;
  n.totalLatencyMs += latencyMs;
  if (isError) {
    n.errors += 1;
    metrics.routingErrors += 1;
  }
}

function recordRateLimited() {
  metrics.rateLimited += 1;
}

function getMetrics() {
  const summary = {
    totalRequests: metrics.totalRequests,
    rateLimited: metrics.rateLimited,
    routingErrors: metrics.routingErrors,
    nodes: {},
  };

  for (const [name, data] of Object.entries(metrics.nodes)) {
    summary.nodes[name] = {
      requests: data.requests,
      avgLatencyMs: data.requests > 0 ? +(data.totalLatencyMs / data.requests).toFixed(2) : 0,
      errors: data.errors,
      errorRate: data.requests > 0 ? +((data.errors / data.requests) * 100).toFixed(1) + "%" : "0%",
    };
  }

  return summary;
}

function resetMetrics() {
  metrics.totalRequests = 0;
  metrics.rateLimited = 0;
  metrics.routingErrors = 0;
  metrics.nodes = {};
}

module.exports = { recordRequest, recordRateLimited, getMetrics, resetMetrics };
