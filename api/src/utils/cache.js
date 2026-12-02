// Read-through cache. Uses Redis when REDIS_URL is set (shared by every API instance) and an
// in-memory Map otherwise, so the app behaves the same with or without Redis.
import { logger } from "./logger.js";
import { inc } from "./metrics.js";

const memory = new Map(); // key -> { value, expires }
let redis = null;
let redisTried = false;

const getRedis = async () => {
  if (redis || redisTried || !process.env.REDIS_URL) return redis;
  redisTried = true;
  try {
    const { default: Redis } = await import("ioredis");
    const client = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 1, lazyConnect: false });
    client.on("error", (err) => logger.warn("redis error", { error: err.message }));
    redis = client;
    logger.info("cache using redis");
  } catch (err) {
    logger.warn("REDIS_URL is set but ioredis could not be loaded; using in-memory cache", { error: err.message });
  }
  return redis;
};

const ttlDefault = () => Number(process.env.CACHE_TTL_SECONDS) || 60;
const enabled = () => process.env.CACHE_DISABLED !== "true";
const PREFIX = "noon:";

export const cache = {
  async get(key) {
    const r = await getRedis();
    if (r) {
      try {
        const raw = await r.get(PREFIX + key);
        return raw == null ? undefined : JSON.parse(raw);
      } catch (err) {
        logger.warn("cache get failed", { error: err.message });
        return undefined;
      }
    }
    const hit = memory.get(key);
    if (!hit) return undefined;
    if (hit.expires < Date.now()) { memory.delete(key); return undefined; }
    return hit.value;
  },

  async set(key, value, ttl = ttlDefault()) {
    const r = await getRedis();
    if (r) {
      try { await r.set(PREFIX + key, JSON.stringify(value), "EX", ttl); } catch (err) { logger.warn("cache set failed", { error: err.message }); }
      return;
    }
    memory.set(key, { value, expires: Date.now() + ttl * 1000 });
  },

  // Removes every key that starts with the prefix.
  async invalidate(prefix) {
    const r = await getRedis();
    if (r) {
      try {
        let cursor = "0";
        do {
          const [next, keys] = await r.scan(cursor, "MATCH", `${PREFIX}${prefix}*`, "COUNT", 100);
          cursor = next;
          if (keys.length) await r.del(...keys);
        } while (cursor !== "0");
      } catch (err) {
        logger.warn("cache invalidate failed", { error: err.message });
      }
    }
    for (const key of memory.keys()) if (key.startsWith(prefix)) memory.delete(key);
  },

  // wrap("catalog:products", 60, () => Product.find().lean())
  async wrap(key, ttl, loader) {
    if (!enabled()) return loader();
    const cached = await this.get(key);
    if (cached !== undefined) { inc("cache_requests_total", { result: "hit" }); return cached; }
    inc("cache_requests_total", { result: "miss" });
    const value = await loader();
    await this.set(key, value, ttl);
    return value;
  },

  clearMemory() { memory.clear(); },
};

export default cache;
