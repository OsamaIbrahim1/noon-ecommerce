import { Router } from "express";
import expressAsyncHandler from "express-async-handler";
import { auth } from "../../middlewares/auth.middleware.js";
import { systemRoles } from "../../utils/system-role.js";
import { validationMiddleware } from "../../middlewares/validation.middleware.js";
import * as controller from "./wishlist.controller.js";
import * as validators from "./wishlist.validation-Schema.js";

const router = Router();
const customers = auth([systemRoles.USER]);

router.get("/", customers, expressAsyncHandler(controller.getWishlist));
router.post("/:productId", customers, validationMiddleware(validators.wishlistItemSchema), expressAsyncHandler(controller.addToWishlist));
router.delete("/:productId", customers, validationMiddleware(validators.wishlistItemSchema), expressAsyncHandler(controller.removeFromWishlist));

export default router;
