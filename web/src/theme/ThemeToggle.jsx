import React from "react";
import { useTheme } from "./useTheme";

export default function ThemeToggle({ className = "" }) {
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      className={`btn btn-icon theme-toggle ${className}`}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      <i className={`fa-solid ${dark ? "fa-sun" : "fa-moon"}`}></i>
    </button>
  );
}
