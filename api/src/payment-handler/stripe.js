import Stripe from "stripe";
import Coupon from "../../DB/models/coupon.model.js";

let client;
export const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw Object.assign(new Error("Payments are not configured"), { cause: 503 });
  }
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
};

export const createCheckSession = async ({
  customer_email,
  metadata,
  discounts,
  line_items,
}) => {
  return getStripe().checkout.sessions.create({
    payment_method_types: ["card"],
    mode: "payment",
    customer_email,
    metadata,
    success_url: process.env.SUCCESS_URL,
    cancel_url: process.env.CANCEL_URL,
    discounts,
    line_items,
  });
};

// Mirrors one of our coupons as a Stripe coupon so the discount shows up in Checkout.
export const createStripeCoupon = async ({ couponId }) => {
  const findCoupon = await Coupon.findById(couponId);
  if (!findCoupon) return { status: false, message: "Coupon not found" };

  const couponObject = findCoupon.isFixed
    ? {
        name: findCoupon.couponCode,
        amount_off: Math.round(findCoupon.couponAmount * 100),
        currency: "EGP",
      }
    : { name: findCoupon.couponCode, percent_off: findCoupon.couponAmount };

  return getStripe().coupons.create(couponObject);
};

// Idempotency key: a double click can never refund the same payment twice.
export const refundPaymentIntent = async ({ paymentIntentId }) => {
  return getStripe().refunds.create(
    { payment_intent: paymentIntentId },
    { idempotencyKey: `refund-${paymentIntentId}` }
  );
};

export const constructWebhookEvent = (rawBody, signature) =>
  getStripe().webhooks.constructEvent(
    rawBody,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET
  );
