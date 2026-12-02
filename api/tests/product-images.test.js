import { describe, it, expect } from "vitest";
import { api, authed, createUser, createProduct } from "./helpers.js";
import Category from "../DB/models/category.model.js";
import SubCategory from "../DB/models/Sub-Category.model.js";
import Brand from "../DB/models/brand.model.js";

// 1x1 transparent PNG
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64"
);
const attach = (req, n = 1) => {
  for (let i = 0; i < n; i += 1) req.attach("image", PNG, { filename: `p${i}.png`, contentType: "image/png" });
  return req;
};

describe("product images", () => {
  it("is closed to normal users", async () => {
    const user = await createUser();
    const product = await createProduct();
    const res = await attach(api().post("/product/addImages").query({ productId: product._id.toString() }).set(authed(user)));
    expect(res.status).toBe(403);
  });

  it("adds images (stored locally without Cloudinary) and removes them", async () => {
    const admin = await createUser("superadmin");
    const product = await createProduct();
    const q = { productId: product._id.toString() };

    const added = await attach(api().post("/product/addImages").query(q).set(authed(admin)), 2);
    expect(added.status).toBe(200);
    expect(added.body.data.Images).toHaveLength(3);
    const local = added.body.data.Images.find((i) => i.public_id.startsWith("local/"));
    expect(local.secure_url.startsWith("data:image/png;base64,")).toBe(true);

    const removed = await api().delete("/product/deleteImage").query({ ...q, publicId: local.public_id }).set(authed(admin));
    expect(removed.status).toBe(200);
    expect(removed.body.data.Images).toHaveLength(2);
  });

  it("refuses to remove the last image, an unknown image, or to exceed 5 images", async () => {
    const admin = await createUser("superadmin");
    const product = await createProduct();
    const q = { productId: product._id.toString() };

    const last = await api().delete("/product/deleteImage").query({ ...q, publicId: product.Images[0].public_id }).set(authed(admin));
    expect(last.status).toBe(400);

    const unknown = await api().delete("/product/deleteImage").query({ ...q, publicId: "nope" }).set(authed(admin));
    expect(unknown.status).toBe(404);

    const tooMany = await attach(api().post("/product/addImages").query(q).set(authed(admin)), 5);
    expect(tooMany.status).toBe(400);
  });

  it("requires a file", async () => {
    const admin = await createUser("superadmin");
    const product = await createProduct();
    const res = await api().post("/product/addImages").query({ productId: product._id.toString() }).set(authed(admin));
    expect(res.status).toBe(400);
  });
});

describe("category, sub-category and brand images", () => {
  const img = (n) => ({ secure_url: `data:image/svg+xml;utf8,<svg/>`, public_id: `seed/${n}` });

  async function catalogue(admin) {
    const category = await Category.create({ name: "Phones", slug: "phones", Image: img("c"), folderId: "c1", addedBy: admin._id });
    const sub = await SubCategory.create({ name: "Android", slug: "android", Image: img("s"), folderId: "s1", addedBy: admin._id, categoryId: category._id });
    const brand = await Brand.create({ name: "Samsung", slug: "samsung-android", Image: img("b"), folderId: "b1", addedBy: admin._id, subCategoryId: sub._id, categoryId: category._id });
    return { category, sub, brand };
  }
  const put = (path, user) =>
    api().put(path).set(authed(user)).attach("image", PNG, { filename: "x.png", contentType: "image/png" });

  it("replaces the image of each one and keeps the parent links intact", async () => {
    const admin = await createUser("admin");
    const { category, sub, brand } = await catalogue(admin);

    for (const [path, Model, id] of [
      [`/category/updateImage/${category._id}`, Category, category._id],
      [`/subCategory/updateImage/${sub._id}`, SubCategory, sub._id],
      [`/brand/updateImage/${brand._id}`, Brand, brand._id],
    ]) {
      const res = await put(path, admin);
      expect(res.status).toBe(200);
      const saved = await Model.findById(id);
      expect(saved.Image.public_id.startsWith("local/")).toBe(true);
      expect(saved.Image.secure_url.startsWith("data:image/png;base64,")).toBe(true);
    }
    const savedBrand = await Brand.findById(brand._id);
    expect(savedBrand.categoryId.toString()).toBe(category._id.toString());
    expect(savedBrand.subCategoryId.toString()).toBe(sub._id.toString());
    expect((await SubCategory.findById(sub._id)).categoryId.toString()).toBe(category._id.toString());
  });

  it("rejects normal users, missing files, bad ids and unknown records", async () => {
    const admin = await createUser("admin");
    const user = await createUser();
    const { category } = await catalogue(admin);

    expect((await put(`/category/updateImage/${category._id}`, user)).status).toBe(403);
    expect((await api().put(`/category/updateImage/${category._id}`).set(authed(admin))).status).toBe(400);
    expect((await put("/category/updateImage/not-an-id", admin)).status).toBe(400);
    expect((await put("/brand/updateImage/507f1f77bcf86cd799439011", admin)).status).toBe(404);
  });
});
