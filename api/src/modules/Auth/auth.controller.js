import bcryptjs from "bcryptjs";
import jwt from "jsonwebtoken";

import User from "../../../DB/models/user.model.js";
import { enqueueEmail as sendEmailService } from "../../utils/queue.js";
import Category from "../../../DB/models/category.model.js";
import SubCategories from "../../../DB/models/Sub-Category.model.js";
import Brand from "../../../DB/models/brand.model.js";
import generateUniqueString from "../../utils/generate-Unique-String.js";
import { saltRounds } from "../../config/env.js";

const publicUser = (user) => {
  const { password, token, forgetCode, ...rest } = user.toObject();
  return rest;
};

//============================= signUp =============================//
/**
 * * destructure the required data from the request body
 * * check if the user already exists in the database using the email
 * * create token for the user
 * * send confirmation email to the user and check if sent
 * * hash password and check password is hashed
 * * create new document in the database
 * * response success
 */
export const signUp = async (req, res, next) => {
  // * destructure the required data from the request body
  const { username, email, password, phoneNumber, address, age } = req.body;

  // * check if the user already exists in the database using the email
  const isEmailDuplicated = await User.findOne({ email });
  if (isEmailDuplicated) {
    return next(
      new Error(`Email already exists, Please try another email`, {
        cause: 409,
      })
    );
  }

  // * create token for the user
  const usertoken = jwt.sign({ email }, process.env.JWT_SECRET_VERIFICATION, {
    expiresIn: "1h",
  });

  // * local development only: skip the confirmation email and mark the user as verified
  const autoVerify = process.env.AUTO_VERIFY_EMAIL === "true";

  // * send confirmation email to the user and check if sent
  if (!autoVerify) {
    const isEmailSent = await sendEmailService({
      to: email,
      subject: "Email Verification",
      message: `
    <h2>Please click on this link to verify your email</h2>
    <a href="${req.protocol}://${req.headers.host}/auth/verify-email?token=${usertoken}">Verify Email</a>
    <p>If the button does not work, copy this link into your browser:</p>
    <p>${req.protocol}://${req.headers.host}/auth/verify-email?token=${usertoken}</p>`,
    });
    if (!isEmailSent)
      return next(
        new Error(`Email is not sent,please try again later`, { cause: 409 })
      );
  }

  // * hash password and check password is hashed
  const hashedPassword = bcryptjs.hashSync(password, saltRounds());
  if (!hashedPassword) {
    return next(new Error(`password not hashed`, { cause: 404 }));
  }

  // * create new document in the database
  const objectUser = {
    username,
    email,
    password: hashedPassword,
    phoneNumber,
    address,
    age,
    ...(autoVerify && { isEmailVerified: true }),
  };
  const newUser = await User.create(objectUser);
  req.savedDocuments = { model: User, _id: newUser._id };
  if (!newUser) return next(new Error(`user not created`, { cause: 404 }));

  // * response success
  res.status(200).json({
    success: true,
    message: "User created successfully",
    data: publicUser(newUser),
  });
};

//============================= Verify Email =============================//
/**
 * * destructure token from query and decode token
 * * get user by email , isEmailVerified  = false and update isEmailVerified = true
 * * response successfully
 */
export const verifyEmail = async (req, res, next) => {
  // * destructure token from query and decode token
  const { token } = req.query;
  let decodedData;
  try {
    decodedData = jwt.verify(token, process.env.JWT_SECRET_VERIFICATION);
  } catch {
    return next({ message: "invalid or expired token", cause: 400 });
  }

  // * get user by email , isEmailVerified  = false and update isEmailVerified = true
  const user = await User.findOneAndUpdate(
    { email: decodedData.email, isEmailVerified: false },
    { isEmailVerified: true },
    { new: true }
  );
  if (!user) return next(new Error(`user not found`, { cause: 404 }));

  // * response successfully
  res.status(201).json({
    success: true,
    message: "Email verified successfully,please try to login",
  });
};

//============================= Sign In =============================//
/**
 * * destructure data from body
 * * check if email already exists
 * * check if password matched
 * * generate token for user
 * * update islogged in = true
 * * response successfully
 */
const MAX_LOGIN_ATTEMPTS = Number(process.env.MAX_LOGIN_ATTEMPTS) || 5;
const LOCK_MINUTES = Number(process.env.LOGIN_LOCK_MINUTES) || 15;

export const login = async (req, res, next) => {
  // * destructure data from body
  const { email, password } = req.body;

  // * find the account (the password is checked first, so this never reveals which e-mails are registered)
  const user = await User.findOne({ email, isDeleted: false }).select("+failedLoginAttempts +lockUntil");

  // * too many wrong passwords: the account is locked for a while, even for the right password
  if (user?.lockUntil && user.lockUntil > new Date()) {
    const retryAfter = Math.ceil((user.lockUntil - Date.now()) / 1000);
    res.set("Retry-After", String(retryAfter));
    return next(
      Object.assign(
        new Error(`Too many failed attempts. Try again in ${Math.ceil(retryAfter / 60)} minute(s) or reset your password`, { cause: 429 }),
        { code: "ACCOUNT_LOCKED" }
      )
    );
  }

  if (!user || !bcryptjs.compareSync(password, user.password)) {
    if (user) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const lock = attempts >= MAX_LOGIN_ATTEMPTS;
      await User.updateOne(
        { _id: user._id },
        { failedLoginAttempts: lock ? 0 : attempts, ...(lock && { lockUntil: new Date(Date.now() + LOCK_MINUTES * 60 * 1000) }) }
      );
    }
    return next(new Error(`Invalid login credentials`, { cause: 401 }));
  }

  if (user.failedLoginAttempts || user.lockUntil) {
    await User.updateOne({ _id: user._id }, { failedLoginAttempts: 0, $unset: { lockUntil: 1 } });
  }

  // * correct password but the e-mail was never confirmed: tell the client so it can offer to resend the link
  if (!user.isEmailVerified) {
    return next(
      Object.assign(
        new Error("Please verify your email first: check your inbox for the confirmation link", { cause: 403 }),
        { code: "EMAIL_NOT_VERIFIED" }
      )
    );
  }

  // * generate token for user
  const token = jwt.sign(
    { id: user._id, isloggedIn: true },
    process.env.JWT_SECRET_LOGIN,
    { expiresIn: "1d" }
  );

  // * update islogged in = true
  user.isloggedIn = true;
  user.token = token;
  await user.save();

  // * response successfully
  res.status(200).json({
    success: true,
    message: "logged in successfully",
    data: { token },
  });
};

//============================= update user =============================//
/**
 * * destructure the required data from the request body and request authUser
 * * check is user already exists
 * * if user wonts to update email
 * * update user and check if updated successfully
 * * response successfully
 */
export const updateUser = async (req, res, next) => {
  // * destructure the required data from the request body and request authUser
  const { username, email, phoneNumber, address, age } = req.body;
  const { _id, email: oldEmail } = req.authUser;

  // * if user wonts to update email
  if (email) {
    if (oldEmail === email) {
      return next(
        new Error("this email is the same old email", { cause: 400 })
      );
    }
    const checkEmail = await User.findOne({ email });
    if (checkEmail) {
      return next(
        new Error("Email already exists,please enter another one.", {
          cause: 400,
        })
      );
    }
  }

  // * update user and check if updated successfully
  const userUpdated = await User.findByIdAndUpdate(
    { _id },
    { username, email, phoneNumber, address, age },
    { new: true }
  );
  if (!userUpdated) return next(new Error("user not updated", { cause: 409 }));

  // * response successfully
  res.status(200).json({
    success: true,
    message: "updated successfully",
    userUpdated,
  });
};

//============================= delete user =============================//
/**
 * * destructure the user data from request headers
 * * find the user and delete them from the database
 * * response successfully
 */
export const deleteUser = async (req, res, next) => {
  // * destructure the user data from request headers
  const { _id } = req.authUser;

  // * find the user and delete them from the database
  const user = await User.findByIdAndDelete(_id);
  if (!user) {
    return next(new Error("User not found", { cause: 404 }));
  }

  // * delete subCategories and Brands
  const categories = await Category.find({ addedBy: _id });
  for (const category of categories) {
    await SubCategories.deleteMany({ categoryId: category._id });
    await Brand.deleteMany({ categoryId: category._id });
  }

  // * delete the category's user deleted
  const deleteCategory = await Category.deleteMany({ addedBy: _id });
  if (!deleteCategory) {
    return next(new Error("Category not deleted", { cause: 409 }));
  }
  // * response successfully
  res
    .status(200)
    .json({ success: true, message: "Successfully deleted", data: user });
};

//============================= get data user =============================//
/**
 * * destructure _id from authUser
 * * get user data
 * * response successfully
 */
export const getUserData = async (req, res, next) => {
  // * destructure _id from authUser
  const { _id } = req.authUser;

  // * get user data
  const user = await User.findById(_id).select(
    "-password -isEmailVerified -_id -isloggedIn -token -forgetCode"
  );
  if (!user) return next(new Error("user not found", { cause: 404 }));

  // * response successfully
  res.status(200).json({ success: true, message: "user data", data: user });
};

//================================== Update password =========================//
/**
 * * destructuring data from req.headers and req.body
 * * find account and compare password
 * * hash new Password and check if hashed
 * * update Password and check if updated
 * * response success
 */
export const updatePassword = async (req, res, next) => {
  // * destructuring data from req.body and req.headers
  const { password, newPassword } = req.body;
  const { _id } = req.authUser;

  // * find account and compare password
  const user = await User.findById(_id);
  const passwordMatched = bcryptjs.compareSync(password, user.password);
  if (!passwordMatched) {
    return next(
      new Error("password mismatch, Please Enter correct password", {
        cause: 400,
      })
    );
  }

  // * hash new Password and check if hashed
  const hashNewPassword = bcryptjs.hashSync(newPassword, saltRounds());
  if (!hashNewPassword)
    return next(new Error("new password not hashed", { cause: 400 }));

  // * update Password and check if updated
  user.password = hashNewPassword;
  await user.save();

  // * response success
  res.status(200).json({ success: true, message: "updated password" });
};

//================================== soft Delete =========================//
/**
 * * destructure data from authUser
 * * update isDeleted from false to true
 * * response successfully
 */
export const softDelete = async (req, res, next) => {
  // * destructure data from authUser
  const { _id } = req.authUser;

  // * update isDeleted from false to true
  const user = await User.findByIdAndUpdate(_id, { isDeleted: true });

  // * response successfully
  res.status(200).json({ success: true, message: "deleted successfully" });
};

//==================================  Forget password =========================//
/**
 * * destructure data from body
 * * get user by email
 * * generate reset password code
 * * hash code
 * * generate token to reset password
 * * send reset password email to the user and check if sent
 * * saved changes
 * * response successfully
 */
export const forgetPassword = async (req, res, next) => {
  // * destructure data from body
  const { email } = req.body;

  // * get user by email
  const user = await User.findOne({ email });
  if (!user) {
    return next({ message: "user not found", cause: 404 });
  }

  // * generate reset password code
  const code = generateUniqueString(6);

  // * hash code
  const hashCode = bcryptjs.hashSync(code, saltRounds());

  // * generate token to reset password
  const token = jwt.sign(
    {
      email,
      forgetCode: hashCode,
    },
    process.env.RESET_TOKEN_SECRET,
    { expiresIn: "1h" }
  );

  const resetPasswordLink = `${process.env.FRONTEND_URL || "http://localhost:3000"}/#/resetPassword/${token}`;

  // * send reset password email to the user and check if sent
  const isEmailSent = await sendEmailService({
    to: email,
    subject: "Reset Password",
    message: `
    <h2>Please click on this link to reset password</h2>
    <a href="${resetPasswordLink}">Verify Email</a>`,
  });
  if (!isEmailSent) {
    return next({ message: `Email is not sent,please try again later`, cause: 409 });
  }

  // * saved changes
  user.forgetCode = hashCode;
  await user.save();

  // * response successfully
  res.status(200).json({ success: true, message: `code sent successfully` });
};

//==================================  reset password =========================//
/**
 * * destructure data from params
 * * decoded token
 * * get user by email and code
 * * destructure data from body
 * * hash new password
 * * saved changes
 * * response successfully
 */
export const resetPassword = async (req, res, next) => {
  // * destructure data from params
  const { token } = req.params;

  // * decoded token
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.RESET_TOKEN_SECRET);
  } catch {
    return next({ message: "invalid or expired token", cause: 400 });
  }

  // * get user by email and code
  const user = await User.findOne({
    email: decoded?.email,
    forgetCode: decoded?.forgetCode,
  });
  if (!user) {
    return next({ message: "you already reset your password", cause: 404 });
  }

  // * destructure data from body
  const { newPassword } = req.body;

  // * hash new password
  const newPasswordHash = bcryptjs.hashSync(newPassword, saltRounds());

  // * saved changes
  user.password = newPasswordHash;
  user.forgetCode = null;
  await user.save();

  // * response successfully
  res
    .status(200)
    .json({ success: true, message: `password changed successfully` });
};

//================================= admin: users =================================//
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /auth/admin/users?page=&size=&search=&role=
export const adminListUsers = async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const size = Math.min(Math.max(Number(req.query.size) || 10, 1), 100);
  const filter = {};
  if (req.query.role) filter.role = String(req.query.role);
  if (req.query.search) {
    const pattern = new RegExp(escapeRegex(String(req.query.search).trim()), "i");
    filter.$or = [{ username: pattern }, { email: pattern }, { phoneNumber: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(filter, "username email phoneNumber address age role isEmailVerified isDeleted createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * size)
      .limit(size),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: users,
    pagination: { page, size, total, pages: Math.ceil(total / size) },
  });
};

// PATCH /auth/admin/users/:userId/role   (superadmin only)
export const adminChangeRole = async (req, res, next) => {
  const { userId } = req.params;
  const { role } = req.body;

  if (String(req.authUser._id) === userId)
    return next(new Error("you can't change your own role", { cause: 400 }));

  const target = await User.findById(userId);
  if (!target) return next(new Error("user not found", { cause: 404 }));
  if (target.role === "superadmin")
    return next(new Error("a superadmin's role can't be changed", { cause: 403 }));

  target.role = role;
  await target.save();
  res.status(200).json({ success: true, message: "role updated", data: { _id: target._id, role: target.role } });
};

// PATCH /auth/admin/users/:userId/status   (admin or superadmin): deactivate / re-activate an account
export const adminChangeStatus = async (req, res, next) => {
  const { userId } = req.params;
  const { isDeleted } = req.body;

  if (String(req.authUser._id) === userId)
    return next(new Error("you can't deactivate your own account", { cause: 400 }));

  const target = await User.findById(userId);
  if (!target) return next(new Error("user not found", { cause: 404 }));
  // admins manage customers; only a superadmin may touch other staff accounts
  if (target.role !== "user" && req.authUser.role !== "superadmin")
    return next(new Error("only a superadmin can change a staff account", { cause: 403 }));
  if (target.role === "superadmin")
    return next(new Error("a superadmin can't be deactivated", { cause: 403 }));

  target.isDeleted = isDeleted;
  if (isDeleted) target.isloggedIn = false;
  await target.save();
  res.status(200).json({
    success: true,
    message: isDeleted ? "account deactivated" : "account re-activated",
    data: { _id: target._id, isDeleted: target.isDeleted },
  });
};

//============================= Resend verification e-mail =============================//
// Always answers the same way, whether or not the e-mail exists or is already verified.
export const resendVerification = async (req, res, next) => {
  const { email } = req.body;
  const user = await User.findOne({ email, isEmailVerified: false, isDeleted: false });
  if (user) {
    const usertoken = jwt.sign({ email }, process.env.JWT_SECRET_VERIFICATION, { expiresIn: "1h" });
    const link = `${req.protocol}://${req.headers.host}/auth/verify-email?token=${usertoken}`;
    await sendEmailService({
      to: email,
      subject: "Email Verification",
      message: `
    <h2>Please click on this link to verify your email</h2>
    <a href="${link}">Verify Email</a>
    <p>If the button does not work, copy this link into your browser:</p>
    <p>${link}</p>`,
    });
  }
  res.status(200).json({
    success: true,
    message: "If this account exists and is not verified yet, a new confirmation e-mail is on its way",
  });
};
