import { describe, it, expect } from "vitest";
import Stripe from "stripe";
import { api, authed, createProduct, createUser, shipping } from "./helpers.js";
import Order from "../DB/models/order.model.js";
import Product from "../DB/models/product.model.js";

const addToCart = (user, product, quantity = 1) =>
  api().post("/cart/addProductToCart").set(authed(user)).send({ productId: product._id.toString(), quantity });

const checkout = (user, body = shipping) =>
  api().post("/order/convertCartToOrder").set(authed(user)).send(body);

describe("orders", () => {
  it("charges the discounted price and takes stock", async () => {
    const user = await createUser();
    const product = await createProduct({ stock: 5 }); // base 100, discount 10 -> 90

    expect((await addToCart(user, product, 2)).status).toBe(201);
    const res = await checkout(user);

    expect(res.status).toBe(201);
    expect(res.body.data.totalPrice).toBe(180);
    expect(res.body.data.orderItems[0].price).toBe(90);
    expect(res.body.data.orderStatus).toBe("Placed");
    expect((await Product.findById(product._id)).stock).toBe(3);
  });

  it("never oversells: two buyers race for the last item, exactly one wins", async () => {
    const [a, b] = [await createUser(), await createUser()];
    const product = await createProduct({ stock: 1 });
    await addToCart(a, product);
    await addToCart(b, product);

    const results = await Promise.all([checkout(a), checkout(b)]);
    const statuses = results.map((r) => r.status).sort();

    expect(statuses).toEqual([201, 400]);
    expect((await Product.findById(product._id)).stock).toBe(0);
    expect(await Order.countDocuments()).toBe(1);
  });

  it("cancelling gives the stock back exactly once", async () => {
    const user = await createUser();
    const product = await createProduct({ stock: 3 });
    await addToCart(user, product, 2);
    const { body } = await checkout(user);

    const first = await api().post("/order/cancelOrder").query({ orderId: body.data._id }).set(authed(user));
    const second = await api().post("/order/cancelOrder").query({ orderId: body.data._id }).set(authed(user));

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect((await Product.findById(product._id)).stock).toBe(3);
  });

  it("hides an order from other customers but not from admins", async () => {
    const [owner, stranger, admin] = [await createUser(), await createUser(), await createUser("admin")];
    const product = await createProduct();
    await addToCart(owner, product);
    const { body } = await checkout(owner);
    const url = `/order/getOrderById/${body.data._id}`;

    expect((await api().get(url).set(authed(owner))).status).toBe(200);
    expect((await api().get(url).set(authed(stranger))).status).toBe(404);
    expect((await api().get(url).set(authed(admin))).status).toBe(200);
  });

  it("only staff can mark an order delivered", async () => {
    const [user, admin] = [await createUser(), await createUser("admin")];
    const product = await createProduct();
    await addToCart(user, product);
    const { body } = await checkout(user);
    const url = `/order/orderDelivery/${body.data._id}`;

    expect((await api().put(url).set(authed(user))).status).toBe(403);
    const done = await api().put(url).set(authed(admin));
    expect(done.status).toBe(200);
    expect(done.body.data.orderStatus).toBe("Delivered");
  });

  it("rejects an empty cart", async () => {
    const user = await createUser();
    expect((await checkout(user)).status).toBe(404);
  });
});

describe("stripe webhook", () => {
  const payloadFor = (orderId, id = "evt_1") =>
    JSON.stringify({
      id,
      object: "event",
      type: "checkout.session.completed",
      data: { object: { id: "cs_test_1", payment_intent: "pi_test_1", metadata: { orderId } } },
    });

  const sign = (payload) =>
    new Stripe(process.env.STRIPE_SECRET_KEY).webhooks.generateTestHeaderString({
      payload,
      secret: process.env.STRIPE_WEBHOOK_SECRET,
    });

  const post = (payload, signature) =>
    api().post("/order/webhook").set("Content-Type", "application/json")
      .set("stripe-signature", signature).send(payload);

  async function pendingOrder() {
    const user = await createUser();
    const product = await createProduct();
    await addToCart(user, product);
    const { body } = await checkout(user, { ...shipping, paymentMethod: "Stripe" });
    return body.data;
  }

  it("rejects a forged signature and leaves the order untouched", async () => {
    const order = await pendingOrder();
    const res = await post(payloadFor(order._id), "t=1,v1=forged");

    expect(res.status).toBe(400);
    expect((await Order.findById(order._id)).orderStatus).toBe("Pending");
  });

  it("marks the order paid on a correctly signed event, and replays change nothing", async () => {
    const order = await pendingOrder();
    const payload = payloadFor(order._id);

    expect((await post(payload, sign(payload))).status).toBe(200);
    const paid = await Order.findById(order._id);
    expect(paid.orderStatus).toBe("Paid");
    expect(paid.isPaid).toBe(true);
    expect(paid.payment_intent).toBe("pi_test_1");

    const firstPaidAt = paid.paidAt;
    expect((await post(payload, sign(payload))).status).toBe(200);
    expect((await Order.findById(order._id)).paidAt).toBe(firstPaidAt);
  });

  it("a user cannot cancel an order after it has been paid", async () => {
    const order = await pendingOrder();
    const payload = payloadFor(order._id);
    await post(payload, sign(payload));

    const owner = { _id: order.user };
    const res = await api().post("/order/cancelOrder").query({ orderId: order._id })
      .set(authed(owner));
    expect(res.status).toBe(409);
  });
});
