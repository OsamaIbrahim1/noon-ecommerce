import { describe, it, expect } from "vitest";
import { api, authed, createProduct, createUser, shipping } from "./helpers.js";
import Order from "../DB/models/order.model.js";
import { computeHmac, hmacString, orderIdFromReference, verifyHmac } from "../src/payment-handler/paymob.js";

const transaction = (orderId, overrides = {}) => ({
  amount_cents: 9000,
  created_at: "2026-11-27T10:00:00.000000",
  currency: "EGP",
  error_occured: false,
  has_parent_transaction: false,
  id: 123456,
  integration_id: 4000001,
  is_3d_secure: true,
  is_auth: false,
  is_capture: false,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: { id: 777, merchant_order_id: `${orderId}-1732700000000` },
  owner: 99,
  pending: false,
  source_data: { pan: "2346", sub_type: "MasterCard", type: "card" },
  success: true,
  ...overrides,
});

const sendWebhook = (tx, hmac = computeHmac(tx)) =>
  api().post("/order/paymob/webhook").query({ hmac }).send({ type: "TRANSACTION", obj: tx });

async function pendingPaymobOrder() {
  const user = await createUser();
  const product = await createProduct(); // 90 EGP after discount
  await api().post("/cart/addProductToCart").set(authed(user))
    .send({ productId: product._id.toString(), quantity: 1 });
  const { body } = await api().post("/order/convertCartToOrder").set(authed(user))
    .send({ ...shipping, paymentMethod: "Paymob" });
  return { user, order: body.data };
}

describe("paymob HMAC", () => {
  it("concatenates the documented fields in the documented order", () => {
    const tx = transaction("abc");
    expect(hmacString(tx)).toBe(
      "9000" + "2026-11-27T10:00:00.000000" + "EGP" + "false" + "false" + "123456" + "4000001" +
        "true" + "false" + "false" + "false" + "true" + "false" + "777" + "99" + "false" +
        "2346" + "MasterCard" + "card" + "true"
    );
  });

  it("accepts the right signature and rejects tampering", () => {
    const tx = transaction("abc");
    const good = computeHmac(tx);
    expect(verifyHmac(tx, good)).toBe(true);
    expect(verifyHmac({ ...tx, amount_cents: 1 }, good)).toBe(false);
    expect(verifyHmac(tx, "deadbeef")).toBe(false);
    expect(verifyHmac(tx, undefined)).toBe(false);
  });

  it("extracts the order id from the reference", () => {
    expect(orderIdFromReference("665f1c2e8f1b2a0012345678-1732700000000")).toBe("665f1c2e8f1b2a0012345678");
  });
});

describe("paymob webhook", () => {
  it("rejects a forged signature", async () => {
    const { order } = await pendingPaymobOrder();
    const res = await sendWebhook(transaction(order._id), "00".repeat(64));
    expect(res.status).toBe(400);
    expect((await Order.findById(order._id)).orderStatus).toBe("Pending");
  });

  it("marks the order paid, and a replay changes nothing", async () => {
    const { order } = await pendingPaymobOrder();
    const tx = transaction(order._id);

    expect((await sendWebhook(tx)).status).toBe(200);
    const paid = await Order.findById(order._id);
    expect(paid.orderStatus).toBe("Paid");
    expect(paid.paymobTransactionId).toBe("123456");

    const firstPaidAt = paid.paidAt;
    expect((await sendWebhook(tx)).status).toBe(200);
    expect((await Order.findById(order._id)).paidAt).toBe(firstPaidAt);
  });

  it("ignores a failed transaction", async () => {
    const { order } = await pendingPaymobOrder();
    await sendWebhook(transaction(order._id, { success: false }));
    expect((await Order.findById(order._id)).orderStatus).toBe("Pending");
  });

  it("ignores a payment whose amount does not match the order", async () => {
    const { order } = await pendingPaymobOrder();
    await sendWebhook(transaction(order._id, { amount_cents: 100 }));
    expect((await Order.findById(order._id)).orderStatus).toBe("Pending");
  });

  it("answers 503 when Paymob is not configured", async () => {
    const { user, order } = await pendingPaymobOrder();
    const res = await api().post(`/order/payWithPaymob/${order._id}`).set(authed(user));
    expect(res.status).toBe(503);
  });

  it("refuses to refund a Paymob order through the API", async () => {
    const { order } = await pendingPaymobOrder();
    await sendWebhook(transaction(order._id));
    const admin = await createUser("admin");
    const res = await api().post(`/order/refund/${order._id}`).set(authed(admin));
    expect(res.status).toBe(400);
  });
});
