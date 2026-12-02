import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";
import { api, authed, createProduct, createUser, shipping } from "./helpers.js";
import Category from "../DB/models/category.model.js";
import SubCategory from "../DB/models/Sub-Category.model.js";
import Brand from "../DB/models/brand.model.js";
import Order from "../DB/models/order.model.js";
import { enqueueEmail } from "../src/utils/queue.js";

// the real queue would try to send mail; here we only watch what it is asked to send
vi.mock("../src/utils/queue.js", async (importOriginal) => ({
  ...(await importOriginal()),
  enqueueEmail: vi.fn().mockResolvedValue(true),
}));

async function place(user, product, quantity = 1) {
  await api().post("/cart/addProductToCart").set(authed(user)).send({ productId: product._id.toString(), quantity });
  return api().post("/order/convertCartToOrder").set(authed(user)).send(shipping);
}

describe("dashboard charts", () => {
  it("returns a zero-filled daily series, top products and the low-stock list", async () => {
    const [admin, user] = [await createUser("admin"), await createUser()];
    const hot = await createProduct({ title: "Hot item", stock: 20 });
    const rare = await createProduct({ title: "Rare item", stock: 3 });
    await place(user, hot, 3); // 3 x 90
    await place(user, rare, 1);

    const res = await api().get("/order/admin/stats").query({ days: 7 }).set(authed(admin));
    expect(res.status).toBe(200);
    const d = res.body.data;

    expect(d.daily).toHaveLength(7);
    expect(d.daily.filter((day) => day.orders > 0)).toHaveLength(1); // everything happened today
    expect(d.daily.at(-1)).toMatchObject({ orders: 2, revenue: 360 });
    expect(d.periodOrders).toBe(2);
    expect(d.periodRevenue).toBe(360);

    expect(d.topProducts[0]).toMatchObject({ title: "Hot item", units: 3, revenue: 270 });
    expect(d.lowStock.map((p) => p.title)).toEqual(["Rare item"]);
    expect(d.lowStockThreshold).toBe(5);
  });

  it("ignores cancelled orders and clamps the period", async () => {
    const [admin, user] = [await createUser("admin"), await createUser()];
    const product = await createProduct({ stock: 10 });
    const order = await place(user, product, 1);
    await Order.updateOne({ _id: order.body.data._id }, { orderStatus: "Cancelled" });

    const res = await api().get("/order/admin/stats").query({ days: 1000 }).set(authed(admin));
    expect(res.body.data.days).toBe(90);
    expect(res.body.data.periodOrders).toBe(0);
    expect(res.body.data.topProducts).toEqual([]);
  });
});

describe("low stock e-mail", () => {
  beforeEach(() => enqueueEmail.mockClear());

  it("is sent once, when an order takes a product to the threshold", async () => {
    process.env.ADMIN_ALERT_EMAIL = "owner@shop.test";
    const send = enqueueEmail;
    try {
      const user = await createUser();
      const product = await createProduct({ title: "Last ones", stock: 8 });

      await place(user, product, 1); // 7 left: still above 5
      await new Promise((r) => setTimeout(r, 50));
      expect(send).not.toHaveBeenCalled();

      await place(user, product, 2); // 5 left: crossed
      await new Promise((r) => setTimeout(r, 50));
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0][0]).toMatchObject({ to: "owner@shop.test" });
      expect(send.mock.calls[0][0].message).toContain("Last ones");

      await place(user, product, 1); // 4 left: already low, no second e-mail
      await new Promise((r) => setTimeout(r, 50));
      expect(send).toHaveBeenCalledTimes(1);
    } finally {
      delete process.env.ADMIN_ALERT_EMAIL;
    }
  });

  it("sends nothing when no alert address is configured", async () => {
    const send = enqueueEmail;
    const user = await createUser();
    await place(user, await createProduct({ stock: 6 }), 3);
    await new Promise((r) => setTimeout(r, 50));
    expect(send).not.toHaveBeenCalled();
  });
});

describe("rename", () => {
  const img = (n) => ({ secure_url: "data:image/svg+xml;utf8,<svg/>", public_id: `seed/${n}` });

  async function catalogue(admin) {
    const category = await Category.create({ name: "Phones", slug: "phones", Image: img("c1"), folderId: "c1", addedBy: admin._id });
    await Category.create({ name: "Laptops", slug: "laptops", Image: img("c2"), folderId: "c2", addedBy: admin._id });
    const sub = await SubCategory.create({ name: "Android", slug: "android", Image: img("s1"), folderId: "s1", addedBy: admin._id, categoryId: category._id });
    const brand = await Brand.create({ name: "Samsung", slug: "samsung", Image: img("b1"), folderId: "b1", addedBy: admin._id, subCategoryId: sub._id, categoryId: category._id });
    await Brand.create({ name: "Xiaomi", slug: "xiaomi", Image: img("b2"), folderId: "b2", addedBy: admin._id, subCategoryId: sub._id, categoryId: category._id });
    return { category, sub, brand };
  }

  it("renames each one, updates the slug and keeps the links", async () => {
    const admin = await createUser("admin");
    const { category, sub, brand } = await catalogue(admin);

    const c = await api().patch(`/category/rename/${category._id}`).set(authed(admin)).send({ name: "Mobile Phones" });
    expect(c.status).toBe(200);
    expect(c.body.data).toMatchObject({ name: "Mobile Phones", slug: "Mobile-Phones" });

    const s = await api().patch(`/subCategory/rename/${sub._id}`).set(authed(admin)).send({ name: "Android Phones" });
    expect(s.body.data.name).toBe("Android Phones");
    expect(s.body.data.categoryId.toString()).toBe(category._id.toString());

    const b = await api().patch(`/brand/rename/${brand._id}`).set(authed(admin)).send({ name: "Samsung Galaxy" });
    expect(b.body.data.name).toBe("Samsung Galaxy");
    expect(b.body.data.subCategoryId.toString()).toBe(sub._id.toString());
  });

  it("refuses duplicates, the same name, bad input, unknown ids and normal users", async () => {
    const [admin, user] = [await createUser("admin"), await createUser()];
    const { category, brand } = await catalogue(admin);
    const patch = (path, who, name) => api().patch(path).set(authed(who)).send({ name });

    expect((await patch(`/category/rename/${category._id}`, admin, "Laptops")).status).toBe(409);
    expect((await patch(`/category/rename/${category._id}`, admin, "Phones")).status).toBe(400);
    expect((await patch(`/brand/rename/${brand._id}`, admin, "Xiaomi")).status).toBe(409);
    expect((await patch(`/category/rename/${category._id}`, admin, " ")).status).toBe(400);
    expect((await patch(`/category/rename/${new mongoose.Types.ObjectId()}`, admin, "Anything")).status).toBe(404);
    expect((await patch(`/category/rename/${category._id}`, user, "Hacked")).status).toBe(403);
  });
});
