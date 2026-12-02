import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import AdminRoute from "./AdminRoute";
import { adminApi } from "./adminApi";

// axios is ESM-only for Jest in CRA; the tests never need the real one.
jest.mock("axios", () => ({ get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() }));
jest.mock("./adminApi", () => ({
  adminApi: { get: jest.fn() },
  ADMIN_ROLES: ["admin", "superadmin"],
}));

const renderRoute = () =>
  render(
    <MemoryRouter initialEntries={["/admin"]}>
      <Routes>
        <Route path="/login" element={<h1>Login page</h1>} />
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <h1>Dashboard</h1>
            </AdminRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );

describe("AdminRoute", () => {
  afterEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
  });

  test("sends visitors without a token to /login", async () => {
    renderRoute();
    expect(await screen.findByText("Login page")).toBeInTheDocument();
    expect(adminApi.get).not.toHaveBeenCalled();
  });

  test("blocks a normal customer", async () => {
    localStorage.setItem("userToken", "abc");
    adminApi.get.mockResolvedValue({ data: { data: { role: "user" } } });
    renderRoute();
    expect(await screen.findByText(/administrators only/i)).toBeInTheDocument();
    expect(screen.queryByText("Dashboard")).not.toBeInTheDocument();
  });

  test("lets an admin in", async () => {
    localStorage.setItem("userToken", "abc");
    adminApi.get.mockResolvedValue({ data: { data: { role: "admin" } } });
    renderRoute();
    await waitFor(() => expect(screen.getByText("Dashboard")).toBeInTheDocument());
  });

  test("falls back to /login when the token is rejected", async () => {
    localStorage.setItem("userToken", "expired");
    adminApi.get.mockRejectedValue(new Error("401"));
    renderRoute();
    expect(await screen.findByText("Login page")).toBeInTheDocument();
  });
});
