import { describe, it, expect } from "vitest";
import jwt from "jsonwebtoken";
import { api, authed, createUser } from "./helpers.js";
import User from "../DB/models/user.model.js";

const newUser = {
  username: "osama",
  email: "osama@example.com",
  password: "Passw0rd!",
  phoneNumber: "01000000000",
  address: "Giza",
  age: 25,
};

const verifyToken = (email) =>
  jwt.sign({ email }, process.env.JWT_SECRET_VERIFICATION, { expiresIn: "1h" });

describe("auth", () => {
  it("registers a user without leaking the password hash", async () => {
    const res = await api().post("/auth/signup").send(newUser);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe("osama@example.com");
    expect(res.body.data.password).toBeUndefined();
    expect(res.body.data.role).toBe("user");
  });

  it("does not let anyone register as an admin", async () => {
    const res = await api().post("/auth/signup").send({ ...newUser, role: "superadmin" });
    expect(res.status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  it("rejects a duplicate e-mail", async () => {
    await api().post("/auth/signup").send(newUser);
    const res = await api().post("/auth/signup").send(newUser);
    expect(res.status).toBe(409);
  });

  it("requires e-mail verification before login, then returns a JWT", async () => {
    await api().post("/auth/signup").send(newUser);
    const credentials = { email: newUser.email, password: newUser.password };

    const unverified = await api().post("/auth/signin").send(credentials);
    expect(unverified.status).toBe(403);
    expect(unverified.body.code).toBe("EMAIL_NOT_VERIFIED");

    // a wrong password must not reveal that the account exists but is unverified
    const wrong = await api().post("/auth/signin").send({ ...credentials, password: "WrongPass1" });
    expect(wrong.status).toBe(401);
    expect(wrong.body.code).toBeUndefined();

    // the resend endpoint answers the same for known and unknown e-mails
    const resent = await api().post("/auth/resendVerification").send({ email: newUser.email });
    const unknown = await api().post("/auth/resendVerification").send({ email: "nobody@example.com" });
    expect(resent.status).toBe(200);
    expect(unknown.body.message).toBe(resent.body.message);

    const verify = await api().get("/auth/verify-email").query({ token: verifyToken(newUser.email) });
    expect(verify.status).toBe(201);

    const login = await api().post("/auth/signin").send(credentials);
    expect(login.status).toBe(200);
    expect(login.body.data.token).toBeTruthy();
  });

  it("answers 401 (not a hung request) for missing, garbage or wrongly signed tokens", async () => {
    expect((await api().get("/auth/getUserData")).status).toBe(401);

    const garbage = await api().get("/auth/getUserData").set("accesstoken", "Bearer_not-a-jwt");
    expect(garbage.status).toBe(401);

    const forged = jwt.sign({ id: "x" }, "another-secret");
    const wrongSig = await api().get("/auth/getUserData").set("accesstoken", `Bearer_${forged}`);
    expect(wrongSig.status).toBe(401);
  });

  it("returns the profile for a valid token and hides sensitive fields", async () => {
    const user = await createUser();
    const res = await api().get("/auth/getUserData").set(authed(user));

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(user.email);
    expect(res.body.data.password).toBeUndefined();
  });

  it("enforces roles: a normal user cannot create categories", async () => {
    const user = await createUser("user");
    const res = await api().post("/category/addCategory").set(authed(user)).field("name", "Phones");
    expect(res.status).toBe(403);
  });

  it("cannot change its own role through the profile update", async () => {
    const user = await createUser("user");
    await api().put("/auth/update").set(authed(user)).send({ username: "newname", role: "superadmin" });
    const fresh = await User.findById(user._id);
    expect(fresh.role).toBe("user");
  });

  it("changes the password only with the correct current one", async () => {
    const user = await createUser();
    const bad = await api().patch("/auth/updatepassword").set(authed(user))
      .send({ password: "wrong-pass", newPassword: "NewPass123" });
    expect(bad.status).toBe(400);

    const ok = await api().patch("/auth/updatepassword").set(authed(user))
      .send({ password: "Passw0rd!", newPassword: "NewPass123" });
    expect(ok.status).toBe(200);
    expect(ok.body.data).toBeUndefined();

    const login = await api().post("/auth/signin").send({ email: user.email, password: "NewPass123" });
    expect(login.status).toBe(200);
  });
});
