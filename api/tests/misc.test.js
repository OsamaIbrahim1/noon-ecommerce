import { describe, it, expect } from "vitest";
import { api } from "./helpers.js";
import Coupon from "../DB/models/coupon.model.js";
import { expireCoupons } from "../src/utils/crons.js";
import { openApiSpec } from "../src/docs/openapi.js";
import mongoose from "mongoose";

describe("platform", () => {
  it("answers the health check", async () => {
    const res = await api().get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("serves the OpenAPI spec and Swagger UI", async () => {
    const json = await api().get("/docs.json");
    expect(json.status).toBe(200);
    expect(json.body.paths["/auth/signin"].post).toBeTruthy();
    expect(Object.keys(json.body.paths).length).toBeGreaterThan(40);

    const ui = await api().get("/docs/");
    expect(ui.status).toBe(200);
    expect(ui.text).toContain("swagger");
  });

  it("documents every operation with a tag and a summary", () => {
    for (const [path, methods] of Object.entries(openApiSpec.paths)) {
      for (const [method, op] of Object.entries(methods)) {
        expect(op.tags?.length, `${method} ${path} tag`).toBeGreaterThan(0);
        expect(op.summary, `${method} ${path} summary`).toBeTruthy();
      }
    }
  });

  it("returns JSON 404 for unknown routes", async () => {
    const res = await api().get("/nope");
    expect(res.status).toBe(404);
  });

  it("sends security headers", async () => {
    const res = await api().get("/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("expires coupons whose end date has passed", async () => {
    const oid = new mongoose.Types.ObjectId();
    const base = { couponAmount: 10, isPercentage: true, fromDate: "2020-01-01T00:00:00.000Z", addedBy: oid };
    await Coupon.create({ ...base, couponCode: "old", toDate: "2020-02-01T00:00:00.000Z" });
    await Coupon.create({ ...base, couponCode: "live", toDate: "2999-01-01T00:00:00.000Z" });

    expect(await expireCoupons()).toBe(1);
    expect((await Coupon.findOne({ couponCode: "old" })).couponStatus).toBe("expired");
    expect((await Coupon.findOne({ couponCode: "live" })).couponStatus).toBe("valid");
  });
});
