// OpenAPI 3 spec, built from a compact route table so adding an endpoint is one line.
// Served at /docs (Swagger UI) and /docs.json.

const str = { type: "string" };
const num = { type: "number" };
const int = { type: "integer" };
const bool = { type: "boolean" };
const id = { type: "string", example: "665f1c2e8f1b2a0012345678" };

const obj = (properties, required = []) => ({ type: "object", properties, required });

// [METHOD, path, tag, summary, access, options]
// access: "public" | "user" | "admin" | "superadmin" | "staff" | custom text
// options: { body, query, file }  (path params are read from ":name" in the path)
const routes = [
  // ---- Auth
  ["POST", "/auth/signup", "Auth", "Register (always creates a normal user)", "public", {
    body: obj({ username: str, email: { type: "string", format: "email" }, password: { type: "string", minLength: 6 },
      phoneNumber: { type: "string", example: "01000000000" }, address: str, age: { type: "integer", minimum: 18 } },
      ["username", "email", "password", "phoneNumber", "address", "age"]) }],
  ["GET", "/auth/verify-email", "Auth", "Verify e-mail with the token sent by mail", "public", { query: { token: str } }],
  ["PATCH", "/category/rename/:categoryId", "Categories", "Rename a category", "admin", { body: obj({ name: str }, ["name"]) }],
  ["PATCH", "/subCategory/rename/:subCategoryId", "Sub-categories", "Rename a sub-category", "admin", { body: obj({ name: str }, ["name"]) }],
  ["PATCH", "/brand/rename/:brandId", "Brands", "Rename a brand", "admin", { body: obj({ name: str }, ["name"]) }],
  ["PUT", "/category/updateImage/:categoryId", "Categories", "Replace the category image", "admin", { file: {} }],
  ["PUT", "/subCategory/updateImage/:subCategoryId", "Sub-categories", "Replace the sub-category image", "admin", { file: {} }],
  ["PUT", "/brand/updateImage/:brandId", "Brands", "Replace the brand logo", "admin", { file: {} }],
  ["GET", "/product/search", "Products", "Storefront search: filters, sorting and pagination", "public", { query: { q: str, categoryId: id, subCategoryId: id, brandId: id, minPrice: num, maxPrice: num, minRate: num, inStock: bool, sort: { type: "string", enum: ["newest", "price_asc", "price_desc", "rate", "discount"] }, page: int, size: int } }],
  ["GET", "/product/related/:productId", "Products", "Up to 8 related products (same brand, then sub-category, then category)", "public"],
  ["GET", "/wishlist", "Wishlist", "My wishlist", "user"],
  ["POST", "/wishlist/:productId", "Wishlist", "Add a product (idempotent)", "user"],
  ["DELETE", "/wishlist/:productId", "Wishlist", "Remove a product", "user"],
  ["POST", "/auth/resendVerification", "Auth", "Send the confirmation e-mail again (same answer for unknown or verified e-mails)", "public", { body: obj({ email: str }, ["email"]) }],
  ["POST", "/auth/signin", "Auth", "Login, returns a JWT (valid 1 day)", "public", {
    body: obj({ email: str, password: str }, ["email", "password"]) }],
  ["PUT", "/auth/update", "Auth", "Update own profile", "user", {
    body: obj({ username: str, email: str, phoneNumber: str, address: str, age: int }) }],
  ["DELETE", "/auth/delete", "Auth", "Delete own account", "user"],
  ["GET", "/auth/getUserData", "Auth", "Get own profile", "user"],
  ["PATCH", "/auth/updatepassword", "Auth", "Change password", "user", {
    body: obj({ password: str, newPassword: str }, ["password", "newPassword"]) }],
  ["PATCH", "/auth/softDelete", "Auth", "Deactivate own account", "user"],
  ["POST", "/auth/forgetPassword", "Auth", "Send a reset-password e-mail", "public", { body: obj({ email: str }, ["email"]) }],
  ["POST", "/auth/resetPassword/:token", "Auth", "Set a new password using the e-mailed token", "public", {
    body: obj({ newPassword: str }, ["newPassword"]) }],

  ["GET", "/auth/admin/users", "Admin", "List users (search, filter by role, paginated)", "admin", { query: { search: str, role: str, page: int, size: int } }],
  ["PATCH", "/auth/admin/users/:userId/role", "Admin", "Change a user's role (user / admin / deliever)", "superadmin", { body: obj({ role: str }, ["role"]) }],
  ["PATCH", "/auth/admin/users/:userId/status", "Admin", "Deactivate or re-activate an account", "admin", { body: obj({ isDeleted: bool }, ["isDeleted"]) }],

  // ---- Categories
  ["POST", "/category/addCategory", "Categories", "Create category (image upload)", "superadmin", { file: { name: str } }],
  ["PUT", "/category/updateCategory/:categoryId", "Categories", "Update category", "superadmin", { file: { name: str, oldPublicId: str } }],
  ["DELETE", "/category/deleteCategory/:categoryId", "Categories", "Delete category (and its sub-categories/brands)", "superadmin"],
  ["GET", "/category/categories", "Categories", "List categories", "user"],
  ["GET", "/category/getAllCategoryWithSubCategoryWithBrand", "Categories", "Categories with nested sub-categories and brands", "user"],
  ["GET", "/category/getAllData", "Categories", "Public catalogue tree", "public"],
  ["GET", "/category/getAllSubCategories", "Categories", "Sub-categories of a category", "user", { query: { categoryId: id } }],
  ["GET", "/category/getCategoryById/:categoryId", "Categories", "Get one category", "user"],
  ["GET", "/category/getAllBrandForCategory/:categoryId", "Categories", "Brands of a category", "user"],
  ["GET", "/category/getAllCategoryWithPagination", "Categories", "Paginated categories", "public", { query: { page: int, size: int } }],

  // ---- Sub-categories
  ["POST", "/subCategory/addSubCategory/:categoryId", "Sub-categories", "Create sub-category", "admin", { file: { name: str } }],
  ["PUT", "/subCategory/updateSubCategory", "Sub-categories", "Update sub-category", "admin", { query: { subCategoryId: id }, file: { name: str, oldPublicId: str } }],
  ["DELETE", "/subCategory/deleteSubCategory", "Sub-categories", "Delete sub-category", "admin", { query: { subCategoryId: id } }],
  ["GET", "/subCategory/getAllSubcategoriesWithBrands", "Sub-categories", "Sub-categories with their brands", "public"],
  ["GET", "/subCategory/getCategoryById/:SubCategoryId", "Sub-categories", "Get one sub-category", "user"],
  ["GET", "/subCategory/getAllBrands/:subCategoryId", "Sub-categories", "Brands of a sub-category", "user"],
  ["GET", "/subCategory/getAllSubCategoriesWithPagination", "Sub-categories", "Paginated sub-categories", "public", { query: { page: int, size: int } }],

  // ---- Brands
  ["POST", "/brand/addBrand", "Brands", "Create brand", "admin", { query: { categoryId: id, subCategoryId: id }, file: { name: str } }],
  ["PUT", "/brand/updateBrand", "Brands", "Update brand", "admin", { query: { brandId: id }, file: { name: str, oldPublicId: str } }],
  ["DELETE", "/brand/deleteBrand/:brandId", "Brands", "Delete brand", "admin"],
  ["GET", "/brand/getBrands", "Brands", "List brands", "user"],
  ["GET", "/brand/getBrandById/:brandId", "Brands", "Get one brand", "user"],
  ["GET", "/brand/getAllBrandsWithPagination", "Brands", "Paginated brands", "user", { query: { page: int, size: int } }],

  // ---- Products
  ["POST", "/product/addProduct", "Products", "Create product (up to 3 images)", "admin", {
    query: { categoryId: id, subCategoryId: id, brandId: id },
    file: { title: str, desc: str, basePrice: num, discount: num, stock: int } }],
  ["PUT", "/product/updateProduct", "Products", "Update product", "staff", { query: { productId: id }, file: { title: str, desc: str, basePrice: num, discount: num, stock: int } }],
  ["POST", "/product/addImages", "Products", "Add images to a product (max 5 in total)", "staff", { query: { productId: id } }],
  ["DELETE", "/product/deleteImage", "Products", "Remove one image (a product keeps at least one)", "staff", { query: { productId: id, publicId: str } }],
  ["DELETE", "/product/deleteProduct", "Products", "Delete product", "staff", { query: { productId: id } }],
  ["GET", "/product/getProductById/:productId", "Products", "Get one product with reviews", "public"],
  ["GET", "/product/searchWithAnyField", "Products", "Search by any field", "public", {
    body: obj({ title: str, desc: str, basePrice: num, discount: num, stock: int, appliedPrice: num }) }],
  ["GET", "/product/getProduct", "Products", "Search / sort / filter / paginate", "public", { query: { page: int, size: int, sort: str, title: str, desc: str, priceFrom: num, priceTo: num } }],
  ["GET", "/product/getAllProduct", "Products", "List all products", "user"],
  ["GET", "/product/productsForTwoSpecificBrands", "Products", "Products of two brands", "public", { body: obj({ brand_1: id, brand_2: id }) }],
  ["GET", "/product/productsForSpecificBrand/:brandId", "Products", "Products of a brand", "user"],
  ["GET", "/product/getProductsCategory/:categoryId", "Products", "Products of a category", "user"],

  // ---- Cart
  ["POST", "/cart/addProductToCart", "Cart", "Add a product (or increase its quantity)", "user", {
    body: obj({ productId: id, quantity: { type: "integer", minimum: 1 } }, ["productId", "quantity"]) }],
  ["DELETE", "/cart/removeFromCart/:productId", "Cart", "Remove a product", "user"],
  ["GET", "/cart/getCartData", "Cart", "Get own cart", "user"],
  ["DELETE", "/cart/clearCart/:cartId", "Cart", "Empty the cart", "user"],

  // ---- Coupons
  ["POST", "/coupon/addCoupon", "Coupons", "Create coupon and assign it to users", "admin", {
    body: obj({ couponCode: str, couponAmount: num, isFixed: bool, isPercentage: bool, fromDate: { type: "string", format: "date-time" },
      toDate: { type: "string", format: "date-time" },
      Users: { type: "array", items: obj({ userId: id, maxUsage: int }) } },
      ["couponCode", "couponAmount", "fromDate", "toDate"]) }],
  ["GET", "/coupon/getCouponById/:couponId", "Coupons", "Get one coupon", "admin"],
  ["GET", "/coupon/getAllCouponsWithPagination", "Coupons", "Paginated coupons", "admin", { query: { page: int, size: int } }],
  ["PATCH", "/coupon/enableAndDesableCoupon", "Coupons", "Toggle a coupon on/off", "admin", { query: { couponId: id } }],
  ["GET", "/coupon/getAllDisabledCoupons", "Coupons", "Disabled coupons", "superadmin"],
  ["GET", "/coupon/getAllEnabledCoupons", "Coupons", "Enabled coupons", "superadmin"],
  ["PUT", "/coupon/updateCoupons", "Coupons", "Update a coupon", "admin", {
    query: { couponId: id }, body: obj({ couponAmount: num, couponStatus: { type: "string", enum: ["valid", "expired"] },
      couponCondition: { type: "string", enum: ["enabled", "disabled"] }, fromDate: str, toDate: str }) }],

  // ---- Orders
  ["POST", "/order/addOrder", "Orders", "Order a single product", "user", {
    body: obj({ product: id, quantity: { type: "integer", minimum: 1 }, couponCode: str,
      paymentMethod: { type: "string", enum: ["Cash", "Stripe", "Paymob"] }, phoneNumbers: str, address: str, city: str, postalCode: str, country: str },
      ["product", "quantity", "paymentMethod", "phoneNumbers", "address", "city", "postalCode", "country"]) }],
  ["POST", "/order/convertCartToOrder", "Orders", "Turn the cart into an order (reserves stock atomically)", "user", {
    body: obj({ couponCode: str, paymentMethod: { type: "string", enum: ["Cash", "Stripe", "Paymob"] }, phoneNumbers: str, address: str, city: str, postalCode: str, country: str },
      ["paymentMethod", "phoneNumbers", "address", "city", "postalCode", "country"]) }],
  ["POST", "/order/payWithStripe/:orderId", "Orders", "Create a Stripe Checkout session for a pending Stripe order", "user"],
  ["POST", "/order/webhook", "Orders", "Stripe webhook (signature verified, idempotent)", "public"],
  ["POST", "/order/payWithPaymob/:orderId", "Orders", "Start a Paymob payment for a pending Paymob order; returns the hosted checkout URL", "user"],
  ["POST", "/order/paymob/webhook", "Orders", "Paymob transaction callback (HMAC-SHA512 in ?hmac=, idempotent, amount-checked)", "public", { query: { hmac: str } }],
  ["GET", "/order/admin/all", "Admin", "All orders with customer, filter by status, paginated", "admin", { query: { status: str, page: int, size: int } }],
  ["GET", "/order/admin/stats", "Admin", "Dashboard numbers: totals, daily sales, top products, low stock (?days=7..90)", "admin", { query: { days: int } }],
  ["PUT", "/order/orderDelivery/:orderId", "Orders", "Mark a Paid/Placed order as delivered", "staff"],
  ["POST", "/order/refund/:orderId", "Orders", "Refund a paid Stripe order and restock (Paymob: use the Paymob dashboard)", "admin"],
  ["POST", "/order/cancelOrder", "Orders", "Cancel own Pending/Placed order within 24h (restocks)", "user", { query: { orderId: id } }],
  ["GET", "/order/getOrderById/:orderId", "Orders", "Get an order (owner or admin)", "user"],
  ["GET", "/order/getAllOrders", "Orders", "Own orders, newest first", "user"],

  // ---- Reviews
  ["POST", "/review/addReview/:productId", "Reviews", "Review a product you received", "user", {
    body: obj({ reviewRate: { type: "integer", minimum: 1, maximum: 5 }, reviewComment: str }, ["reviewRate"]) }],
  ["DELETE", "/review/deleteReview/:reviewId", "Reviews", "Delete own review", "user"],
  ["GET", "/review/getAllReviewsforProduct/:productId", "Reviews", "Reviews of a product", "user"],

  // ---- System
  ["GET", "/health", "System", "Liveness probe", "public"],
];

const ACCESS_TEXT = {
  public: "Public",
  user: "Any logged-in user",
  staff: "admin / superadmin (orderDelivery also: deliver)",
  admin: "admin / superadmin",
  superadmin: "superadmin",
};

function buildOperation([method, path, tag, summary, access, opts = {}]) {
  const parameters = [...path.matchAll(/:(\w+)/g)].map(([, name]) => ({
    name, in: "path", required: true, schema: str,
  }));
  for (const [name, schema] of Object.entries(opts.query ?? {})) {
    parameters.push({ name, in: "query", schema });
  }

  const operation = {
    tags: [tag],
    summary,
    description: `**Access:** ${ACCESS_TEXT[access] ?? access}`,
    parameters,
    responses: {
      200: { description: "Success" },
      400: { description: "Validation error" },
    },
  };

  if (opts.body) {
    operation.requestBody = { required: true, content: { "application/json": { schema: opts.body } } };
  }
  if (opts.file) {
    operation.requestBody = {
      content: {
        "multipart/form-data": {
          schema: { type: "object", properties: { ...opts.file, image: { type: "string", format: "binary" } } },
        },
      },
    };
  }
  if (access !== "public") {
    operation.security = [{ accessToken: [] }];
    operation.responses[401] = { description: "Missing / invalid / expired token" };
    operation.responses[403] = { description: "Role not allowed" };
  }
  return operation;
}

const paths = {};
for (const route of routes) {
  const swaggerPath = route[1].replace(/:(\w+)/g, "{$1}");
  (paths[swaggerPath] ??= {})[route[0].toLowerCase()] = buildOperation(route);
}

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Noon Store API",
    version: "2.0.0",
    description:
      "E-commerce REST API (Express, MongoDB, Stripe, Cloudinary).\n\n" +
      "**Auth:** call `POST /auth/signin`, then click *Authorize* and paste `<TOKEN_PREFIX><token>` " +
      "(the value of `TOKEN_PREFIX` from your `.env`, directly followed by the JWT). " +
      "The token is sent in the `accesstoken` header.",
  },
  servers: [{ url: "/" }],
  components: {
    securitySchemes: {
      accessToken: { type: "apiKey", in: "header", name: "accesstoken" },
    },
  },
  paths,
};
