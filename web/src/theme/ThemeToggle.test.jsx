import { fireEvent, render, screen } from "@testing-library/react";
import ThemeToggle from "./ThemeToggle";
import { applyTheme } from "./useTheme";

describe("ThemeToggle", () => {
  beforeEach(() => {
    localStorage.clear();
    applyTheme("light");
  });

  test("switches the page to dark mode and remembers it", () => {
    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole("button", { name: /dark mode/i }));
    expect(document.documentElement.getAttribute("data-bs-theme")).toBe("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  test("switches back to light mode", () => {
    applyTheme("dark");
    render(<ThemeToggle />);
    fireEvent.click(screen.getByRole("button", { name: /light mode/i }));
    expect(document.documentElement.getAttribute("data-bs-theme")).toBe("light");
  });
});
