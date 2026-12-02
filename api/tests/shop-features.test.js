import { describe, it, expect } from "vitest";
import mongoose from "mongoose";
import { api, authed, createUser, createProduct } from "./helpers.js";
import User from "../DB/models/user.model.js";

const oid = () => new mongoose.Types.ObjectId();

describe("product search", () => {
  async function seed() {
    const cat = oid(), sub = oid(), brandA = oid(), brandB = oid();
    await createProduct({ title: "Galaxy Phone", appliedPrice: 5000, basePrice: 5000, discount: 0, rate: 4.5, stock: 3, categoryId: cat, subCategoryId: sub, brandId: brandA });
    await createProduct({ title: "Galaxy Tablet", appliedPrice: 9000, basePrice: 10000, discount: 10, rate: 3.9, stock: 0, categoryId: cat, subCategoryId: sub, brandId: brandA });
    await createProduct({ title: "Budget Phone", appliedPrice: 2000, basePrice: 2000, discount: 0, rate: 4.8, stock: 9, categoryId: cat, subCategoryId: sub, brandId: brandB });
    await createProduct({ title: "Kettle", appliedPrice: 800, basePrice: 800, discount: 0, rate: 4.0, stock: 9, categoryId: oid(), subCategoryId: oid(), brandId: oid() });
    return { cat, sub, brandA, brandB };
  }
  const titles = (res) => res.body.data.map((p) => p.title);

  it("is public and paginates with totals", async () => {
    await seed();
    const res = await api().get("/product/search").query({ size: 3, sort: "price_asc" });
    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(["Kettle", "Budget Phone", "Galaxy Phone"]);
    expect(res.body.pagination).toEqual({ page: 1, size: 3, total: 4, pages: 2 });

    const page2 = await api().get("/product/search").query({ size: 3, page: 2, sort: "price_asc" });
    expect(titles(page2)).toEqual(["Galaxy Tablet"]);
  });

  it("combines text, brand, price, rating and stock filters", async () => {
    const { brandA, cat } = await seed();
    const q = (extra) => api().get("/product/search").query(extra);

    expect(titles(await q({ q: "phone" })).sort()).toEqual(["Budget Phone", "Galaxy Phone"]);
    expect(titles(await q({ brandId: brandA.toString() })).sort()).toEqual(["Galaxy Phone", "Galaxy Tablet"]);
    expect(titles(await q({ categoryId: cat.toString(), minPrice: 3000, maxPrice: 9500, sort: "price_asc" }))).toEqual(["Galaxy Phone", "Galaxy Tablet"]);
    expect(titles(await q({ inStock: true, categoryId: cat.toString(), sort: "price_desc" }))).toEqual(["Galaxy Phone", "Budget Phone"]);
    expect(titles(await q({ minRate: 4.6 }))).toEqual(["Budget Phone"]);
  });

  it("treats the search text literally and rejects bad input", async () => {
    await seed();
    expect((await api().get("/product/search").query({ q: ".*" })).body.data).toHaveLength(0);
    expect((await api().get("/product/search").query({ size: 500 })).status).toBe(400);
    expect((await api().get("/product/search").query({ sort: "random" })).status).toBe(400);
    expect((await api().get("/product/search").query({ brandId: "nope" })).status).toBe(400);
  });
});

describe("related products", () => {
  it("prefers the same brand, then the sub-category, never itself or sold-out items", async () => {
    const cat = oid(), sub = oid(), brand = oid();
    const main = await createProduct({ title: "Main", categoryId: cat, subCategoryId: sub, brandId: brand });
    await createProduct({ title: "Same brand", categoryId: cat, subCategoryId: sub, brandId: brand, rate: 1 });
    await createProduct({ title: "Same sub", categoryId: cat, subCategoryId: sub, brandId: oid(), rate: 5 });
    await createProduct({ title: "Sold out", categoryId: cat, subCategoryId: sub, brandId: brand, stock: 0 });
    await createProduct({ title: "Other", categoryId: oid(), subCategoryId: oid(), brandId: oid() });

    const res = await api().get(`/product/related/${main._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.map((p) => p.title)).toEqual(["Same brand", "Same sub"]);
    expect((await api().get(`/product/related/${oid()}`)).status).toBe(404);
  });
});

describe("wishlist", () => {
  it("is for customers only", async () => {
    const admin = await createUser("admin");
    const product = await createProduct();
    expect((await api().get("/wishlist")).status).toBe(401);
    expect((await api().post(`/wishlist/${product._id}`).set(authed(admin))).status).toBe(403);
  });

  it("adds idempotently, lists newest first, and removes", async () => {
    const user = await createUser();
    const a = await createProduct({ title: "A" });
    const b = await createProduct({ title: "B" });

    await api().post(`/wishlist/${a._id}`).set(authed(user));
    await api().post(`/wishlist/${a._id}`).set(authed(user)); // twice: still one copy
    const added = await api().post(`/wishlist/${b._id}`).set(authed(user));
    expect(added.body.ids).toHaveLength(2);

    const list = await api().get("/wishlist").set(authed(user));
    expect(list.body.data.map((p) => p.title)).toEqual(["B", "A"]);

    const removed = await api().delete(`/wishlist/${a._id}`).set(authed(user));
    expect(removed.body.ids).toEqual([b._id.toString()]);
    expect((await api().delete(`/wishlist/${a._id}`).set(authed(user))).status).toBe(200);
  });

  it("keeps lists private and rejects unknown products", async () => {
    const one = await createUser();
    const two = await createUser();
    const product = await createProduct();
    await api().post(`/wishlist/${product._id}`).set(authed(one));
    expect((await api().get("/wishlist").set(authed(two))).body.data).toHaveLength(0);
    expect((await api().post(`/wishlist/${oid()}`).set(authed(one))).status).toBe(404);
    expect((await api().post("/wishlist/not-an-id").set(authed(one))).status).toBe(400);
  });
});

describe("login lockout", () => {
  it("locks the account after 5 wrong passwords, even for the right one, and never leaks the counters", async () => {
    const user = await createUser("user", { email: "lock@example.com" });
    const bad = () => api().post("/auth/signin").send({ email: "lock@example.com", password: "WrongPass1" });

    for (let i = 0; i < 4; i += 1) expect((await bad()).status).toBe(401);
    expect((await bad()).status).toBe(401); // 5th failure starts the lock

    const locked = await api().post("/auth/signin").send({ email: "lock@example.com", password: "Passw0rd!" });
    expect(locked.status).toBe(429);
    expect(locked.body.code).toBe("ACCOUNT_LOCKED");
    expect(Number(locked.headers["retry-after"])).toBeGreaterThan(0);

    // time passes: unlock by moving lockUntil to the past
    await User.updateOne({ _id: user._id }, { lockUntil: new Date(Date.now() - 1000) });
    const ok = await api().post("/auth/signin").send({ email: "lock@example.com", password: "Passw0rd!" });
    expect(ok.status).toBe(200);

    const after = await User.findById(user._id).select("+failedLoginAttempts +lockUntil");
    expect(after.failedLoginAttempts).toBe(0);
    expect(after.lockUntil).toBeUndefined();

    const profile = await api().get("/auth/getUserData").set({ accesstoken: `${process.env.TOKEN_PREFIX}${ok.body.data.token}` });
    expect(profile.body.data.failedLoginAttempts).toBeUndefined();
    expect(profile.body.data.lockUntil).toBeUndefined();
  });

  it("a success resets the failure counter", async () => {
    const user = await createUser("user", { email: "reset@example.com" });
    const attempt = (password) => api().post("/auth/signin").send({ email: "reset@example.com", password });
    for (let i = 0; i < 3; i += 1) await attempt("WrongPass1");
    expect((await attempt("Passw0rd!")).status).toBe(200);
    for (let i = 0; i < 4; i += 1) await attempt("WrongPass1");
    expect((await attempt("Passw0rd!")).status).toBe(200); // 4 new failures are not enough to lock
    expect((await User.findById(user._id).select("+failedLoginAttempts")).failedLoginAttempts).toBe(0);
  });
});
