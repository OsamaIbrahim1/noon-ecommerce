import { describe, it, expect } from "vitest";
import { api, authed, createUser } from "./helpers.js";

describe("admin: users", () => {
  it("is closed to normal users and anonymous visitors", async () => {
    const user = await createUser();
    expect((await api().get("/auth/admin/users")).status).toBe(401);
    expect((await api().get("/auth/admin/users").set(authed(user))).status).toBe(403);
  });

  it("lists users with search, role filter and pagination, without secrets", async () => {
    const admin = await createUser("admin");
    await createUser("user", { username: "findme", email: "findme@example.com" });
    await createUser();

    const all = await api().get("/auth/admin/users").query({ size: 2 }).set(authed(admin));
    expect(all.status).toBe(200);
    expect(all.body.data).toHaveLength(2);
    expect(all.body.pagination.total).toBe(3);
    expect(all.body.data[0].password).toBeUndefined();
    expect(all.body.data[0].token).toBeUndefined();

    const found = await api().get("/auth/admin/users").query({ search: "findme" }).set(authed(admin));
    expect(found.body.data.map((u) => u.email)).toEqual(["findme@example.com"]);

    const admins = await api().get("/auth/admin/users").query({ role: "admin" }).set(authed(admin));
    expect(admins.body.pagination.total).toBe(1);
  });

  it("treats the search text literally (no regex injection)", async () => {
    const admin = await createUser("admin");
    const res = await api().get("/auth/admin/users").query({ search: ".*" }).set(authed(admin));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  it("lets only a superadmin change roles, never their own or another superadmin's", async () => {
    const [superadmin, admin, user] = [await createUser("superadmin"), await createUser("admin"), await createUser()];

    const byAdmin = await api().patch(`/auth/admin/users/${user._id}/role`).set(authed(admin)).send({ role: "admin" });
    expect(byAdmin.status).toBe(403);

    const ok = await api().patch(`/auth/admin/users/${user._id}/role`).set(authed(superadmin)).send({ role: "admin" });
    expect(ok.status).toBe(200);
    expect(ok.body.data.role).toBe("admin");

    const self = await api().patch(`/auth/admin/users/${superadmin._id}/role`).set(authed(superadmin)).send({ role: "user" });
    expect(self.status).toBe(400);

    const grant = await api().patch(`/auth/admin/users/${user._id}/role`).set(authed(superadmin)).send({ role: "superadmin" });
    expect(grant.status).toBe(400); // can't mint superadmins through the API
  });

  it("deactivates and re-activates customers; a deactivated user can no longer use the API", async () => {
    const [admin, user] = [await createUser("admin"), await createUser()];

    const off = await api().patch(`/auth/admin/users/${user._id}/status`).set(authed(admin)).send({ isDeleted: true });
    expect(off.status).toBe(200);
    expect((await api().get("/auth/getUserData").set(authed(user))).status).toBe(401);

    const on = await api().patch(`/auth/admin/users/${user._id}/status`).set(authed(admin)).send({ isDeleted: false });
    expect(on.status).toBe(200);
    expect((await api().get("/auth/getUserData").set(authed(user))).status).toBe(200);
  });

  it("stops an admin from touching staff accounts or themselves", async () => {
    const [superadmin, admin, otherAdmin] = [await createUser("superadmin"), await createUser("admin"), await createUser("admin")];

    expect((await api().patch(`/auth/admin/users/${otherAdmin._id}/status`).set(authed(admin)).send({ isDeleted: true })).status).toBe(403);
    expect((await api().patch(`/auth/admin/users/${admin._id}/status`).set(authed(admin)).send({ isDeleted: true })).status).toBe(400);
    expect((await api().patch(`/auth/admin/users/${superadmin._id}/status`).set(authed(admin)).send({ isDeleted: true })).status).toBe(403);
    expect((await api().patch(`/auth/admin/users/${otherAdmin._id}/status`).set(authed(superadmin)).send({ isDeleted: true })).status).toBe(200);
  });
});
