import { Router } from "express";
import expressAsyncHandler from "express-async-handler";

import * as orderController from "./order.controller.js";
import { auth } from "../../middlewares/auth.middleware.js";
import { systemRoles } from "../../utils/system-role.js";
import { validationMiddleware } from "../../middlewares/validation.middleware.js";
import * as orderValidators from "./order.vaidation-Schema.js";
const router = Router();

router.post(
  "/addOrder",
  auth([systemRoles.USER, systemRoles.ADMIN]),
  validationMiddleware(orderValidators.addOrderSchema),
  expressAsyncHandler(orderController.addOrder)
);

router.post(
  "/convertCartToOrder",
  auth([systemRoles.USER]),
  validationMiddleware(orderValidators.convertCartToOrderSchema),
  expressAsyncHandler(orderController.convertCartToOrder)
);

router.put(
  "/orderDelivery/:orderId",
  auth([systemRoles.ADMIN, systemRoles.SUPER_ADMIN, systemRoles.DELEVER_ROLE]),
  validationMiddleware(orderValidators.orderIdSchema),
  expressAsyncHandler(orderController.orderDelivery)
);

router.post(
  "/payWithStripe/:orderId",
  auth([systemRoles.USER]),
  validationMiddleware(orderValidators.payWithStripeSchema),
  expressAsyncHandler(orderController.payWithStripe)
);

router.post(
  "/payWithPaymob/:orderId",
  auth([systemRoles.USER]),
  validationMiddleware(orderValidators.payWithStripeSchema),
  expressAsyncHandler(orderController.payWithPaymob)
);

// Called by Paymob's servers (no JWT); authenticated by the HMAC signature instead.
router.post("/paymob/webhook", expressAsyncHandler(orderController.paymobWebhook));

router.get(
  "/admin/all",
  auth([systemRoles.ADMIN, systemRoles.SUPER_ADMIN]),
  expressAsyncHandler(orderController.adminListOrders)
);

router.get(
  "/admin/stats",
  auth([systemRoles.ADMIN, systemRoles.SUPER_ADMIN]),
  expressAsyncHandler(orderController.adminStats)
);

router.post(
  "/refund/:orderId",
  auth([systemRoles.SUPER_ADMIN, systemRoles.ADMIN]),
  expressAsyncHandler(orderController.refundOrder)
);

router.post(
  "/cancelOrder",
  auth([systemRoles.USER]),
  validationMiddleware(orderValidators.cancelOrderSchema),
  expressAsyncHandler(orderController.cancelOrder)
);

router.get(
  "/getOrderById/:orderId",
  auth([systemRoles.USER, systemRoles.ADMIN, systemRoles.SUPER_ADMIN]),
  validationMiddleware(orderValidators.orderIdSchema),
  expressAsyncHandler(orderController.getOrderById)
);

router.get(
  "/getAllOrders",
  auth([systemRoles.USER]),
  expressAsyncHandler(orderController.getAllOrders)
);

export default router;
