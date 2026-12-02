// Fills the database with a demo catalogue so the store is not empty:
// categories, sub-categories, brands and products (plus one demo customer).
//
//   npm run seed:data     add anything that is missing (safe to run again)
//   npm run seed:reset    delete the existing catalogue first, then re-create it
//
// The images are small SVG illustrations stored inside the documents, so the seed needs no
// internet connection and no Cloudinary account. Replace them later if you want real photos.
import bcryptjs from "bcryptjs";
import mongoose from "mongoose";
import slugify from "slugify";
import "../src/config/env.js";
import { saltRounds } from "../src/config/env.js";
import User from "../DB/models/user.model.js";
import Category from "../DB/models/category.model.js";
import SubCategory from "../DB/models/Sub-Category.model.js";
import Brand from "../DB/models/brand.model.js";
import Product from "../DB/models/product.model.js";
import Review from "../DB/models/review.model.js";
import { catalog } from "./seed-catalog.js";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed demo data when NODE_ENV=production");
  process.exit(1);
}

const { CONNECTION_URL_HOST, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!CONNECTION_URL_HOST) {
  console.error("Set CONNECTION_URL_HOST in .env");
  process.exit(1);
}

const reset = process.argv.includes("--reset");
const slug = (text) => slugify(text, { lower: true, strict: true });

// ---------- images (SVG data URIs) ----------
const escapeXml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const hashOf = (text) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const wrap = (text, max = 22) => {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    if ((line + " " + word).trim().length > max) {
      lines.push(line.trim());
      line = word;
    } else {
      line += " " + word;
    }
  }
  lines.push(line.trim());
  return lines.slice(0, 3);
};

function svgImage({ label, icon, hue, size = 600 }) {
  const lines = wrap(label)
    .map((l, i) => `<text x="50%" y="${size * 0.74 + i * 34}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="28" font-weight="700" fill="#fff">${escapeXml(l)}</text>`)
    .join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="hsl(${hue},70%,52%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360},70%,32%)"/></linearGradient></defs>` +
    `<rect width="100%" height="100%" fill="url(#g)"/>` +
    `<circle cx="${size * 0.85}" cy="${size * 0.12}" r="${size * 0.22}" fill="#fff" fill-opacity="0.08"/>` +
    `<circle cx="${size * 0.1}" cy="${size * 0.95}" r="${size * 0.3}" fill="#fff" fill-opacity="0.08"/>` +
    `<text x="50%" y="${size * 0.5}" text-anchor="middle" font-size="${size * 0.27}">${icon}</text>` +
    lines +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const image = (key, options) => ({ secure_url: svgImage(options), public_id: `seed/${key}` });

// ---------- helpers ----------
async function owner() {
  let user = await User.findOne({ role: { $in: ["superadmin", "admin"] } });
  if (!user && ADMIN_EMAIL && ADMIN_PASSWORD) {
    user = await User.create({
      username: "admin",
      email: ADMIN_EMAIL.toLowerCase(),
      password: bcryptjs.hashSync(ADMIN_PASSWORD, saltRounds()),
      phoneNumber: "01000000000",
      address: "HQ",
      age: 30,
      role: "superadmin",
      isEmailVerified: true,
    });
    console.log(`created superadmin ${user.email}`);
  }
  if (!user) {
    console.error("No admin account found. Run `npm run seed:admin` first (needs ADMIN_EMAIL and ADMIN_PASSWORD).");
    process.exit(1);
  }
  return user;
}

async function upsert(Model, filter, data) {
  const existing = await Model.findOne(filter);
  if (existing) return [existing, false];
  return [await Model.create(data), true];
}

// ---------- run ----------
await mongoose.connect(CONNECTION_URL_HOST);
const admin = await owner();

if (reset) {
  await Promise.all([Review.deleteMany({}), Product.deleteMany({}), Brand.deleteMany({}), SubCategory.deleteMany({}), Category.deleteMany({})]);
  console.log("existing catalogue deleted");
}

const counts = { categories: 0, subCategories: 0, brands: 0, products: 0 };

for (const cat of catalog) {
  const catSlug = slug(cat.name);
  const [category, madeCat] = await upsert(Category, { slug: catSlug }, {
    name: cat.name,
    slug: catSlug,
    Image: image(`cat-${catSlug}`, { label: cat.name, icon: cat.icon, hue: cat.hue }),
    folderId: `seed-cat-${catSlug}`,
    addedBy: admin._id,
  });
  if (madeCat) counts.categories++;

  for (const sub of cat.subCategories) {
    const subSlug = slug(sub.name);
    const [subCategory, madeSub] = await upsert(SubCategory, { slug: subSlug }, {
      name: sub.name,
      slug: subSlug,
      Image: image(`sub-${subSlug}`, { label: sub.name, icon: sub.icon, hue: (cat.hue + 20) % 360 }),
      folderId: `seed-sub-${subSlug}`,
      addedBy: admin._id,
      categoryId: category._id,
    });
    if (madeSub) counts.subCategories++;

    for (const br of sub.brands) {
      const brandSlug = `${slug(br.name)}-${subSlug}`;
      const [brand, madeBrand] = await upsert(Brand, { slug: brandSlug }, {
        name: br.name,
        slug: brandSlug,
        Image: image(`brand-${brandSlug}`, { label: br.name, icon: "🏷️", hue: hashOf(br.name) % 360 }),
        folderId: `seed-brand-${brandSlug}`,
        addedBy: admin._id,
        subCategoryId: subCategory._id,
        categoryId: category._id,
      });
      if (madeBrand) counts.brands++;

      for (const item of br.products) {
        const productSlug = slug(item.title);
        const folderId = `seed-product-${productSlug}`;
        const exists = await Product.findOne({ folderId });
        if (exists) continue;
        const hue = hashOf(item.title) % 360;
        await Product.create({
          title: item.title,
          desc: item.desc,
          slug: productSlug,
          folderId,
          basePrice: item.price,
          discount: item.discount,
          appliedPrice: Math.round(item.price * (1 - item.discount / 100) * 100) / 100,
          stock: item.stock,
          rate: Math.round((3.6 + (hashOf(item.title) % 14) / 10) * 10) / 10, // 3.6 to 4.9
          Images: [
            image(`${productSlug}-1`, { label: item.title, icon: sub.icon, hue }),
            image(`${productSlug}-2`, { label: br.name, icon: sub.icon, hue: (hue + 60) % 360 }),
          ],
          ...(item.specs ? { specs: item.specs } : {}),
          addedBy: admin._id,
          categoryId: category._id,
          subCategoryId: subCategory._id,
          brandId: brand._id,
        });
        counts.products++;
      }
    }
  }
}

// a ready-made customer for testing the storefront
const demoEmail = (process.env.DEMO_EMAIL || "customer@noonstore.dev").toLowerCase();
const demoPassword = process.env.DEMO_PASSWORD || "Demo@12345";
const demo = await User.findOne({ email: demoEmail });
if (!demo) {
  await User.create({
    username: "demo",
    email: demoEmail,
    password: bcryptjs.hashSync(demoPassword, saltRounds()),
    phoneNumber: "01012345678",
    address: "Giza, Egypt",
    age: 25,
    role: "user",
    isEmailVerified: true,
  });
  console.log(`demo customer: ${demoEmail} / ${demoPassword}`);
}

console.log(
  `done: ${counts.categories} categories, ${counts.subCategories} sub-categories, ${counts.brands} brands, ${counts.products} products added`
);
await mongoose.disconnect();
