import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { api, authed, createUser, createProduct } from "./helpers.js";
import cache from "../src/utils/cache.js";
import { resetMetrics } from "../src/utils/metrics.js";
import { redact } from "../src/utils/logger.js";

describe("observability", () => {
  it("returns a request id and honours an incoming one", async () => {
    const res = await api().get("/health");
    expect(res.headers["x-request-id"]).toBeTruthy();
    const echoed = await api().get("/health").set("x-request-id", "trace-123");
    expect(echoed.headers["x-request-id"]).toBe("trace-123");
  });

  it("reports readiness from the database connection", async () => {
    const res = await api().get("/health/ready");
    expect(res.status).toBe(200);
    expect(res.body.db).toBe("up");
  });

  it("exposes Prometheus metrics with route patterns, not raw URLs", async () => {
    resetMetrics();
    await api().get("/product/getProductById/507f1f77bcf86cd799439011");
    const res = await api().get("/metrics");
    expect(res.status).toBe(200);
    expect(res.text).toContain("http_requests_total");
    expect(res.text).toContain('route="/product/getProductById/:productId"');
    expect(res.text).not.toContain("507f1f77bcf86cd799439011");
  });

  it("protects /metrics with a token when one is configured", async () => {
    process.env.METRICS_TOKEN = "scrape-me";
    try {
      expect((await api().get("/metrics")).status).toBe(401);
      expect((await api().get("/metrics").set("Authorization", "Bearer scrape-me")).status).toBe(200);
    } finally {
      delete process.env.METRICS_TOKEN;
    }
  });

  it("redacts secrets from log fields", () => {
    expect(redact({ password: "x", headers: { accesstoken: "y" }, ok: 1 })).toEqual({
      password: "[redacted]",
      headers: { accesstoken: "[redacted]" },
      ok: 1,
    });
  });
});

describe("catalogue cache", () => {
  beforeEach(() => {
    process.env.CACHE_DISABLED = "false";
    cache.clearMemory();
  });
  afterEach(() => {
    process.env.CACHE_DISABLED = "true";
  });

  it("serves the product list from cache and clears it after a successful write", async () => {
    const admin = await createUser("superadmin");
    const product = await createProduct({ title: "Cached phone" });

    const first = await api().get("/product/getProduct");
    expect(first.body.data).toHaveLength(1);

    // written straight to the DB: the cached answer is still served
    await createProduct({ title: "Second" });
    const second = await api().get("/product/getProduct");
    expect(second.body.data).toHaveLength(1);

    // any successful write through the API clears it
    const upd = await api().put("/product/updateProduct").query({ productId: product._id.toString() }).send({ stock: 9 }).set(authed(admin));
    expect(upd.status).toBe(200);
    await new Promise((r) => setTimeout(r, 50)); // invalidation runs on the response "finish" event
    const third = await api().get("/product/getProduct");
    expect(third.body.data).toHaveLength(2);
  });

  it("does not clear the cache after a failed write", async () => {
    const admin = await createUser("superadmin");
    await createProduct();
    await api().get("/product/getProduct");
    await createProduct({ title: "Hidden" });
    const bad = await api().put("/product/updateProduct").query({ productId: "507f1f77bcf86cd799439011" }).send({ stock: 1 }).set(authed(admin));
    expect(bad.status).toBe(404);
    await new Promise((r) => setTimeout(r, 50));
    expect((await api().get("/product/getProduct")).body.data).toHaveLength(1);
  });
});
