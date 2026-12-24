import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Lazy views must have stable dependency URLs on their first visit.
  optimizeDeps: {
    include: [
      "maplibre-gl",
      "three",
      "three/addons/controls/OrbitControls.js",
      "three/addons/geometries/RoundedBoxGeometry.js",
    ],
  },
  // Pages project sites live under the repository path, not the origin root.
  base: process.env.VITE_GITHUB_PAGES === "true"
    ? (process.env.VITE_PAGES_BASE_PATH || "/CrabSenseFE/")
    : "/",

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },

  server: {
    port: 5173,
    ...(process.env.VITE_LOCAL_API_PROXY && {
      proxy: {
        "/api": {
          target: process.env.VITE_LOCAL_API_PROXY,
          changeOrigin: true,
        },
      },
    }),
  },
});
