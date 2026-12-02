import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.js";
import User from "../DB/models/user.model.js";
import Product from "../DB/models/product.model.js";

export const app = createApp();
export const api = () => request(app);

let counter = 0;

export async function createUser(role = "user", overrides = {}) {
  counter += 1;
  return User.create({
    username: `user${counter}`,
    email: `user${counter}@example.com`,
    password: bcryptjs.hashSync("Passw0rd!", 4),
    phoneNumber: "01000000000",
    address: "Cairo",
    age: 25,
    role,
    isEmailVerified: true,
    ...overrides,
  });
}

export const tokenFor = (user) =>
  `${process.env.TOKEN_PREFIX}${jwt.sign({ id: user._id }, process.env.JWT_SECRET_LOGIN, { expiresIn: "1h" })}`;

export const authed = (user) => ({ accesstoken: tokenFor(user) });

export async function createProduct(overrides = {}) {
  const oid = () => new mongoose.Types.ObjectId();
  const unique = new mongoose.Types.ObjectId().toString();
  return Product.create({
    title: "Phone",
    slug: "phone",
    folderId: unique,
    basePrice: 100,
    discount: 10,
    appliedPrice: 90,
    stock: 5,
    Images: [{ secure_url: "https://example.com/p.jpg", public_id: `img-${unique}` }],
    addedBy: oid(),
    categoryId: oid(),
    brandId: oid(),
    subCategoryId: oid(),
    ...overrides,
  });
}

export const shipping = {
  paymentMethod: "Cash",
  phoneNumbers: "01000000000",
  address: "1 Tahrir St",
  city: "Cairo",
  postalCode: "11511",
  country: "Egypt",
};
