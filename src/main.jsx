import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import authService from "./services/authService";
import App from "./App.jsx";
import "./styles/globals.css";

// Hash routes work on static Pages even when refreshing a protected route.
const Router = import.meta.env.VITE_GITHUB_PAGES === "true" ? HashRouter : BrowserRouter;

// A different account in another tab must not inherit this tab's bearer.
window.addEventListener("storage", event => {
  if (event.key !== "user" || !authService.isAuthenticated()) return;
  const previous = JSON.parse(event.oldValue || "null");
  if (previous?.id !== authService.getStoredUser()?.id ||
      previous?.role !== authService.getStoredUser()?.role) window.location.reload();
});

authService.restore().finally(() => ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Router>
      <App />
    </Router>
  </React.StrictMode>,
));
