import jwt from "jsonwebtoken";
import User from "../../DB/models/user.model.js";

/**
 * Authentication + role authorization.
 * Header: `accesstoken: <TOKEN_PREFIX><jwt>` (kept for compatibility with the existing frontend).
 * Every failure path ends in next(err); nothing is left hanging.
 */
export const auth = (accessRoles) => {
  const roles = [].concat(accessRoles);
  return async (req, res, next) => {
    try {
      const header = req.headers.accesstoken;
      if (!header) return next({ message: "please login first", cause: 401 });

      const prefix = process.env.TOKEN_PREFIX;
      if (!header.startsWith(prefix))
        return next({ message: "invalid token prefix", cause: 401 });

      let decoded;
      try {
        decoded = jwt.verify(header.slice(prefix.length), process.env.JWT_SECRET_LOGIN);
      } catch (err) {
        const message = err.name === "TokenExpiredError" ? "token expired" : "invalid token";
        return next({ message, cause: 401 });
      }
      if (!decoded?.id) return next({ message: "invalid token payload", cause: 401 });

      const user = await User.findById(decoded.id, "username email role isDeleted");
      if (!user || user.isDeleted) return next({ message: "user not found", cause: 401 });

      if (!roles.includes(user.role)) return next({ message: "forbidden", cause: 403 });

      req.authUser = user;
      next();
    } catch (err) {
      next({ message: "authentication failed", cause: 500 });
    }
  };
};
