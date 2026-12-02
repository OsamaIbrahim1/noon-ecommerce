import Joi from "joi";
import { generalRules } from "../../utils/general.validation.rule.js";

export const wishlistItemSchema = {
  params: Joi.object({ productId: generalRules.dbId.required() }),
};
