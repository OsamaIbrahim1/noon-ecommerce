import Wishlist from "../../../DB/models/wishlist.model.js";
import Product from "../../../DB/models/product.model.js";

const MAX_ITEMS = 200;

// GET /wishlist  -> the products (full documents), newest first. Products deleted since are dropped.
export const getWishlist = async (req, res) => {
  const list = await Wishlist.findOne({ userId: req.authUser._id }).populate({ path: "products", options: { lean: true } });
  const products = (list?.products || []).filter(Boolean).reverse();
  res.status(200).json({ success: true, data: products, ids: products.map((p) => String(p._id)) });
};

// POST /wishlist/:productId  (idempotent: adding twice keeps one copy)
export const addToWishlist = async (req, res, next) => {
  const { productId } = req.params;
  if (!(await Product.exists({ _id: productId }))) return next(new Error("Product not found", { cause: 404 }));

  const existing = await Wishlist.findOne({ userId: req.authUser._id }).select("products");
  if (existing && existing.products.length >= MAX_ITEMS && !existing.products.some((id) => String(id) === productId)) {
    return next(new Error(`Your wishlist is full (${MAX_ITEMS} items)`, { cause: 400 }));
  }

  const list = await Wishlist.findOneAndUpdate(
    { userId: req.authUser._id },
    { $addToSet: { products: productId } },
    { upsert: true, new: true }
  );
  res.status(200).json({ success: true, message: "Added to wishlist", ids: list.products.map(String) });
};

// DELETE /wishlist/:productId  (removing something that is not there is not an error)
export const removeFromWishlist = async (req, res) => {
  const list = await Wishlist.findOneAndUpdate(
    { userId: req.authUser._id },
    { $pull: { products: req.params.productId } },
    { new: true }
  );
  res.status(200).json({ success: true, message: "Removed from wishlist", ids: (list?.products || []).map(String) });
};
