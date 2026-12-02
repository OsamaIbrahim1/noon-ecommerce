import { useEffect, useState } from "react";

const KEY = "theme";
const EVENT = "themechange";

const stored = () => {
  try {
    const value = localStorage.getItem(KEY);
    if (value === "dark" || value === "light") return value;
  } catch (e) {
    /* storage blocked: fall back to the OS preference */
  }
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
};

// Bootstrap 5.3 switches every component when data-bs-theme changes on <html>.
export function applyTheme(theme) {
  document.documentElement.setAttribute("data-bs-theme", theme);
}

export function initTheme() {
  applyTheme(stored());
}

export function useTheme() {
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute("data-bs-theme") || stored()
  );

  useEffect(() => {
    const sync = () => setTheme(document.documentElement.getAttribute("data-bs-theme"));
    window.addEventListener(EVENT, sync);
    return () => window.removeEventListener(EVENT, sync);
  }, []);

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    try {
      localStorage.setItem(KEY, next);
    } catch (e) {
      /* ignore */
    }
    window.dispatchEvent(new Event(EVENT));
  };

  return { theme, toggle };
}
