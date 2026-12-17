# ScaleLab — System Design Demo (URL Shortener at Scale)
Working implementation of the classic system-design interview system:
## Components
- LRU cache (O(1), bounded memory) in front of the store — read-heavy path
- Token-bucket rate limiter per client (burst-friendly fairness)
- Consistent hash ring with virtual nodes for sharding (minimal key movement on scale-out)
- Base62 short codes, idempotent create (same URL -> same code)
- Click analytics + cache hit-rate stats
## Architecture
Client -> Rate Limiter -> API -> LRU Cache -> Sharded Store (hash ring)
Writes are idempotent; reads hit cache first; shards scale horizontally.
## Run
npm start        # http://localhost:4174  (POST /api/shorten, GET /r/:code, GET /api/stats/:code)
npm test
