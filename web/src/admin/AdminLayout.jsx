import React from "react";
import { NavLink, Outlet, Link } from "react-router-dom";
import ThemeToggle from "../theme/ThemeToggle";

const links = [
  { to: "/admin", label: "Overview", icon: "fa-gauge-high", end: true },
  { to: "/admin/orders", label: "Orders", icon: "fa-bag-shopping" },
  { to: "/admin/products", label: "Products", icon: "fa-box" },
  { to: "/admin/catalog", label: "Catalog", icon: "fa-layer-group" },
  { to: "/admin/coupons", label: "Coupons", icon: "fa-ticket" },
  { to: "/admin/users", label: "Users", icon: "fa-users" },
];

export default function AdminLayout() {
  return (
    <div className="d-flex admin-shell">
      <aside className="admin-sidebar p-3 d-flex flex-column">
        <Link to="/admin" className="brand-logo text-white mb-4 px-2">
          Noon<span>.</span>Admin
        </Link>
        <nav className="nav flex-column gap-1">
          {links.map(({ to, label, icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => "nav-link" + (isActive ? " active" : "")}>
              <i className={`fa-solid ${icon}`} style={{ width: 18 }}></i>
              {label}
            </NavLink>
          ))}
        </nav>
        <Link to="/" className="nav-link mt-auto">
          <i className="fa-solid fa-store" style={{ width: 18 }}></i>
          Back to store
        </Link>
      </aside>
      <div className="admin-main flex-grow-1">
        <div className="admin-topbar d-flex justify-content-between align-items-center px-4 py-2">
          <span className="text-muted small">Admin mode</span>
          <ThemeToggle />
        </div>
        <main className="p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
