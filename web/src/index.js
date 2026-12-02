import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.js";
import 'slick-carousel/slick/slick.css'
import 'slick-carousel/slick/slick-theme.css'
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./index.css";
import "./theme.css";
import { initTheme } from "./theme/useTheme";

initTheme(); // set data-bs-theme before the first paint (no light flash in dark mode)

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);
