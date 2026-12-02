import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./Components/ProtectedRoute/ProtectedRoute";

const renderAt = (path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<h1>Login page</h1>} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <h1>Private page</h1>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>
  );

describe("ProtectedRoute", () => {
  afterEach(() => localStorage.clear());

  test("redirects visitors without a token to /login", () => {
    renderAt();
    expect(screen.getByText("Login page")).toBeInTheDocument();
    expect(screen.queryByText("Private page")).not.toBeInTheDocument();
  });

  test("shows the page when a token exists", () => {
    localStorage.setItem("userToken", "abc");
    renderAt();
    expect(screen.getByText("Private page")).toBeInTheDocument();
  });
});
