import crypto from "node:crypto";

/**
 * Paymob (Egypt) integration using the Intention API + Unified Checkout redirect.
 * Docs: https://developers.paymob.com
 *
 * Flow: server creates an "intention" -> gets client_secret -> customer is redirected to Paymob's
 * hosted checkout -> Paymob calls our webhook (HMAC-signed) with the transaction result.
 */

const baseUrl = () => process.env.PAYMOB_BASE_URL || "https://accept.paymob.com";
const checkoutHost = () => process.env.PAYMOB_CHECKOUT_URL || "https://eg.checkout.paymob.com";

export const isPaymobConfigured = () =>
  Boolean(
    process.env.PAYMOB_SECRET_KEY &&
      process.env.PAYMOB_PUBLIC_KEY &&
      process.env.PAYMOB_INTEGRATION_ID
  );

export const toCents = (amount) => Math.round(Number(amount) * 100);

// special_reference must be unique per intention, so a retry gets a new suffix.
// An ObjectId never contains "-", so the order id is always the part before it.
export const buildReference = (orderId) => `${orderId}-${Date.now()}`;
export const orderIdFromReference = (reference) => String(reference ?? "").split("-")[0];

export async function createIntention({ order, user }) {
  if (!isPaymobConfigured()) {
    throw Object.assign(new Error("Paymob payments are not configured"), { cause: 503 });
  }

  const amount = toCents(order.totalPrice);
  const [firstName, ...rest] = String(user.username || "Customer").split(" ");

  const body = {
    amount,
    currency: "EGP",
    payment_methods: [Number(process.env.PAYMOB_INTEGRATION_ID)],
    // One line for the whole order: Paymob checks that items add up to `amount`,
    // and a coupon makes the real total differ from the sum of the item prices.
    items: [{ name: `Order ${order._id}`, amount, description: "Noon Store order", quantity: 1 }],
    billing_data: {
      first_name: firstName || "Customer",
      last_name: rest.join(" ") || "NA",
      email: user.email,
      phone_number: order.phoneNumbers,
      street: order.shippingAddress.address,
      city: order.shippingAddress.city,
      country: order.shippingAddress.country,
      postal_code: order.shippingAddress.postalCode,
    },
    special_reference: buildReference(order._id),
    notification_url: `${process.env.PUBLIC_API_URL}/order/paymob/webhook`,
    redirection_url: process.env.SUCCESS_URL,
  };

  const res = await fetch(`${baseUrl()}/v1/intention/`, {
    method: "POST",
    headers: {
      Authorization: `Token ${process.env.PAYMOB_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("Paymob create-intention failed:", res.status, detail);
    throw Object.assign(new Error("Could not start the Paymob payment"), { cause: 502 });
  }

  const intention = await res.json();
  const url =
    `${checkoutHost()}/?publicKey=${encodeURIComponent(process.env.PAYMOB_PUBLIC_KEY)}` +
    `&clientSecret=${encodeURIComponent(intention.client_secret)}`;

  return { url, intentionId: intention.id };
}

// ---- Webhook signature -------------------------------------------------------------------------

// Fields concatenated (in this exact order, no separators) to compute the HMAC of a
// "processed" transaction callback. Source: Paymob docs, "HMAC Transaction Callback".
const HMAC_FIELDS = [
  "amount_cents",
  "created_at",
  "currency",
  "error_occured",
  "has_parent_transaction",
  "id",
  "integration_id",
  "is_3d_secure",
  "is_auth",
  "is_capture",
  "is_refunded",
  "is_standalone_payment",
  "is_voided",
  "order.id",
  "owner",
  "pending",
  "source_data.pan",
  "source_data.sub_type",
  "source_data.type",
  "success",
];

const pick = (obj, path) => path.split(".").reduce((value, key) => value?.[key], obj);

export const hmacString = (transaction) =>
  HMAC_FIELDS.map((field) => String(pick(transaction, field) ?? "")).join("");

export function computeHmac(transaction, secret = process.env.PAYMOB_HMAC_SECRET) {
  return crypto.createHmac("sha512", secret).update(hmacString(transaction)).digest("hex");
}

// Constant-time comparison so the check does not leak how many characters matched.
export function verifyHmac(transaction, received, secret = process.env.PAYMOB_HMAC_SECRET) {
  if (!secret || typeof received !== "string") return false;
  const expected = Buffer.from(computeHmac(transaction, secret), "hex");
  const actual = Buffer.from(received, "hex");
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}
