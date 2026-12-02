import Product from "../../DB/models/product.model.js";
import { enqueueEmail } from "./queue.js";
import { logger } from "./logger.js";

export const lowStockThreshold = () => Number(process.env.LOW_STOCK_THRESHOLD) || 5;

// Called after stock was taken by an order. E-mails the shop owner (ADMIN_ALERT_EMAIL) once per product,
// at the moment its stock falls to the threshold or below, so a busy product does not send one e-mail per sale.
export const notifyLowStock = async (items) => {
  const to = process.env.ADMIN_ALERT_EMAIL;
  if (!to) return;
  try {
    const threshold = lowStockThreshold();
    const products = await Product.find({ _id: { $in: items.map((i) => i.product) } }).select("title stock").lean();
    const crossed = products.filter((p) => {
      const taken = items.find((i) => String(i.product) === String(p._id))?.quantity || 0;
      return p.stock <= threshold && p.stock + taken > threshold;
    });
    if (!crossed.length) return;

    const rows = crossed.map((p) => `<li><strong>${escapeHtml(p.title)}</strong>: ${p.stock} left</li>`).join("");
    await enqueueEmail({
      to,
      subject: `Low stock: ${crossed.length} product${crossed.length > 1 ? "s" : ""} need restocking`,
      message: `<h2>Low stock alert</h2><p>These products are at ${threshold} units or fewer:</p><ul>${rows}</ul>`,
    });
  } catch (err) {
    logger.warn("low stock notification failed", { error: err.message }); // never break an order because of an alert
  }
};

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
