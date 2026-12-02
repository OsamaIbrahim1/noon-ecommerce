import { DateTime } from "luxon";
import Cart from "../../../DB/models/cart.model.js";
import CouponUsers from "../../../DB/models/coupon-users.model.js";
import Order from "../../../DB/models/order.model.js";
import Product from "../../../DB/models/product.model.js";
import { applyCouponValidation } from "../../utils/coupon-validation.js";
import { lowStockThreshold, notifyLowStock } from "../../utils/low-stock.js";
import { getUserCart } from "../Cart/utils/get-user-cart.js";
import {
  constructWebhookEvent,
  createCheckSession,
  createStripeCoupon,
  refundPaymentIntent,
} from "../../payment-handler/stripe.js";
import {
  createIntention,
  orderIdFromReference,
  toCents,
  verifyHmac,
} from "../../payment-handler/paymob.js";
import mongoose from "mongoose";
import User from "../../../DB/models/user.model.js";
import { qrCodeGeneration } from "../../utils/qr-code.js";
import { systemRoles } from "../../utils/system-role.js";

const now = () => DateTime.now().toFormat("yyyy-MM-dd HH:mm:ss");

//============================ helpers ============================//

// Atomically takes `quantity` units of each product. The `stock >= quantity` filter is what
// makes two simultaneous orders for the last item safe: only one of them matches.
// If any line fails, everything reserved so far is put back and false is returned.
async function reserveStock(items) {
  const reserved = [];
  for (const item of items) {
    const result = await Product.updateOne(
      { _id: item.product, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } }
    );
    if (result.modifiedCount !== 1) {
      await releaseStock(reserved);
      return false;
    }
    reserved.push(item);
  }
  notifyLowStock(reserved); // fire and forget: it never throws
  return true;
}

async function releaseStock(items) {
  for (const item of items) {
    await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
  }
}

// Applies a (already validated) coupon to a subtotal. Returns null if it cannot be applied.
function applyCoupon(subtotal, coupon) {
  if (!coupon) return subtotal;
  if (coupon.isFixed) {
    return coupon.couponAmount <= subtotal ? subtotal - coupon.couponAmount : null;
  }
  if (coupon.isPercentage) return subtotal - (subtotal * coupon.couponAmount) / 100;
  return subtotal;
}

async function resolveCoupon(couponCode, userId) {
  if (!couponCode) return { coupon: null };
  const result = await applyCouponValidation(couponCode, userId);
  if (result.status) return { error: { message: result.message, cause: result.status } };
  return { coupon: result };
}

async function createOrder({ user, orderItems, subtotal, coupon, body }) {
  const totalPrice = applyCoupon(subtotal, coupon);
  if (totalPrice === null) {
    return { error: { message: "You cannot use this coupon", cause: 400 } };
  }

  const reserved = await reserveStock(orderItems);
  if (!reserved) {
    return { error: { message: "Product is not available", cause: 400 } };
  }

  const { paymentMethod, phoneNumbers, address, city, postalCode, country } = body;
  try {
    const order = await Order.create({
      user,
      orderItems,
      shippingAddress: { address, city, postalCode, country },
      phoneNumbers,
      shippingPrice: subtotal,
      coupon: coupon?._id,
      totalPrice,
      paymentMethod,
      orderStatus: paymentMethod === "Cash" ? "Placed" : "Pending",
    });

    if (coupon) {
      await CouponUsers.updateOne(
        { couponId: coupon._id, userId: user },
        { $inc: { usageCount: 1 }, $setOnInsert: { maxUsage: 1 } },
        { upsert: true } // public coupons have no per-user row until first use
      );
    }
    return { order };
  } catch (err) {
    await releaseStock(orderItems); // never leave stock locked by an order that does not exist
    throw err;
  }
}

//================================= add order (single product) =================================//
export const addOrder = async (req, res, next) => {
  const { _id: user } = req.authUser;
  const { product: productId, quantity, couponCode } = req.body;

  const { coupon, error: couponError } = await resolveCoupon(couponCode, user);
  if (couponError) return next(couponError);

  const product = await Product.findById(productId);
  if (!product || product.stock < quantity) {
    return next({ message: "Product is not available", cause: 400 });
  }

  const orderItems = [
    {
      title: product.title,
      quantity,
      price: product.appliedPrice,
      product: product._id,
    },
  ];

  const { order, error } = await createOrder({
    user,
    orderItems,
    subtotal: product.appliedPrice * quantity,
    coupon,
    body: req.body,
  });
  if (error) return next(error);

  const orderQR = await qrCodeGeneration([
    {
      orderId: order._id,
      user: order.user,
      totalPrice: order.totalPrice,
      orderStatus: order.orderStatus,
    },
  ]);

  res.status(201).json({
    success: true,
    message: "Order was successfully saved",
    data: orderQR,
    orderId: order._id,
  });
};

//================================= convert cart to order =================================//
export const convertCartToOrder = async (req, res, next) => {
  const { _id: user } = req.authUser;

  const userCart = await getUserCart(user);
  if (!userCart || userCart.products.length === 0) {
    return next({ message: "Cart not found", cause: 404 });
  }

  const { coupon, error: couponError } = await resolveCoupon(req.body.couponCode, user);
  if (couponError) return next(couponError);

  // Unit price = what the customer actually pays per item (after product discount).
  const orderItems = userCart.products.map((item) => ({
    title: item.title,
    quantity: item.quantity,
    price: item.finalPrice / item.quantity,
    product: item.productId,
  }));

  const { order, error } = await createOrder({
    user,
    orderItems,
    subtotal: userCart.subTotal,
    coupon,
    body: req.body,
  });
  if (error) return next(error);

  await Cart.findByIdAndDelete(userCart._id);

  res.status(201).json({
    success: true,
    message: "Order was successfully saved",
    data: order,
  });
};

//================================= order delivery (staff only) =================================//
export const orderDelivery = async (req, res, next) => {
  const { orderId } = req.params;

  const updateOrder = await Order.findOneAndUpdate(
    { _id: orderId, orderStatus: { $in: ["Paid", "Placed"] } },
    {
      orderStatus: "Delivered",
      deliveredAt: now(),
      deliveredBy: req.authUser._id,
      isDelivered: true,
    },
    { new: true }
  );

  if (!updateOrder) {
    return next({ message: "Order not found or cannot be delivered", cause: 404 });
  }

  res.status(200).json({
    success: true,
    message: "Order successfully delivered",
    data: updateOrder,
  });
};

//================================= pay with Stripe Checkout =================================//
export const payWithStripe = async (req, res, next) => {
  const { orderId } = req.params;
  const { _id: userId } = req.authUser;

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
    orderStatus: "Pending",
    paymentMethod: "Stripe",
  });
  if (!order) {
    return next({ message: "Order not found or cannot be paid", cause: 404 });
  }

  const paymentObject = {
    customer_email: req.authUser.email,
    metadata: { orderId: order._id.toString() },
    discounts: [],
    line_items: order.orderItems.map((item) => ({
      price_data: {
        currency: "EGP",
        product_data: { name: item.title },
        unit_amount: Math.round(item.price * 100),
      },
      quantity: item.quantity,
    })),
  };

  if (order.coupon) {
    const stripeCoupon = await createStripeCoupon({ couponId: order.coupon });
    if (stripeCoupon.status === false) {
      return next({ message: stripeCoupon.message, cause: 404 });
    }
    paymentObject.discounts.push({ coupon: stripeCoupon.id });
  }

  const checkSession = await createCheckSession(paymentObject);
  order.stripeSessionId = checkSession.id;
  await order.save();

  res.status(200).json({
    success: true,
    message: "Successfully created",
    data: checkSession,
  });
};

//================================= Stripe webhook =================================//
// Mounted in app.js with express.raw(): the signature is computed over the exact bytes Stripe sent.
// Idempotent: only a Pending order can become Paid, so a replayed event changes nothing.
export const stripeWebhook = async (req, res, next) => {
  let event;
  try {
    event = constructWebhookEvent(req.body, req.headers["stripe-signature"]);
  } catch (err) {
    if (err.cause === 503) return next(err);
    return next({ message: "Webhook signature verification failed", cause: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const orderId = session.metadata?.orderId;
    if (orderId) {
      await Order.findOneAndUpdate(
        { _id: orderId, orderStatus: "Pending" },
        {
          orderStatus: "Paid",
          isPaid: true,
          paidAt: now(),
          payment_intent: session.payment_intent,
          stripeSessionId: session.id,
        }
      );
    }
  }

  res.status(200).json({ received: true });
};

//================================= refund (admin) =================================//
export const refundOrder = async (req, res, next) => {
  const { orderId } = req.params;

  const order = await Order.findOne({ _id: orderId, orderStatus: "Paid" });
  if (order?.paymentMethod === "Paymob") {
    return next({
      message: "Paymob orders must be refunded from the Paymob dashboard",
      cause: 400,
    });
  }
  if (!order || !order.payment_intent) {
    return next({ message: "Order not found or cannot be refunded", cause: 404 });
  }

  const refund = await refundPaymentIntent({ paymentIntentId: order.payment_intent });

  order.orderStatus = "Refunded";
  await order.save();
  await releaseStock(order.orderItems);

  res.status(200).json({
    success: true,
    message: "Order refunded successfully",
    order: refund,
  });
};

//================================= cancel (owner, within 24h, not yet paid) =================================//
export const cancelOrder = async (req, res, next) => {
  const { orderId } = req.query;
  const { _id: user } = req.authUser;

  const order = await Order.findOne({ _id: orderId, user });
  if (!order) return next({ message: "Order Is Not Exist", cause: 404 });

  const dayMs = 24 * 60 * 60 * 1000;
  if (Date.now() - order.createdAt.getTime() >= dayMs) {
    return next({
      message: "You Cannot Cancel Order After 1 Day From Ordering",
      cause: 409,
    });
  }

  // The status filter makes the transition atomic: stock is released exactly once.
  const cancelled = await Order.findOneAndUpdate(
    { _id: order._id, orderStatus: { $in: ["Pending", "Placed"] } },
    { orderStatus: "Cancelled", cancelledAt: now(), cancelledBy: user },
    { new: true }
  );
  if (!cancelled) {
    return next({ message: "This order can no longer be cancelled", cause: 409 });
  }
  await releaseStock(cancelled.orderItems);

  res.status(200).json({ success: true, message: "Order Cancelled Done", order: cancelled });
};

//================================= get order by id (owner or staff) =================================//
export const getOrderById = async (req, res, next) => {
  const { orderId } = req.params;
  const { _id, role } = req.authUser;

  const isStaff = [systemRoles.ADMIN, systemRoles.SUPER_ADMIN].includes(role);
  const order = await Order.findOne(isStaff ? { _id: orderId } : { _id: orderId, user: _id });
  if (!order) return next({ message: "Order not found", cause: 404 });

  res.status(200).json({ success: true, data: order });
};

//================================= get all orders for user =================================//
export const getAllOrders = async (req, res) => {
  const orders = await Order.find({ user: req.authUser._id }).sort({ createdAt: -1 });
  res.status(200).json({ success: true, message: "Your Orders", data: orders });
};

//================================= pay with Paymob =================================//
export const payWithPaymob = async (req, res, next) => {
  const { orderId } = req.params;

  const order = await Order.findOne({
    _id: orderId,
    user: req.authUser._id,
    orderStatus: "Pending",
    paymentMethod: "Paymob",
  });
  if (!order) {
    return next({ message: "Order not found or cannot be paid", cause: 404 });
  }

  const user = await User.findById(req.authUser._id, "username email");
  const { url } = await createIntention({ order, user });

  res.status(200).json({ success: true, message: "Successfully created", data: { url } });
};

//================================= Paymob webhook =================================//
// Paymob POSTs the transaction; the `hmac` query parameter signs it (HMAC-SHA512).
// We also check the paid amount against the order, and only a Pending order can become Paid.
export const paymobWebhook = async (req, res, next) => {
  const transaction = req.body?.obj;
  if (!transaction || !verifyHmac(transaction, req.query.hmac)) {
    return next({ message: "Invalid signature", cause: 400 });
  }

  const paid =
    transaction.success === true &&
    transaction.pending === false &&
    !transaction.is_voided &&
    !transaction.is_refunded;

  if (paid) {
    const orderId = orderIdFromReference(transaction.order?.merchant_order_id);
    if (mongoose.isValidObjectId(orderId)) {
      const order = await Order.findOne({
        _id: orderId,
        orderStatus: "Pending",
        paymentMethod: "Paymob",
      });
      if (order && toCents(order.totalPrice) === Number(transaction.amount_cents)) {
        await Order.updateOne(
          { _id: order._id, orderStatus: "Pending" },
          {
            orderStatus: "Paid",
            isPaid: true,
            paidAt: now(),
            paymobTransactionId: String(transaction.id),
          }
        );
      } else if (order) {
        console.error(`Paymob amount mismatch for order ${order._id}`);
      }
    }
  }

  res.status(200).json({ received: true });
};

//================================= admin: all orders (filter + pagination) =================================//
export const adminListOrders = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const size = Math.min(Math.max(Number(req.query.size) || 10, 1), 100);
  const filter = req.query.status ? { orderStatus: String(req.query.status) } : {};

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate("user", "username email")
      .sort({ createdAt: -1 })
      .skip((page - 1) * size)
      .limit(size),
    Order.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: orders,
    pagination: { page, size, total, pages: Math.ceil(total / size) },
  });
};

//================================= admin: dashboard numbers =================================//
const STATS_ZONE = () => process.env.STATS_TIMEZONE || "Africa/Cairo";
const SOLD = ["Paid", "Placed", "Delivered"];

// GET /order/admin/stats?days=30  (7 to 90)
// Totals are all-time; `daily`, `topProducts` and the period* numbers cover the last `days` days (shop time zone).
export const adminStats = async (req, res) => {
  const days = Math.min(90, Math.max(7, Number(req.query.days) || 30));
  const zone = STATS_ZONE();
  const first = DateTime.now().setZone(zone).startOf("day").minus({ days: days - 1 });
  const since = first.toJSDate();
  const threshold = lowStockThreshold();

  const [byStatus, revenue, customers, lowStock, lowStockList, dailyRows, topRows] = await Promise.all([
    Order.aggregate([{ $group: { _id: "$orderStatus", count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { orderStatus: { $in: SOLD } } },
      { $group: { _id: null, total: { $sum: "$totalPrice" } } },
    ]),
    User.countDocuments({ role: "user", isDeleted: false }),
    Product.countDocuments({ stock: { $lte: threshold } }),
    Product.find({ stock: { $lte: threshold } }).sort({ stock: 1, title: 1 }).limit(10).select("title stock Images").lean(),
    Order.aggregate([
      { $match: { orderStatus: { $in: SOLD }, createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: zone } },
          orders: { $sum: 1 },
          revenue: { $sum: "$totalPrice" },
        },
      },
    ]),
    Order.aggregate([
      { $match: { orderStatus: { $in: SOLD }, createdAt: { $gte: since } } },
      { $unwind: "$orderItems" },
      {
        $group: {
          _id: "$orderItems.product",
          title: { $first: "$orderItems.title" },
          units: { $sum: "$orderItems.quantity" },
          revenue: { $sum: { $multiply: ["$orderItems.price", "$orderItems.quantity"] } },
        },
      },
      { $sort: { units: -1, revenue: -1 } },
      { $limit: 5 },
    ]),
  ]);

  const byDay = new Map(dailyRows.map((row) => [row._id, row]));
  const daily = Array.from({ length: days }, (_, i) => {
    const date = first.plus({ days: i }).toFormat("yyyy-MM-dd");
    const row = byDay.get(date);
    return { date, orders: row?.orders ?? 0, revenue: Math.round((row?.revenue ?? 0) * 100) / 100 };
  });

  const orders = Object.fromEntries(byStatus.map(({ _id, count }) => [_id, count]));

  res.status(200).json({
    success: true,
    data: {
      orders,
      totalOrders: Object.values(orders).reduce((sum, n) => sum + n, 0),
      revenue: revenue[0]?.total ?? 0,
      customers,
      lowStockProducts: lowStock,
      lowStockThreshold: threshold,
      lowStock: lowStockList.map((p) => ({ _id: p._id, title: p.title, stock: p.stock, image: p.Images?.[0]?.secure_url })),
      days,
      periodOrders: daily.reduce((sum, d) => sum + d.orders, 0),
      periodRevenue: Math.round(daily.reduce((sum, d) => sum + d.revenue, 0) * 100) / 100,
      daily,
      topProducts: topRows.map((r) => ({ _id: r._id, title: r.title, units: r.units, revenue: r.revenue })),
    },
  });
};
