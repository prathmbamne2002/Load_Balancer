# Load Balancer — Node.js / Express

A production-style load balancer built with **Node.js + Express** that replaces naive random routing with **Consistent Hashing**, plus bonus features: health checks, weighted routing, a metrics dashboard, and rate limiting.

---

## Why Consistent Hashing?

With plain random selection, the same IP may hit a different node on every request. Consistent Hashing maps each IP to a fixed position on a virtual "ring", so:

- **Same IP → Same node**, always.
- Adding or removing a node only re-routes the IPs that were assigned to *that* node — everything else stays put.
- Weighted nodes get more virtual positions on the ring, so they naturally absorb more traffic.

---

## Project Structure

```
load-balancer/
├── index.js                 # Entry point — seeds nodes and starts the server
└── src/
    ├── app.js               # Express routes
    ├── loadBalancer.js      # Core LoadBalancer() function (redesigned)
    ├── consistentHash.js    # Consistent Hash Ring (FNV-1a, virtual nodes)
    ├── nodeRegistry.js      # Node pool — register, remove, health tracking
    ├── rateLimiter.js       # Sliding-window rate limiter (per IP)
    └── metrics.js           # Per-node request / latency / error metrics
```

---

## Setup & Run

### Prerequisites
- Node.js >= 16

### Install
```bash
git clone <your-repo-url>
cd load-balancer
npm install
```

### Start
```bash
node index.js
# or with auto-reload:
npx nodemon index.js
```

Server starts at **http://localhost:3000**

---

## API Reference

### Route a specific IP
```http
POST /route
Content-Type: application/json

{ "ip": "192.168.1.42" }
```
Response:
```json
{ "ip": "192.168.1.42", "routedTo": "Node-B", "message": "Request from 192.168.1.42 routed to Node-B" }
```

---

### Simulate random traffic
```http
POST /simulate
Content-Type: application/json

{ "count": 20 }
```

---

### List all nodes
```http
GET /nodes
```

---

### Register a new node
```http
POST /nodes
Content-Type: application/json

{ "name": "Node-D", "url": "http://node-d:8004", "weight": 2 }
```
- `weight` (1–10): higher weight = more traffic. Default: 1.

---

### Remove a node
```http
DELETE /nodes/Node-D
```

---

### Manually set node health
```http
PATCH /nodes/Node-A/health
Content-Type: application/json

{ "healthy": false }
```
Unhealthy nodes are removed from the ring; traffic re-routes automatically.

---

### Metrics dashboard
```http
GET /metrics
```
Response:
```json
{
  "metrics": {
    "totalRequests": 30,
    "rateLimited": 1,
    "routingErrors": 0,
    "nodes": {
      "Node-A": { "requests": 8,  "avgLatencyMs": 0.12, "errors": 0, "errorRate": "0%" },
      "Node-B": { "requests": 14, "avgLatencyMs": 0.09, "errors": 0, "errorRate": "0%" },
      "Node-C": { "requests": 8,  "avgLatencyMs": 0.11, "errors": 0, "errorRate": "0%" }
    }
  }
}
```
> Node-B gets ~2× traffic because it was registered with `weight: 2`.

---

### Reset metrics
```http
POST /metrics/reset
```

---

### Server health
```http
GET /health
```

---

## Rate Limiting

Each IP is limited to **20 requests per minute** (sliding window).  
Requests that exceed the limit return HTTP **429 Too Many Requests**.

---

## Consistent Hashing — Quick Explanation

```
Ring positions (0 → 2^32)
─────────────────────────────────────────────────────────
  Node-A × 100 virtual nodes  (weight 1)
  Node-B × 200 virtual nodes  (weight 2)  ← gets more ring space
  Node-C × 100 virtual nodes  (weight 1)

  IP "192.168.1.42"  →  hash(ip) = 2,847,234,891
                     →  find first ring position ≥ 2,847,234,891
                     →  Node-B
```

The same IP will always land on Node-B.  
If Node-B is removed, only IPs that mapped to Node-B are re-routed.

---

## Bonus Features Summary

| Feature | Implementation |
|---|---|
| Consistent Hashing | FNV-1a hash + virtual nodes |
| Health Checks | Auto-remove unhealthy nodes from ring |
| Weighted Routing | `weight` param → more virtual nodes on ring |
| Metrics Dashboard | `GET /metrics` — per-node requests, latency, error rate |
| Rate Limiting | Sliding window, 20 req/min per IP |
