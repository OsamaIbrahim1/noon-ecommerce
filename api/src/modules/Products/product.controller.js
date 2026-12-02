import slugify from "slugify";
import Brand from "../../../DB/models/brand.model.js";
import { systemRoles } from "../../utils/system-role.js";
import cloudinaryConnection from "../../utils/cloudinary.js";
import generateUniqueString from "../../utils/generate-Unique-String.js";
import Product from "../../../DB/models/product.model.js";
import { APIFeature } from "../../utils/api-features.js";
import cache from "../../utils/cache.js";
import fs from "node:fs/promises";

//================================= add product =================================//
/**
 * * destructure  data from body and query and authUser
 * * find brand and category and subCategory
 * * role = admin , brand owner
 * * generate the slug
 * * count appliedPrice
 * * uploade images Product
 * * Create new product
 * * response successfully
 */
export const addProduct = async (req, res, next) => {
  // * destructure  data from body and query and authUser
  const { title, desc, basePrice, discount, stock, specs } = req.body;
  const { categoryId, subCategoryId, brandId } = req.query;
  const addedBy = req.authUser._id;

  // * find brand and category and subCategory
  const brand = await Brand.findById(brandId);
  if (!brand) {
    return next(new Error("Brand not found", { cause: 404 }));
  }

  if (!brand.categoryId.equals(categoryId)) {
    return next(new Error("Category not found", { cause: 404 }));
  }
  if (!brand.subCategoryId.equals(subCategoryId)) {
    return next(new Error("subCategoryId not found", { cause: 404 }));
  }

  // * role = admin , brand owner
  if (
    req.authUser.role !== systemRoles.SUPER_ADMIN &&
    !brand.addedBy.equals(addedBy)
  ) {
    return next(
      new Error("You are not allowed to add product to this brand", {
        cause: 404,
      })
    );
  }

  // * generate the slug
  const slug = slugify(title, { lower: true, replacement: "-" });

  // * count appliedPrice
  const appliedPrice = basePrice - basePrice * ((discount || 0) / 100);

  // * uploade images Product
  if (!req.files?.length) {
    return next(new Error("Image is required", { cause: 400 }));
  }
  const folderId = generateUniqueString(4);
  let Images = [];
  const folder = brand.Image.public_id.split(`${brand.folderId}/`)[0];
  for (const file of req.files) {
    const { secure_url, public_id } =
      await cloudinaryConnection().uploader.upload(file.path, {
        folder: folder + `${brand.folderId}/Products/${folderId}`,
      });
    Images.push({ secure_url, public_id });
  }
  req.folder = folder + `${brand.folderId}/Products/${folderId}`;

  // * Create new product
  const product = {
    title,
    desc,
    slug,
    basePrice,
    discount,
    appliedPrice,
    stock,
    specs: JSON.parse(specs),
    categoryId,
    subCategoryId,
    brandId,
    addedBy,
    Images,
    folderId,
  };
  const createProduct = await Product.create(product);
  req.savedDocuments = { model: Product, _id: createProduct._id };

  // * response successfully
  res.status(201).json({
    success: true,
    message: "Product created successfully",
    data: createProduct,
  });
};

//================================= update product =================================//
/**
 * * destructure data from body and authUser
 * * find product by _id
 * * authorized update product
 * * if user wants to update title product
 * * if user wants to update description product
 * * if user wants to update stock product
 * * if user wants to update specs product
 * * if user wants to update price product
 * * if user wants to update image product
 * * update image and use same public id and folder id
 * * save updates product
 * * response successfully
 */
export const updateProduct = async (req, res, next) => {
  // * destructure data from body and authUser
  const { title, desc, basePrice, discount, stock, specs, oldPublicId } =
    req.body;
  const { productId } = req.query;
  const { _id } = req.authUser;

  // * find product by _id
  const product = await Product.findById(productId);
  if (!product) return next(new Error("Product not found", { cause: 404 }));

  // * authorized update product
  if (
    req.authUser.role !== systemRoles.SUPER_ADMIN &&
    product.addedBy.toString() !== String(_id)
  ) {
    return next(
      new Error("You are not allowed to update Product", { cause: 401 })
    );
  }

  // * if user wants to update title product
  if (title) {
    product.title = title;
    product.slug = slugify(title, { lower: true, replacement: "-" });
  }

  // * if user wants to update description product
  if (desc) product.desc = desc;

  // * if user wants to update stock product
  if (stock !== undefined) product.stock = stock;

  // * if user wants to update specs product
  if (specs) product.specs = JSON.parse(specs);

  // * if user wants to update price product
  const newBase = basePrice ?? product.basePrice;
  const newDiscount = discount ?? product.discount;
  product.appliedPrice = newBase * (1 - newDiscount / 100);
  product.discount = newDiscount;
  product.basePrice = newBase;

  // * if user wants to update image product
  if (oldPublicId) {
    if (!req.file) return next(new Error(`Image is required`, { cause: 400 }));

    const folderPath = product.Images[0].public_id.split(
      `${product.folderId}/`
    )[0];
    const newPublicId = oldPublicId.split(`${product.folderId}/`)[1];

    // * update image and use same public id  and folder id
    const { secure_url } = await cloudinaryConnection().uploader.upload(
      req.file.path,
      {
        folder: folderPath + `${product.folderId}`,
        public_id: newPublicId,
      }
    );
    product.Images.map((img) => {
      if (img.public_id === oldPublicId) img.secure_url = secure_url;
    });
    req.folder = folderPath + `${product.folderId}`;
  }

  // * save updates product
  product.updatedBy = _id;
  await product.save();
  // * response successfully
  res
    .status(200)
    .json({ success: true, message: `Successfully updated`, data: product });
};

//================================= delete product =================================//
/**
 * * destructure data from authUser and query
 * * check if product is already exists
 * * check if user super admin or owner this product to delete product
 * * delete images
 * * delete product
 * * response successfully
 */
export const deleteProduct = async (req, res, next) => {
  // * destructure data from authUser and query
  const { productId } = req.query;
  const { _id } = req.authUser;

  // * check if product is already exists
  const product = await Product.findById(productId);
  if (!product) {
    return next({ message: "product not found", cause: 404 });
  }

  // * check if user super admin or owner this product to delete product
  if (
    product.addedBy.toString() !== String(_id).toString() &&
    req.authUser.role !== systemRoles.SUPER_ADMIN
  ) {
    return next({ message: "you can't delete a product", cause: 400 });
  }

  // * delete images
  const pathFolder = product.Images[0].public_id.split(
    `${product.folderId}/`
  )[0];

  await cloudinaryConnection().api.delete_resources_by_prefix(
    pathFolder + `${product.folderId}/`
  );
  await cloudinaryConnection().api.delete_folder(
    pathFolder + `${product.folderId}/`
  );

  // * delete product
  await Product.findByIdAndDelete(productId);

  // * response successfully
  res.status(200).json({
    success: true,
    message: "product deleted successfully",
    data: product,
  });
};

//================================= Get product by id =================================//
/**
 * * destructure data from params
 * * check if product is existing
 * * response successfully
 */
export const getProductById = async (req, res, next) => {
  // * destructure data from params
  const { productId } = req.params;

  // * check if product is existing
  const product = await Product.findById(productId).populate([
    {
      path: "Reviews",
    },
  ]);
  if (!product) {
    return next({ message: "Product not found", cause: 404 });
  }

  // * response successfully
  res
    .status(200)
    .json({ success: true, message: "Product data", data: product });
};

//================================= Search on product with any field =================================//
/**
 * * destructure data from body
 * * search by any field
 * * response successfully
 */
export const searchWithAnyField = async (req, res, next) => {
  // * destructure data from body
  const { title, desc, basePrice, discount, appliedPrice, stock, rate } =
    req.body;

  // * search by any field
  const product = await Product.find({
    $or: [
      { title: { $regex: title, $options: "i" } },
      { desc },
      { basePrice },
      { discount },
      { appliedPrice },
      { stock },
    ],
  });
  if (!product) {
    return next({ message: "product not found", cause: 404 });
  }

  // * response successfully
  res.status(200).json({
    success: true,
    message: "product found successfully",
    data: product,
  });
};

//================================= get All product  =================================//
/**
 * * get all products
 * * response successfully
 */
export const getProducts = async (req, res, next) => {
  // * get all products (cached 60s; the cache is cleared by any successful write, see cache-invalidation.middleware.js)
  const products = await cache.wrap("catalog:products", 60, () => Product.find().lean());

  // * response successfully
  res
    .status(200)
    .json({ success: true, message: "get all products", data: products });
};

//================================= get All product with pagination =================================//
/**
 * * destructure data from query
 * * find data and paginate it
 * * response successfully
 */
export const getAllProducts = async (req, res, next) => {
  //  * destructure data from query
  const { page, size, sort, ...search } = req.query;

  // * find data and paginate it
  const features = new APIFeature(req.query, Product.find()).pagination({
    page,
    size,
  });

  const products = await features.mongooseQuery;

  // * response successfully
  res
    .status(200)
    .json({ success: true, message: "get all products", data: products });
};

//============================== all products for 2 specific brands using ( in operator) =================================//
/**
 * * destructure data from query
 * * get all products for the specified brands
 * * response successfully
 */
export const productsForTwoSpecificBrands = async (req, res, next) => {
  // * destructure data from query
  const { brand_1, brand_2 } = req.query;

  // * get all products for the specified brands
  const products = await Product.find({ brandId: [brand_1, brand_2] });
  if (!products.length) {
    return next({ message: "products not found", cause: 404 });
  }

  // * response successfully
  res
    .status(200)
    .json({ success: true, message: "Product found", data: products });
};

//======================================== get all products for specific brand ========================================//
/**
 * * destructure data from params
 * * check if brand is already exists
 * * get all products for the specified brand
 * * response successfully
 */
export const productsForSpecificBrand = async (req, res, next) => {
  // * destructure data from params
  const { brandId } = req.params;

  // * check if brand is already exists
  const brand = await Brand.findById(brandId);
  if (!brand) {
    return next({ message: "Brand not found", cause: 404 });
  }

  // * get all products for the specified brand
  const products = await Product.find({ brandId });
  if (products.length === 0) {
    return res.status(200).json({
      success: false,
      message: "No products found for this brand",
    });
  }

  // * response success
  res
    .status(200)
    .json({ success: true, message: "Products found", data: products });
};

//========================= get Products Category ==========================//
/**
 * * destructure data from params
 * * check if category is already exists
 * * response successfully
 */
export const getProductsCategory = async (req, res, next) => {
  // * destructure data from params
  const { categoryId } = req.params;

  // * check if category is already exists
  const products = await Product.find({ categoryId });

  // * response successfully
  res
    .status(200)
    .json({ success: true, message: "products found", data: products });
};

//================================= product images (add / remove) =================================//
const MAX_IMAGES = 5;
const MAX_LOCAL_IMAGE_BYTES = 1024 * 1024;
const isLocalImage = (publicId) => /^(seed|local)\//.test(publicId);

const findEditableProduct = async (req, next) => {
  const product = await Product.findById(req.query.productId);
  if (!product) return void next(new Error("Product not found", { cause: 404 }));
  if (req.authUser.role !== systemRoles.SUPER_ADMIN && product.addedBy.toString() !== String(req.authUser._id)) {
    return void next(new Error("You are not allowed to update Product", { cause: 401 }));
  }
  return product;
};

const removeTempFiles = (files) => Promise.allSettled((files || []).map((f) => fs.unlink(f.path)));

// POST /product/addImages?productId=   (multipart, field "image", up to 5 in total per product)
// With Cloudinary credentials the files go to Cloudinary. Without them (local development only)
// each file is stored inside the document as a data URI (max 1 MB), so the dashboard works offline.
export const addProductImages = async (req, res, next) => {
  const files = req.files || [];
  try {
    if (!files.length) return next(new Error("Image is required", { cause: 400 }));
    const product = await findEditableProduct(req, next);
    if (!product) return;
    if (product.Images.length + files.length > MAX_IMAGES) {
      return next(new Error(`A product can have at most ${MAX_IMAGES} images`, { cause: 400 }));
    }

    const useCloudinary = Boolean(process.env.CLOUD_NAME && process.env.API_KEY && process.env.API_SECRET);
    if (!useCloudinary && process.env.NODE_ENV === "production") {
      return next(new Error("Image storage is not configured (set the Cloudinary variables)", { cause: 503 }));
    }

    const existing = product.Images.find((img) => img.public_id.includes(`${product.folderId}/`));
    const folder = existing
      ? existing.public_id.split(`${product.folderId}/`)[0] + product.folderId
      : `${process.env.MAIN_FOLDER || "noon"}/Products/${product.folderId}`;

    const added = [];
    for (const file of files) {
      if (useCloudinary) {
        const { secure_url, public_id } = await cloudinaryConnection().uploader.upload(file.path, { folder });
        added.push({ secure_url, public_id });
      } else {
        if (file.size > MAX_LOCAL_IMAGE_BYTES) {
          return next(new Error("Without Cloudinary, images must be 1 MB or smaller", { cause: 400 }));
        }
        const bytes = await fs.readFile(file.path);
        added.push({
          secure_url: `data:${file.mimetype};base64,${bytes.toString("base64")}`,
          public_id: `local/${product.folderId}/${generateUniqueString(6)}`,
        });
      }
    }

    product.Images.push(...added);
    product.updatedBy = req.authUser._id;
    await product.save();
    res.status(200).json({ success: true, message: "Images added", data: product });
  } finally {
    await removeTempFiles(files);
  }
};

// DELETE /product/deleteImage?productId=&publicId=   (a product always keeps at least one image)
export const deleteProductImage = async (req, res, next) => {
  const { publicId } = req.query;
  if (!publicId) return next(new Error("publicId is required", { cause: 400 }));
  const product = await findEditableProduct(req, next);
  if (!product) return;

  const image = product.Images.find((img) => img.public_id === publicId);
  if (!image) return next(new Error("Image not found", { cause: 404 }));
  if (product.Images.length <= 1) {
    return next(new Error("A product needs at least one image: add a new one first", { cause: 400 }));
  }

  product.Images = product.Images.filter((img) => img.public_id !== publicId);
  product.updatedBy = req.authUser._id;
  await product.save();

  if (!isLocalImage(publicId)) {
    try {
      await cloudinaryConnection().uploader.destroy(publicId);
    } catch (err) {
      console.warn("Cloudinary cleanup skipped:", err?.message || err);
    }
  }
  res.status(200).json({ success: true, message: "Image removed", data: product });
};

//================================= storefront search (filters + pagination) =================================//
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { appliedPrice: 1, _id: 1 },
  price_desc: { appliedPrice: -1, _id: 1 },
  rate: { rate: -1, _id: 1 },
  discount: { discount: -1, _id: 1 },
};
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /product/search?q=&categoryId=&subCategoryId=&brandId=&minPrice=&maxPrice=&minRate=&inStock=&sort=&page=&size=
export const searchProducts = async (req, res) => {
  const { q = "", categoryId, subCategoryId, brandId, minPrice, maxPrice, minRate, inStock, sort = "newest" } = req.query;
  const page = Math.max(1, Number(req.query.page) || 1);
  const size = Math.min(48, Math.max(1, Number(req.query.size) || 12));

  const filter = {};
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ title: rx }, { desc: rx }];
  }
  if (categoryId) filter.categoryId = categoryId;
  if (subCategoryId) filter.subCategoryId = subCategoryId;
  if (brandId) filter.brandId = brandId;
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.appliedPrice = {};
    if (minPrice !== undefined) filter.appliedPrice.$gte = Number(minPrice);
    if (maxPrice !== undefined) filter.appliedPrice.$lte = Number(maxPrice);
  }
  if (minRate !== undefined) filter.rate = { $gte: Number(minRate) };
  if (String(inStock) === "true") filter.stock = { $gt: 0 };

  const key = `catalog:search:${JSON.stringify([q, categoryId, subCategoryId, brandId, minPrice, maxPrice, minRate, inStock, sort, page, size])}`;
  const result = await cache.wrap(key, 60, async () => {
    const [data, total] = await Promise.all([
      Product.find(filter).sort(SORTS[sort] || SORTS.newest).skip((page - 1) * size).limit(size).lean(),
      Product.countDocuments(filter),
    ]);
    return { data, pagination: { page, size, total, pages: Math.max(1, Math.ceil(total / size)) } };
  });

  res.status(200).json({ success: true, ...result });
};

//================================= related products =================================//
// Same brand first, then the same sub-category, then the same category; never the product itself or sold-out items.
export const getRelatedProducts = async (req, res, next) => {
  const { productId } = req.params;
  const product = await Product.findById(productId).select("brandId subCategoryId categoryId").lean();
  if (!product) return next(new Error("Product not found", { cause: 404 }));

  const LIMIT = 8;
  const data = await cache.wrap(`catalog:related:${productId}`, 60, async () => {
    const picked = [];
    const seen = new Set([String(productId)]);
    for (const scope of [{ brandId: product.brandId }, { subCategoryId: product.subCategoryId }, { categoryId: product.categoryId }]) {
      if (picked.length >= LIMIT) break;
      const rows = await Product.find({ ...scope, stock: { $gt: 0 }, _id: { $nin: [...seen] } })
        .sort({ rate: -1, _id: 1 })
        .limit(LIMIT - picked.length)
        .lean();
      rows.forEach((r) => { seen.add(String(r._id)); picked.push(r); });
    }
    return picked;
  });

  res.status(200).json({ success: true, data });
};
