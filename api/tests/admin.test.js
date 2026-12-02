import { describe, it, expect } from "vitest";
import { api, authed, createProduct, createUser, shipping } from "./helpers.js";

async function place(user, product, quantity = 1) {
  await api().post("/cart/addProductToCart").set(authed(user)).send({ productId: product._id.toString(), quantity });
  return api().post("/order/convertCartToOrder").set(authed(user)).send(shipping);
}

describe("admin endpoints", () => {
  it("are closed to normal users and anonymous visitors", async () => {
    const user = await createUser();
    expect((await api().get("/order/admin/all")).status).toBe(401);
    expect((await api().get("/order/admin/all").set(authed(user))).status).toBe(403);
    expect((await api().get("/order/admin/stats").set(authed(user))).status).toBe(403);
  });

  it("list orders with the customer, filter by status and paginate", async () => {
    const [admin, a, b] = [await createUser("admin"), await createUser(), await createUser()];
    const product = await createProduct({ stock: 10 });
    const first = await place(a, product);
    await place(b, product);
    await api().put(`/order/orderDelivery/${first.body.data._id}`).set(authed(admin));

    const all = await api().get("/order/admin/all").query({ size: 1 }).set(authed(admin));
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(1);
    expect(all.body.pagination).toMatchObject({ total: 2, pages: 2, size: 1 });
    expect(all.body.data[0].user.email).toBeTruthy();
    expect(all.body.data[0].user.password).toBeUndefined();

    const delivered = await api().get("/order/admin/all").query({ status: "Delivered" }).set(authed(admin));
    expect(delivered.body.pagination.total).toBe(1);
  });

  it("report orders by status, revenue and low stock", async () => {
    const [admin, user] = [await createUser("admin"), await createUser()];
    const product = await createProduct({ stock: 3 }); // low stock (<= 5)
    await place(user, product, 2); // Cash -> Placed, 2 x 90

    const res = await api().get("/order/admin/stats").set(authed(admin));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      totalOrders: 1,
      revenue: 180,
      customers: 1,
      lowStockProducts: 1,
    });
    expect(res.body.data.orders.Placed).toBe(1);
  });

  it("let an admin manage the catalogue (role check passes; validation then applies)", async () => {
    const admin = await createUser("admin");
    // No image/query sent: we only assert the role gate is open, not 401/403.
    const res = await api().post("/product/addProduct").set(authed(admin)).field("title", "x");
    expect([400, 404]).toContain(res.status);
  });
});
