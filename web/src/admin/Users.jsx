import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { adminApi, errorMessage } from "./adminApi";

const ROLES = ["user", "admin", "deliever"];

export default function Users() {
  const [result, setResult] = useState({ data: [], pagination: { total: 0, pages: 1 } });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi.get("/auth/getUserData").then(({ data }) => setMe(data.data)).catch(() => setMe(null));
  }, []);

  // wait 400ms after typing before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setQuery(search.trim());
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, size: 10 };
      if (query) params.search = query;
      if (role) params.role = role;
      const { data } = await adminApi.get("/auth/admin/users", params);
      setResult(data);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page, query, role]);

  useEffect(() => {
    load();
  }, [load]);

  async function changeRole(user, newRole) {
    if (!window.confirm(`Make ${user.email} a ${newRole}?`)) return;
    try {
      await adminApi.patch(`/auth/admin/users/${user._id}/role`, { role: newRole });
      toast.success("Role updated");
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function toggleStatus(user) {
    const deactivate = !user.isDeleted;
    if (!window.confirm(`${deactivate ? "Deactivate" : "Re-activate"} ${user.email}?`)) return;
    try {
      await adminApi.patch(`/auth/admin/users/${user._id}/status`, { isDeleted: deactivate });
      toast.success(deactivate ? "Account deactivated" : "Account re-activated");
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const isSuper = me?.role === "superadmin";

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 className="h3 fw-bolder m-0">
          Users <span className="text-muted fs-6">({result.pagination.total})</span>
        </h1>
        <div className="d-flex gap-2">
          <input
            className="form-control"
            style={{ width: 240 }}
            placeholder="Search name, email, phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="form-select w-auto"
            value={role}
            onChange={(e) => {
              setPage(1);
              setRole(e.target.value);
            }}
          >
            <option value="">All roles</option>
            {[...ROLES, "superadmin"].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="table-responsive card">
        <table className="table align-middle m-0">
          <thead>
            <tr>
              <th>User</th>
              <th>Phone</th>
              <th>Joined</th>
              <th>Role</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {result.data.map((u) => {
              const self = me && me.email === u.email;
              const staffLocked = u.role !== "user" && !isSuper;
              return (
                <tr key={u._id} className={u.isDeleted ? "opacity-50" : ""}>
                  <td>
                    <div className="fw-semibold">{u.username}</div>
                    <div className="small text-muted">{u.email}</div>
                  </td>
                  <td className="small">{u.phoneNumber}</td>
                  <td className="small">{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td>
                    {isSuper && u.role !== "superadmin" && !self ? (
                      <select className="form-select form-select-sm" style={{ width: 120 }} value={u.role} onChange={(e) => changeRole(u, e.target.value)}>
                        {ROLES.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="status-badge">{u.role}</span>
                    )}
                  </td>
                  <td>
                    <span className={`status-badge ${u.isDeleted ? "status-Cancelled" : u.isEmailVerified ? "status-Delivered" : "status-Pending"}`}>
                      {u.isDeleted ? "Deactivated" : u.isEmailVerified ? "Active" : "Unverified"}
                    </span>
                  </td>
                  <td className="text-end">
                    {u.role !== "superadmin" && !self && !staffLocked && (
                      <button className={`btn btn-sm ${u.isDeleted ? "btn-outline-secondary" : "btn-outline-danger"}`} onClick={() => toggleStatus(u)}>
                        {u.isDeleted ? "Re-activate" : "Deactivate"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {!loading && result.data.length === 0 && (
              <tr>
                <td colSpan="6" className="text-center text-muted py-4">
                  No users found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="d-flex justify-content-center gap-2 mt-3">
        <button className="btn btn-outline-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span className="align-self-center">
          Page {page} of {Math.max(result.pagination.pages, 1)}
        </span>
        <button className="btn btn-outline-secondary" disabled={page >= result.pagination.pages} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
    </>
  );
}
