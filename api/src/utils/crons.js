import { scheduleJob } from "node-schedule";
import Coupon from "../../DB/models/coupon.model.js";

// Marks coupons whose end date has passed as expired. Runs once a minute.
// toDate is stored as an ISO string, which compares correctly as text.
export async function expireCoupons(nowIso = new Date().toISOString()) {
  const result = await Coupon.updateMany(
    { couponStatus: "valid", toDate: { $lt: nowIso } },
    { couponStatus: "expired" }
  );
  return result.modifiedCount;
}

export function cronToChangeExpiredCoupons() {
  scheduleJob("0 * * * * *", async () => {
    try {
      await expireCoupons();
    } catch (err) {
      console.error("coupon cron failed:", err.message);
    }
  });
}
