import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { adminApi, ADMIN_ROLES } from "./adminApi";

// Only lets admins/superadmins in. The role comes from the API, not from anything the
// browser could edit; the API enforces the same roles on every admin endpoint anyway.
export default function AdminRoute({ children }) {
  const [state, setState] = useState("loading");

  useEffect(() => {
    if (!localStorage.getItem("userToken")) {
      setState("anonymous");
      return;
    }
    adminApi
      .get("/auth/getUserData")
      .then(({ data }) => setState(ADMIN_ROLES.includes(data?.data?.role) ? "ok" : "forbidden"))
      .catch(() => setState("anonymous"));
  }, []);

  if (state === "loading") return <div className="text-center py-5">Checking access…</div>;
  if (state === "anonymous") return <Navigate to="/login" />;
  if (state === "forbidden")
    return (
      <div className="container py-5 text-center">
        <h2>403</h2>
        <p>This area is for administrators only.</p>
      </div>
    );
  return children;
}
